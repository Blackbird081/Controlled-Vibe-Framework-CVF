import { ApiError, GoogleGenAI, ThinkingLevel } from "@google/genai";
import type { GenerateContentResponse } from "@google/genai";
import type { ProviderExecutionAdapter, ProviderExecutionAdapterInput, ProviderExecutionAdapterResult } from "../../provider-execution-bridge";
import type { CredentialReference } from "../../credential-boundary";
import { CredentialBoundary, fingerprintSecret } from "../../credential-boundary";
import { classifyAdapterDestination } from "../../adapter-destination-policy";
import { ProviderExecutionError, sanitizeGatewayProviderUsage } from "../../unified-gateway-interface-contract";
import type { GatewayProviderUsage } from "../../unified-gateway-interface-contract";

/** Origin of the Gemini API. The SDK appends `/v1beta/models/<model>:generateContent`; every request is re-checked against the destination policy. */
export const GEMINI_API_ORIGIN = "https://generativelanguage.googleapis.com" as const;
/** API version pinned explicitly: the SDK default is `v1` and `GOOGLE_GENAI_API_VERSION` must not change it. */
export const GEMINI_API_VERSION = "v1beta" as const;
/** Models the API-key lane admits (the current Gemini 4 text models). Anything else is refused before egress. */
export const GEMINI_EXECUTION_MODELS = ["gemini-4-carbon", "gemini-4-neon", "gemini-4-hydrogen"] as const;
/**
 * Thinking tokens count against maxOutputTokens, so the request never asks for less than this. The Web route's
 * per-template cap is deliberately not applied. The ceiling stays under the documented 65,536 default output cap.
 */
export const GEMINI_MIN_MAX_OUTPUT_TOKENS = 16000 as const;
export const GEMINI_MAX_MAX_OUTPUT_TOKENS = 64000 as const;
/** Same default deadline as the OpenAI and Claude adapters; Web passes a deadline that fits its route budget. */
export const GEMINI_DEFAULT_TIMEOUT_MS = 60_000 as const;
/** Headers the guarded transport forwards; everything else (custom, extra auth, x-server-timeout, ...) is dropped. */
const ALLOWED_REQUEST_HEADERS: ReadonlySet<string> = new Set(["content-type", "accept", "user-agent", "x-goog-api-client"]);
const KEY_HEADER = "x-goog-api-key";
const HEADER_SAFE_KEY = /^[!-~]+$/;

export interface GeminiRequestSignal {
  signal: AbortSignal;
  cause(): "request" | "deadline" | null;
  throwIfTerminal(): void;
  dispose(): void;
}
export type GeminiExecutionFetch = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
export interface GeminiExecutionAdapterOptions {
  credential: CredentialBoundary;
  credentialRef: CredentialReference;
  /**
   * Defaults to process.env. The adapter reads only CVF_AI_PROVIDER_TIMEOUT_MS from it. The SDK has its own environment
   * reads (GOOGLE_GENAI_USE_VERTEXAI / _ENTERPRISE, GOOGLE_API_KEY, GEMINI_API_KEY, GOOGLE_CLOUD_PROJECT / _LOCATION,
   * GOOGLE_GEMINI_BASE_URL, GOOGLE_VERTEX_BASE_URL, GOOGLE_GENAI_API_VERSION); the explicit constructor options below
   * take precedence over every one of them, and the guarded transport re-checks the destination and the credential.
   */
  env?: Record<string, string | undefined>;
  /** Test/transport seam; the SDK never receives the global fetch directly. */
  fetchImpl?: GeminiExecutionFetch;
  /** Overrides the API origin; still must be https, free of credentials and port, and classify as `gemini`. */
  baseUrl?: string;
  maxTokens?: number;
  timeoutMs?: number;
  /** Web injects its existing cancellation owner; Gateway has no Web dependency. */
  composeRequestSignal?: (signal: AbortSignal | undefined, timeoutMs: number) => GeminiRequestSignal;
}

/** Gateway fallback for callers without an existing cancellation owner. First cause wins. */
function composeSignal(request: AbortSignal | undefined, timeoutMs: number): GeminiRequestSignal {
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

function isAdmittedGeminiUrl(href: string): boolean {
  let url: URL;
  try { url = new URL(href); } catch { return false; }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
  // The key travels only in the x-goog-api-key header, never in the URL; model calls live under the pinned API version.
  if (url.searchParams.has("key") || !url.pathname.startsWith(`/${GEMINI_API_VERSION}/models/`)) return false;
  const destination = classifyAdapterDestination(href);
  return destination.kind === "provider" && destination.provider === "gemini";
}
function requestUrl(input: string | URL | Request): string {
  return typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
}
function requestedMaxTokens(options: GeminiExecutionAdapterOptions, input: ProviderExecutionAdapterInput): number {
  const candidates = [options.maxTokens, input.metadata?.maxTokens];
  const requested = candidates.find((value): value is number => typeof value === "number" && Number.isFinite(value) && value > 0) ?? 0;
  return Math.min(Math.max(Math.floor(requested), GEMINI_MIN_MAX_OUTPUT_TOKENS), GEMINI_MAX_MAX_OUTPUT_TOKENS);
}
/**
 * Rebuilds the outgoing headers from an allowlist. The x-goog-api-key header must be exactly the CVF-resolved key;
 * anything else (a missing or different key, an Authorization override) returns null and the request is not made.
 */
function allowlistedHeaders(source: HeadersInit | undefined, secret: string): Headers | null {
  const out = new Headers();
  let authorized = false;
  new Headers(source).forEach((value, name) => {
    const key = name.toLowerCase();
    if (key === KEY_HEADER) { authorized = value === secret; if (authorized) out.set(KEY_HEADER, value); }
    else if (ALLOWED_REQUEST_HEADERS.has(key)) out.set(key, value);
  });
  return authorized ? out : null;
}
/** Output is the in-range sum of answer and thinking tokens: thinking is billed and limited as output. */
function usageOf(response: GenerateContentResponse): GatewayProviderUsage | undefined {
  const usage = response.usageMetadata;
  if (!usage) return undefined;
  const hasOutput = typeof usage.candidatesTokenCount === "number" || typeof usage.thoughtsTokenCount === "number";
  const outputTokens = hasOutput ? (usage.candidatesTokenCount ?? 0) + (usage.thoughtsTokenCount ?? 0) : undefined;
  return sanitizeGatewayProviderUsage({ inputTokens: usage.promptTokenCount, outputTokens, totalTokens: usage.totalTokenCount });
}
/** The answer is every non-thought text part of the first candidate; thought parts are never part of the output. */
function answerText(response: GenerateContentResponse): string {
  const parts = response.candidates?.[0]?.content?.parts ?? [];
  return parts.flatMap((part) => (part.thought !== true && typeof part.text === "string" ? [part.text] : [])).join("");
}
function isAbortLike(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { name?: unknown }).name === "AbortError";
}

/**
 * One Gemini generateContent text invocation through the official SDK; no SDK retry, no automatic continuation (each
 * would be another billed request outside the bridge's control), no provider fallback and no secret captured at
 * construction. Usage is reported only when the response carries it. Experimental: no live proof yet.
 */
export function createGeminiExecutionAdapter(options: GeminiExecutionAdapterOptions): ProviderExecutionAdapter {
  const credentialRef = { ...options.credentialRef, envNames: [...options.credentialRef.envNames] };
  return {
    providerId: "gemini",
    async execute(input: ProviderExecutionAdapterInput): Promise<ProviderExecutionAdapterResult> {
      const env = options.env ?? process.env;
      const configuredTimeout = Number(options.timeoutMs ?? env.CVF_AI_PROVIDER_TIMEOUT_MS ?? GEMINI_DEFAULT_TIMEOUT_MS);
      const timeoutMs = Number.isFinite(configuredTimeout) && configuredTimeout > 0 ? Math.max(1_000, configuredTimeout) : GEMINI_DEFAULT_TIMEOUT_MS;
      const cancellation = (options.composeRequestSignal ?? composeSignal)(input.signal, timeoutMs);
      let credentialFingerprint: string | undefined;
      let guardFailure: "destination_denied" | "credential_unavailable" | null = null;
      try {
        cancellation.throwIfTerminal();
        if (input.providerId !== "gemini" || credentialRef.providerId !== "gemini") throw new ProviderExecutionError("invalid_identity");
        if (!(GEMINI_EXECUTION_MODELS as readonly string[]).includes(input.modelId)) throw new ProviderExecutionError("invalid_identity");
        const origin = (options.baseUrl ?? GEMINI_API_ORIGIN).replace(/\/+$/, "");
        if (!isAdmittedGeminiUrl(`${origin}/${GEMINI_API_VERSION}/models/${input.modelId}:generateContent`)) throw new ProviderExecutionError("destination_denied");
        // Trimmed once: fetch Headers trims values, so the exact key comparison below must see the same string.
        const secret = options.credential.resolveSecretForRuntime(credentialRef)?.trim();
        if (!secret) throw new ProviderExecutionError("credential_unavailable");
        // A key that cannot be an HTTP header value (non-ASCII, control or inner whitespace) would make fetch throw a TypeError
        // that looks like a network failure; it is an unusable credential, refused before any request.
        if (!HEADER_SAFE_KEY.test(secret)) throw new ProviderExecutionError("credential_unavailable");
        credentialFingerprint = fingerprintSecret(secret);
        cancellation.throwIfTerminal();
        const baseFetch: GeminiExecutionFetch = options.fetchImpl ?? ((url, init) => globalThis.fetch(url, init));
        const guardedFetch: GeminiExecutionFetch = async (url, init) => {
          // Every SDK request is re-checked; redirects are never followed.
          if (url instanceof Request || !isAdmittedGeminiUrl(requestUrl(url))) { guardFailure = "destination_denied"; throw new ProviderExecutionError("destination_denied"); }
          const headers = allowlistedHeaders(init?.headers, secret);
          if (!headers) { guardFailure = "credential_unavailable"; throw new ProviderExecutionError("credential_unavailable"); }
          return baseFetch(url, { ...init, headers, redirect: "error" });
        };
        let client: GoogleGenAI;
        // Explicit options win over every SDK environment read: vertexai/enterprise false (GOOGLE_GENAI_USE_*), apiKey
        // (GOOGLE_API_KEY / GEMINI_API_KEY), httpOptions.baseUrl (GOOGLE_*_BASE_URL) and httpOptions.apiVersion
        // (GOOGLE_GENAI_API_VERSION). GOOGLE_CLOUD_PROJECT / _LOCATION are read but only used for Vertex. No httpOptions.retryOptions
        // (no SDK retry) and no httpOptions.timeout (the deadline is the abort signal, so no x-server-timeout header).
        try {
          client = new GoogleGenAI({
            vertexai: false, enterprise: false, apiKey: secret,
            httpOptions: { baseUrl: origin, apiVersion: GEMINI_API_VERSION, fetch: guardedFetch },
          });
        }
        catch { throw new ProviderExecutionError("unknown_error"); }
        const response = await client.models.generateContent({
          model: input.modelId,
          contents: [{ role: "user", parts: [{ text: input.prompt }] }],
          config: {
            ...(input.systemPrompt !== undefined ? { systemInstruction: input.systemPrompt } : {}),
            maxOutputTokens: requestedMaxTokens(options, input),
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM, includeThoughts: false },
            automaticContinuation: false,
            abortSignal: cancellation.signal,
          },
        });
        cancellation.throwIfTerminal();
        const usage = usageOf(response);
        const text = answerText(response);
        const blockReason = response.promptFeedback?.blockReason;
        const blocked = blockReason !== undefined && String(blockReason) !== "BLOCK_REASON_UNSPECIFIED";
        // Only STOP is a complete answer: MAX_TOKENS, SAFETY, RECITATION, BLOCKLIST, PROHIBITED_CONTENT, SPII, OTHER,
        // CONTINUATION and every other finish reason (or none) is incomplete, as is a blocked prompt or an empty text.
        if (blocked || String(response.candidates?.[0]?.finishReason) !== "STOP" || !text.trim()) {
          throw new ProviderExecutionError("output_incomplete", { httpStatus: 200, usage, credentialFingerprint });
        }
        return {
          text, credentialFingerprint,
          ...(typeof response.modelVersion === "string" && response.modelVersion ? { observedModelId: response.modelVersion } : {}),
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
        if (isAbortLike(error)) throw new ProviderExecutionError("request_cancelled", { httpStatus: 499, credentialFingerprint });
        if (error instanceof ApiError) {
          // 402 is Google's documented depleted-Prepay-credits status; a 429 cannot be told apart from a rate limit by status alone.
          if (error.status === 402) throw new ProviderExecutionError("quota_locked", { httpStatus: 402, credentialFingerprint });
          throw new ProviderExecutionError("provider_http_error", { httpStatus: error.status, credentialFingerprint });
        }
        // A transport failure is a TypeError from fetch, possibly kept as `cause` of an SDK-wrapped error.
        const networkFailure = error instanceof TypeError || (error instanceof Error && error.cause instanceof TypeError);
        throw new ProviderExecutionError(networkFailure ? "network_error" : "unknown_error", { credentialFingerprint });
      } finally { cancellation.dispose(); }
    },
  };
}
