import Anthropic, { APIConnectionError, APIConnectionTimeoutError, APIError, APIUserAbortError, AnthropicError } from "@anthropic-ai/sdk";
import type { ProviderExecutionAdapter, ProviderExecutionAdapterInput, ProviderExecutionAdapterResult } from "../../provider-execution-bridge";
import type { CredentialReference } from "../../credential-boundary";
import { CredentialBoundary, fingerprintSecret } from "../../credential-boundary";
import { classifyAdapterDestination } from "../../adapter-destination-policy";
import { ProviderExecutionError, sanitizeGatewayProviderUsage } from "../../unified-gateway-interface-contract";
import type { GatewayProviderUsage } from "../../unified-gateway-interface-contract";

/** Origin of the Claude API. The SDK appends `/v1/messages`; both are re-checked against the destination policy. */
export const ANTHROPIC_API_ORIGIN = "https://api.anthropic.com" as const;
export const ANTHROPIC_MESSAGES_ENDPOINT = "https://api.anthropic.com/v1/messages" as const;
/** Models the API-key lane admits. Anything else is refused before egress. */
export const ANTHROPIC_EXECUTION_MODELS = ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"] as const;
/**
 * Adaptive thinking spends output tokens, so the request never asks for less than this. This is a deliberate design
 * decision: the Web route's per-template 2048-token cap is not applied to Claude because thinking tokens count
 * against max_tokens. The ceiling bounds an oversized caller or metadata value.
 */
export const ANTHROPIC_MIN_MAX_TOKENS = 16000 as const;
export const ANTHROPIC_MAX_MAX_TOKENS = 64000 as const;
/** Same default deadline as the OpenAI adapter; Web passes a deadline that fits its route budget. */
export const ANTHROPIC_DEFAULT_TIMEOUT_MS = 60_000 as const;
/** Headers the guarded transport forwards; everything else (custom, beta, x-api-key, ...) is dropped. */
const ALLOWED_REQUEST_HEADERS: ReadonlySet<string> = new Set(["content-type", "accept", "anthropic-version", "user-agent"]);

export interface AnthropicRequestSignal {
  signal: AbortSignal;
  cause(): "request" | "deadline" | null;
  throwIfTerminal(): void;
  dispose(): void;
}
export type AnthropicExecutionFetch = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
export interface AnthropicExecutionAdapterOptions {
  credential: CredentialBoundary;
  credentialRef: CredentialReference;
  /**
   * Defaults to process.env. The adapter reads only CVF_AI_PROVIDER_TIMEOUT_MS from it. The SDK has its own environment
   * reads (ANTHROPIC_LOG, ANTHROPIC_CUSTOM_HEADERS, ANTHROPIC_OPEN_TELEMETRY*, ANTHROPIC_BASE_URL, ...); the
   * constructor options and the guarded transport below neutralise them.
   */
  env?: Record<string, string | undefined>;
  /** Test/transport seam; the SDK never receives the global fetch directly. */
  fetchImpl?: AnthropicExecutionFetch;
  /** Overrides the API origin; still must be https, free of credentials and port, and classify as `claude`. */
  baseUrl?: string;
  maxTokens?: number;
  timeoutMs?: number;
  /** Web injects its existing cancellation owner; Gateway has no Web dependency. */
  composeRequestSignal?: (signal: AbortSignal | undefined, timeoutMs: number) => AnthropicRequestSignal;
}

/** Gateway fallback for callers without an existing cancellation owner. First cause wins. */
function composeSignal(request: AbortSignal | undefined, timeoutMs: number): AnthropicRequestSignal {
  const controller = new AbortController();
  let cause: "request" | "deadline" | null = null;
  const abort = (next: "request" | "deadline") => {
    if (cause) return;
    cause = next;
    controller.abort(); // Never propagate an arbitrary request reason.
  };
  const onAbort = () => abort("request");
  if (request?.aborted) onAbort();
  else request?.addEventListener("abort", onAbort, { once: true });
  const timer = setTimeout(() => abort("deadline"), timeoutMs);
  return {
    signal: controller.signal, cause: () => cause,
    throwIfTerminal() { if (cause) throw new ProviderExecutionError(cause === "request" ? "request_cancelled" : "provider_timeout"); },
    dispose() { clearTimeout(timer); request?.removeEventListener("abort", onAbort); },
  };
}

function isAdmittedClaudeUrl(href: string): boolean {
  let url: URL;
  try { url = new URL(href); } catch { return false; }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
  const destination = classifyAdapterDestination(href);
  return destination.kind === "provider" && destination.provider === "claude";
}
function requestUrl(input: string | URL | Request): string {
  return typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
}
function requestedMaxTokens(options: AnthropicExecutionAdapterOptions, input: ProviderExecutionAdapterInput): number {
  const candidates = [options.maxTokens, input.metadata?.maxTokens];
  const requested = candidates.find((value): value is number => typeof value === "number" && Number.isFinite(value) && value > 0) ?? 0;
  return Math.min(Math.max(Math.floor(requested), ANTHROPIC_MIN_MAX_TOKENS), ANTHROPIC_MAX_MAX_TOKENS);
}
/**
 * Rebuilds the outgoing headers from an allowlist. The Authorization header must be exactly the CVF-resolved bearer;
 * anything else (an ANTHROPIC_CUSTOM_HEADERS override, a missing header) returns null and the request is not made.
 * `x-stainless-*` (retry count, timeout, platform) is the SDK's own telemetry-free metadata and is kept by design.
 */
function allowlistedHeaders(source: HeadersInit | undefined, secret: string): Headers | null {
  const out = new Headers();
  let authorized = false;
  new Headers(source).forEach((value, name) => {
    const key = name.toLowerCase();
    if (key === "authorization") { authorized = value === `Bearer ${secret}`; if (authorized) out.set("authorization", value); }
    else if (ALLOWED_REQUEST_HEADERS.has(key) || key.startsWith("x-stainless-")) out.set(key, value);
  });
  return authorized ? out : null;
}
/** Plain AnthropicError texts the SDK raises when the event stream ends early or out of order. */
const STREAM_INCOMPLETE_MESSAGE = /^(stream ended without|request ended without|Unexpected event order|stream has ended)/;
function usageOf(value: unknown): GatewayProviderUsage | undefined {
  const usage = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return sanitizeGatewayProviderUsage({ inputTokens: usage.input_tokens, outputTokens: usage.output_tokens });
}
/** Only the closed error type is read; the provider message text never crosses the adapter. */
function statusOf(error: APIError): number | undefined {
  if (typeof error.status === "number") return error.status;
  switch (error.type) { // streamed `error` events carry no HTTP status
    case "billing_error": return 402;
    case "rate_limit_error": return 429;
    case "overloaded_error": return 529;
    case "api_error": return 500;
    case "timeout_error": return 504;
    default: return undefined;
  }
}

/**
 * One Claude Messages API text invocation through the official SDK; no SDK retry (the bridge owns retry semantics),
 * no provider fallback, and no secret captured at construction. Usage is reported only when the response carries it.
 */
export function createAnthropicExecutionAdapter(options: AnthropicExecutionAdapterOptions): ProviderExecutionAdapter {
  const credentialRef = { ...options.credentialRef, envNames: [...options.credentialRef.envNames] };
  return {
    providerId: "claude",
    async execute(input: ProviderExecutionAdapterInput): Promise<ProviderExecutionAdapterResult> {
      const env = options.env ?? process.env;
      const configuredTimeout = Number(options.timeoutMs ?? env.CVF_AI_PROVIDER_TIMEOUT_MS ?? ANTHROPIC_DEFAULT_TIMEOUT_MS);
      const timeoutMs = Number.isFinite(configuredTimeout) && configuredTimeout > 0 ? Math.max(1_000, configuredTimeout) : ANTHROPIC_DEFAULT_TIMEOUT_MS;
      const cancellation = (options.composeRequestSignal ?? composeSignal)(input.signal, timeoutMs);
      let credentialFingerprint: string | undefined;
      let guardFailure: "destination_denied" | "credential_unavailable" | null = null;
      try {
        cancellation.throwIfTerminal();
        if (input.providerId !== "claude" || credentialRef.providerId !== "claude") throw new ProviderExecutionError("invalid_identity");
        if (!(ANTHROPIC_EXECUTION_MODELS as readonly string[]).includes(input.modelId)) throw new ProviderExecutionError("invalid_identity");
        const origin = (options.baseUrl ?? ANTHROPIC_API_ORIGIN).replace(/\/+$/, "");
        if (!isAdmittedClaudeUrl(`${origin}/v1/messages`)) throw new ProviderExecutionError("destination_denied");
        // Trimmed once: fetch Headers trims values, so the exact bearer comparison below must see the same string.
        const secret = options.credential.resolveSecretForRuntime(credentialRef)?.trim();
        if (!secret) throw new ProviderExecutionError("credential_unavailable");
        credentialFingerprint = fingerprintSecret(secret);
        cancellation.throwIfTerminal();
        const baseFetch: AnthropicExecutionFetch = options.fetchImpl ?? ((url, init) => globalThis.fetch(url, init));
        const guardedFetch: AnthropicExecutionFetch = async (url, init) => {
          // Every SDK request (including any future helper call) is re-checked; redirects are never followed.
          if (url instanceof Request || !isAdmittedClaudeUrl(requestUrl(url))) { guardFailure = "destination_denied"; throw new ProviderExecutionError("destination_denied"); }
          const headers = allowlistedHeaders(init?.headers, secret);
          if (!headers) { guardFailure = "credential_unavailable"; throw new ProviderExecutionError("credential_unavailable"); }
          return baseFetch(url, { ...init, headers, redirect: "error" });
        };
        let client: Anthropic;
        // The SDK refuses browser-like runtimes at construction; that is a local setup failure, not an incomplete answer.
        // Explicit options keep the SDK from reading ANTHROPIC_LOG / ANTHROPIC_OPEN_TELEMETRY* / ANTHROPIC_WEBHOOK_SIGNING_KEY
        // (logLevel, openTelemetry and webhookKey are ClientOptions in sdk 1.17.0); ANTHROPIC_CUSTOM_HEADERS is neutralised
        // by the header allowlist in guardedFetch.
        try {
          client = new Anthropic({
            apiKey: secret, baseURL: origin, maxRetries: 0, timeout: timeoutMs, fetch: guardedFetch,
            logLevel: "off", openTelemetry: false, webhookKey: null,
          });
        }
        catch { throw new ProviderExecutionError("unknown_error"); }
        const message = await client.messages.stream({
          model: input.modelId,
          max_tokens: requestedMaxTokens(options, input),
          ...(input.systemPrompt !== undefined ? { system: input.systemPrompt } : {}),
          messages: [{ role: "user", content: input.prompt }],
          thinking: { type: "adaptive" },
          output_config: { effort: "medium" },
        }, { signal: cancellation.signal }).finalMessage();
        cancellation.throwIfTerminal();
        const usage = usageOf(message.usage);
        // Thinking blocks come first; the answer is every text block, never content[0].
        const text = message.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("");
        if ((message.stop_reason !== "end_turn" && message.stop_reason !== "stop_sequence") || !text.trim()) {
          throw new ProviderExecutionError("output_incomplete", { httpStatus: 200, usage, credentialFingerprint });
        }
        return {
          text, credentialFingerprint,
          ...(typeof message.model === "string" && message.model ? { observedModelId: message.model } : {}),
          ...(usage ? { providerUsage: usage } : {}),
          ...(usage?.inputTokens !== undefined && usage.outputTokens !== undefined
            ? { usage: { inputTokens: usage.inputTokens, outputTokens: usage.outputTokens } } : {}),
        };
      } catch (error) {
        if (cancellation.cause() === "request") throw new ProviderExecutionError("request_cancelled", { httpStatus: 499, credentialFingerprint });
        if (cancellation.cause() === "deadline") throw new ProviderExecutionError("provider_timeout", { credentialFingerprint });
        if (error instanceof ProviderExecutionError) {
          throw new ProviderExecutionError(error.diagnostic.code, {
            httpStatus: error.diagnostic.httpStatus, usage: error.diagnostic.usage, credentialFingerprint,
          });
        }
        // No raw Error.message/cause, provider response, request or secret crosses the adapter.
        if (guardFailure) throw new ProviderExecutionError(guardFailure, { credentialFingerprint });
        if (error instanceof APIUserAbortError) throw new ProviderExecutionError("request_cancelled", { httpStatus: 499, credentialFingerprint });
        if (error instanceof APIConnectionTimeoutError) throw new ProviderExecutionError("provider_timeout", { credentialFingerprint });
        if (error instanceof APIConnectionError) throw new ProviderExecutionError("network_error", { credentialFingerprint });
        if (error instanceof APIError) {
          const status = statusOf(error);
          if (error.type === "billing_error" || status === 402) throw new ProviderExecutionError("quota_locked", { httpStatus: status ?? 402, credentialFingerprint });
          throw new ProviderExecutionError("provider_http_error", { httpStatus: status, credentialFingerprint });
        }
        // Only a stream that ends early or out of order is an incomplete answer; other local SDK faults
        // (credentials, parameter validation, construction) are unclassified, not provider output problems.
        if (error instanceof AnthropicError && STREAM_INCOMPLETE_MESSAGE.test(error.message)) throw new ProviderExecutionError("output_incomplete", { credentialFingerprint });
        // MessageStream wraps a mid-stream body-read failure (undici TypeError) in AnthropicError and keeps it as `cause`.
        const networkFailure = error instanceof TypeError || (error instanceof AnthropicError && error.cause instanceof TypeError);
        throw new ProviderExecutionError(networkFailure ? "network_error" : "unknown_error", { credentialFingerprint });
      } finally { cancellation.dispose(); }
    },
  };
}
