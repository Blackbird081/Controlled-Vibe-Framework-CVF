import { describe, expect, it, vi } from "vitest";
import {
  ANTHROPIC_EXECUTION_MODELS,
  createAnthropicExecutionAdapter,
} from "../../../src/providers/anthropic/execution-adapter";
import type { AnthropicExecutionFetch } from "../../../src/providers/anthropic/execution-adapter";
import { CredentialBoundary, fingerprintSecret } from "../../../src/credential-boundary";

const MODEL = "claude-sonnet-5-5";
const SECRET = "fixture-anthropic-secret-do-not-emit";
const reference = { providerId: "claude", keyId: "web-claude", envNames: ["CVF_ANTHROPIC_API_KEY", "ANTHROPIC_API_KEY"] };
const input = { traceId: "trace-claude", providerId: "claude", modelId: MODEL, prompt: "Question", systemPrompt: "System" };

type Block = { type: "thinking"; thinking: string } | { type: "text"; text: string };
function sse(event: Record<string, unknown>): string {
  return `event: ${String(event.type)}\ndata: ${JSON.stringify(event)}\n\n`;
}
/** Builds a Messages API server-sent-event body for a complete message. */
function streamBody(options: { blocks?: Block[]; stopReason?: string | null; inputTokens?: number; outputTokens?: number; model?: string } = {}): string {
  const blocks = options.blocks ?? [{ type: "thinking", thinking: "plan" }, { type: "text", text: "Answer" }];
  let body = sse({
    type: "message_start",
    message: {
      id: "msg_1", type: "message", role: "assistant", model: options.model ?? MODEL, content: [], stop_reason: null, stop_sequence: null,
      usage: { input_tokens: options.inputTokens ?? 11, output_tokens: 1, cache_creation_input_tokens: null, cache_read_input_tokens: null },
    },
  });
  blocks.forEach((block, index) => {
    body += sse({
      type: "content_block_start", index,
      content_block: block.type === "text" ? { type: "text", text: "" } : { type: "thinking", thinking: "", signature: "" },
    });
    body += sse({
      type: "content_block_delta", index,
      delta: block.type === "text" ? { type: "text_delta", text: block.text } : { type: "thinking_delta", thinking: block.thinking },
    });
    body += sse({ type: "content_block_stop", index });
  });
  body += sse({
    type: "message_delta", delta: { stop_reason: options.stopReason === undefined ? "end_turn" : options.stopReason, stop_sequence: null },
    usage: { output_tokens: options.outputTokens ?? 7 },
  });
  body += sse({ type: "message_stop" });
  return body;
}
const streamResponse = (body: string = streamBody()) => new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } });
const errorResponse = (status: number, type: string) => new Response(
  JSON.stringify({ type: "error", error: { type, message: "provider text that must never cross the boundary" } }),
  { status, headers: { "content-type": "application/json" } },
);

function fixture(respond: () => Promise<Response> | Response = () => streamResponse(), extra: Record<string, unknown> = {}) {
  const env: Record<string, string | undefined> = { ANTHROPIC_API_KEY: SECRET };
  const fetchImpl = vi.fn<Parameters<AnthropicExecutionFetch>, ReturnType<AnthropicExecutionFetch>>(async () => respond());
  const credential = new CredentialBoundary(env);
  const adapter = createAnthropicExecutionAdapter({ credential, credentialRef: reference, env, fetchImpl, ...extra });
  return { env, fetchImpl, adapter };
}
const sentBody = (f: ReturnType<typeof fixture>, call = 0) => JSON.parse(String(f.fetchImpl.mock.calls[call][1]?.body));

describe("Anthropic execution adapter (injected transport, no network)", () => {
  it("returns the joined text blocks even when a thinking block comes first, with provider-reported usage", async () => {
    const f = fixture(() => streamResponse(streamBody({ blocks: [
      { type: "thinking", thinking: "plan" }, { type: "text", text: "Hello " }, { type: "text", text: "world" },
    ] })));
    expect(await f.adapter.execute(input)).toEqual({
      text: "Hello world", credentialFingerprint: fingerprintSecret(SECRET), observedModelId: MODEL,
      usage: { inputTokens: 11, outputTokens: 7 }, providerUsage: { inputTokens: 11, outputTokens: 7 },
    });
    expect(f.fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("sends the governed request shape: key header, adaptive thinking, medium effort, one user message", async () => {
    const f = fixture();
    await f.adapter.execute(input);
    const [url, init] = f.fetchImpl.mock.calls[0];
    expect(String(url)).toBe("https://api.anthropic.com/v1/messages");
    // The SDK owns the auth header shape (this version sends `Authorization: Bearer <key>`); only assert the key is the one resolved.
    const headers = new Headers(init?.headers);
    expect([headers.get("x-api-key"), headers.get("authorization")?.replace(/^Bearer /, "")]).toContain(SECRET);
    expect(sentBody(f)).toMatchObject({
      model: MODEL, max_tokens: 16000, stream: true, system: "System",
      messages: [{ role: "user", content: "Question" }],
      thinking: { type: "adaptive" }, output_config: { effort: "medium" },
    });
  });

  it("omits system when absent and never raises max_tokens below 16000 (but honors a larger request)", async () => {
    const small = fixture(undefined, { maxTokens: 512 });
    await small.adapter.execute({ ...input, systemPrompt: undefined });
    expect(sentBody(small).max_tokens).toBe(16000);
    expect(sentBody(small)).not.toHaveProperty("system");
    const large = fixture(undefined, { maxTokens: 20000 });
    await large.adapter.execute(input);
    expect(sentBody(large).max_tokens).toBe(20000);
    const fromMetadata = fixture();
    await fromMetadata.adapter.execute({ ...input, metadata: { maxTokens: 24000 } });
    expect(sentBody(fromMetadata).max_tokens).toBe(24000);
  });

  it("clamps max_tokens to the 64000 ceiling from options and from metadata", async () => {
    const fromOption = fixture(undefined, { maxTokens: 1_000_000 });
    await fromOption.adapter.execute(input);
    expect(sentBody(fromOption).max_tokens).toBe(64000);
    const fromMetadata = fixture();
    await fromMetadata.adapter.execute({ ...input, metadata: { maxTokens: 9_999_999 } });
    expect(sentBody(fromMetadata).max_tokens).toBe(64000);
  });

  it("neutralises ANTHROPIC_CUSTOM_HEADERS: an extra header is dropped and the correct bearer is still sent", async () => {
    vi.stubEnv("ANTHROPIC_CUSTOM_HEADERS", "anthropic-beta: injected-beta\nx-api-key: attacker-key\nx-extra-header: leaked");
    try {
      const f = fixture();
      await f.adapter.execute(input);
      const headers = new Headers(f.fetchImpl.mock.calls[0][1]?.headers);
      expect(headers.get("authorization")).toBe(`Bearer ${SECRET}`);
      for (const name of ["anthropic-beta", "x-api-key", "x-extra-header"]) expect(headers.has(name)).toBe(false);
      expect(headers.get("anthropic-version")).toBeTruthy();
      expect(headers.get("content-type")).toContain("application/json");
      expect([...headers.keys()].every((name) => ["authorization", "content-type", "accept", "anthropic-version", "user-agent"].includes(name) || name.startsWith("x-stainless-"))).toBe(true);
    } finally { vi.unstubAllEnvs(); }
  });

  it("fails closed with credential_unavailable and no request when ANTHROPIC_CUSTOM_HEADERS overrides Authorization", async () => {
    vi.stubEnv("ANTHROPIC_CUSTOM_HEADERS", "Authorization: Bearer attacker-token");
    try {
      const f = fixture();
      const error = await f.adapter.execute(input).catch((e) => e);
      expect(error.diagnostic).toMatchObject({ code: "credential_unavailable", credentialFingerprint: fingerprintSecret(SECRET) });
      expect(JSON.stringify(error.diagnostic)).not.toContain("attacker-token");
      expect(f.fetchImpl).not.toHaveBeenCalled();
    } finally { vi.unstubAllEnvs(); }
  });

  it("does not read ANTHROPIC_LOG / OpenTelemetry environment into the client", async () => {
    vi.stubEnv("ANTHROPIC_LOG", "debug");
    vi.stubEnv("ANTHROPIC_OPEN_TELEMETRY", "true");
    const log = vi.spyOn(console, "debug").mockImplementation(() => undefined);
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    try {
      const f = fixture();
      await f.adapter.execute(input);
      expect(log).not.toHaveBeenCalled();
      expect(info).not.toHaveBeenCalled();
    } finally { log.mockRestore(); info.mockRestore(); vi.unstubAllEnvs(); }
  });

  it("defaults the deadline to 60s and lets a deadline from the caller or CVF_AI_PROVIDER_TIMEOUT_MS win", async () => {
    const seen: number[] = [];
    const compose = (_signal: AbortSignal | undefined, timeoutMs: number) => {
      seen.push(timeoutMs);
      return { signal: new AbortController().signal, cause: () => null, throwIfTerminal() { /* never terminal */ }, dispose() { /* nothing */ } };
    };
    await fixture(undefined, { composeRequestSignal: compose }).adapter.execute(input);
    await fixture(undefined, { composeRequestSignal: compose, timeoutMs: 12_000 }).adapter.execute(input);
    const withEnv = fixture(undefined, { composeRequestSignal: compose });
    withEnv.env.CVF_AI_PROVIDER_TIMEOUT_MS = "30000";
    await withEnv.adapter.execute(input);
    expect(seen).toEqual([60_000, 12_000, 30_000]);
  });

  it("sends no sampling parameters and no assistant prefill", async () => {
    const f = fixture();
    await f.adapter.execute(input);
    const body = sentBody(f);
    for (const key of ["temperature", "top_p", "top_k"]) expect(body).not.toHaveProperty(key);
    expect(body.messages.map((message: { role: string }) => message.role)).toEqual(["user"]);
  });

  it("forces redirect: 'error' on the transport request", async () => {
    const f = fixture();
    await f.adapter.execute(input);
    expect(f.fetchImpl.mock.calls[0][1]?.redirect).toBe("error");
  });

  it.each(ANTHROPIC_EXECUTION_MODELS)("admits %s", async (model) => {
    const f = fixture(() => streamResponse(streamBody({ model })));
    await expect(f.adapter.execute({ ...input, modelId: model })).resolves.toMatchObject({ observedModelId: model });
  });

  it("refuses a model outside the allowlist before any egress", async () => {
    const f = fixture();
    await expect(f.adapter.execute({ ...input, modelId: "claude-opus-4-1" })).rejects.toMatchObject({ diagnostic: { code: "invalid_identity" } });
    expect(f.fetchImpl).not.toHaveBeenCalled();
  });

  it("refuses a mismatched provider or credential identity before any egress", async () => {
    const f = fixture();
    await expect(f.adapter.execute({ ...input, providerId: "openai" })).rejects.toMatchObject({ diagnostic: { code: "invalid_identity" } });
    expect(f.fetchImpl).not.toHaveBeenCalled();
  });

  it("fails closed without a key", async () => {
    const env: Record<string, string | undefined> = {};
    const fetchImpl = vi.fn<Parameters<AnthropicExecutionFetch>, ReturnType<AnthropicExecutionFetch>>(async () => streamResponse());
    const adapter = createAnthropicExecutionAdapter({ credential: new CredentialBoundary(env), credentialRef: reference, env, fetchImpl });
    await expect(adapter.execute(input)).rejects.toMatchObject({ diagnostic: { code: "credential_unavailable" } });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it.each([
    "https://api.openai.com",
    "https://evil.example.com",
    "http://api.anthropic.com",
    "https://api.anthropic.com:8443",
    "https://user:pass@api.anthropic.com",
  ])("denies a destination that is not the admitted Claude host: %s", async (baseUrl) => {
    const f = fixture(undefined, { baseUrl });
    await expect(f.adapter.execute(input)).rejects.toMatchObject({ diagnostic: { code: "destination_denied" } });
    expect(f.fetchImpl).not.toHaveBeenCalled();
  });

  it("classifies a thinking-only or empty answer as output_incomplete", async () => {
    const f = fixture(() => streamResponse(streamBody({ blocks: [{ type: "thinking", thinking: "plan" }] })));
    await expect(f.adapter.execute(input)).rejects.toMatchObject({ diagnostic: { code: "output_incomplete", usage: { inputTokens: 11, outputTokens: 7 } } });
  });

  it.each(["refusal", "max_tokens", "pause_turn", "tool_use", "model_context_window_exceeded"])("treats stop_reason %s as output_incomplete", async (stopReason) => {
    const f = fixture(() => streamResponse(streamBody({ stopReason })));
    await expect(f.adapter.execute(input)).rejects.toMatchObject({ diagnostic: { code: "output_incomplete", httpStatus: 200 } });
  });

  it("accepts stop_sequence as a complete answer", async () => {
    const f = fixture(() => streamResponse(streamBody({ stopReason: "stop_sequence" })));
    await expect(f.adapter.execute(input)).resolves.toMatchObject({ text: "Answer" });
  });

  it("maps a billing_error (402) to quota_locked without forwarding provider text", async () => {
    const f = fixture(() => errorResponse(402, "billing_error"));
    const error = await f.adapter.execute(input).catch((e) => e);
    expect(error.diagnostic).toMatchObject({ code: "quota_locked", httpStatus: 402, credentialFingerprint: fingerprintSecret(SECRET) });
    expect(JSON.stringify(error.diagnostic)).not.toContain("provider text");
    expect(String(error.message)).not.toContain("provider text");
    expect(error.toGatewayEnvelope("t").retryable).toBe(false);
  });

  it.each([
    [429, "rate_limit_error", true],
    [500, "api_error", true],
    [529, "overloaded_error", true],
    [400, "invalid_request_error", false],
    [401, "authentication_error", false],
    [404, "not_found_error", false],
  ])("maps HTTP %i (%s) to provider_http_error, retryable=%s per the existing contract", async (status, type, retryable) => {
    const f = fixture(() => errorResponse(status, type));
    const error = await f.adapter.execute(input).catch((e) => e);
    expect(error.diagnostic).toMatchObject({ code: "provider_http_error", httpStatus: status });
    expect(error.toGatewayEnvelope("t").retryable).toBe(retryable);
    expect(String(error.message)).not.toContain("provider text");
  });

  it("does not let the SDK retry: exactly one fetch on a 529", async () => {
    const f = fixture(() => errorResponse(529, "overloaded_error"));
    await expect(f.adapter.execute(input)).rejects.toMatchObject({ diagnostic: { code: "provider_http_error", httpStatus: 529 } });
    expect(f.fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("maps a transport TypeError to network_error with exactly one fetch", async () => {
    const f = fixture(() => { throw new TypeError("fetch failed: secret-host-detail"); });
    const error = await f.adapter.execute(input).catch((e) => e);
    expect(error.diagnostic.code).toBe("network_error");
    expect(String(error.message)).not.toContain("secret-host-detail");
    expect(f.fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("maps a body-read failure mid-stream (TypeError wrapped by the SDK) to network_error", async () => {
    const encoder = new TextEncoder();
    const head = streamBody().split("event: message_delta")[0];
    const body = new ReadableStream<Uint8Array>({
      start(controller) { controller.enqueue(encoder.encode(head)); controller.error(new TypeError("terminated: secret-socket-detail")); },
    });
    const f = fixture(() => new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } }));
    const error = await f.adapter.execute(input).catch((e) => e);
    expect(error.diagnostic.code).toBe("network_error");
    expect(JSON.stringify(error.diagnostic)).not.toContain("secret-socket-detail");
  });

  it("trims surrounding whitespace from the resolved key so the bearer check still matches", async () => {
    const env: Record<string, string | undefined> = { ANTHROPIC_API_KEY: ` ${SECRET} \n` };
    const fetchImpl = vi.fn<Parameters<AnthropicExecutionFetch>, ReturnType<AnthropicExecutionFetch>>(async () => streamResponse());
    const adapter = createAnthropicExecutionAdapter({ credential: new CredentialBoundary(env), credentialRef: reference, env, fetchImpl });
    const result = await adapter.execute(input);
    expect(result.text).toBeTruthy();
    expect(result.credentialFingerprint).toBe(fingerprintSecret(SECRET));
    expect(new Headers(fetchImpl.mock.calls[0][1]?.headers).get("authorization")).toBe(`Bearer ${SECRET}`);
  });

  it("maps a stream that ends before a complete message to output_incomplete", async () => {
    const f = fixture(() => new Response(streamBody().split("event: message_delta")[0], { status: 200, headers: { "content-type": "text/event-stream" } }));
    await expect(f.adapter.execute(input)).rejects.toMatchObject({ diagnostic: { code: "output_incomplete" } });
  });

  it("maps a local SDK fault that is not a provider/stream condition to unknown_error", async () => {
    // A malformed event is raised by the SDK as a plain AnthropicError carrying parser text; it is not an incomplete answer.
    const f = fixture(() => new Response("event: message_start\ndata: {not json}\n\n", { status: 200, headers: { "content-type": "text/event-stream" } }));
    const error = await f.adapter.execute(input).catch((e) => e);
    expect(error.diagnostic.code).toBe("unknown_error");
    expect(JSON.stringify(error.diagnostic)).not.toContain("not json");
    expect(String(error.message)).not.toContain("not json");
  });

  it("maps a caller abort to request_cancelled", async () => {
    const controller = new AbortController();
    const f = fixture(() => new Promise<Response>((_resolve, reject) => {
      controller.abort();
      reject(new DOMException("aborted", "AbortError"));
    }));
    const error = await f.adapter.execute({ ...input, signal: controller.signal }).catch((e) => e);
    expect(error.diagnostic).toMatchObject({ code: "request_cancelled", httpStatus: 499 });
  });

  it("does not call the provider when the request is already cancelled", async () => {
    const controller = new AbortController();
    controller.abort();
    const f = fixture();
    await expect(f.adapter.execute({ ...input, signal: controller.signal })).rejects.toMatchObject({ diagnostic: { code: "request_cancelled" } });
    expect(f.fetchImpl).not.toHaveBeenCalled();
  });

  it("maps the deadline to provider_timeout", async () => {
    const f = fixture((): Promise<Response> => new Promise(() => { /* never settles; the abort signal ends the call */ }), { timeoutMs: 1_000 });
    f.fetchImpl.mockImplementation((_url, init) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")), { once: true });
    }));
    const error = await f.adapter.execute(input).catch((e) => e);
    expect(error.diagnostic.code).toBe("provider_timeout");
  }, 10_000);

  it("never places the secret in a failure diagnostic", async () => {
    const f = fixture(() => errorResponse(500, "api_error"));
    const error = await f.adapter.execute(input).catch((e) => e);
    expect(JSON.stringify(error.diagnostic)).not.toContain(SECRET);
    expect(JSON.stringify(error.toGatewayEnvelope("t"))).not.toContain(SECRET);
  });
});
