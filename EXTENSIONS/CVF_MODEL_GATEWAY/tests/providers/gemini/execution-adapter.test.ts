import { describe, expect, it, vi } from "vitest";
import {
  GEMINI_EXECUTION_MODELS,
  createGeminiExecutionAdapter,
} from "../../../src/providers/gemini/execution-adapter";
import type { GeminiExecutionFetch } from "../../../src/providers/gemini/execution-adapter";
import { CredentialBoundary, fingerprintSecret } from "../../../src/credential-boundary";

const MODEL = "gemini-4-hydrogen";
const SECRET = "fixture-gemini-secret-do-not-emit";
const reference = { providerId: "gemini", keyId: "web-gemini", envNames: ["CVF_GEMINI_API_KEY", "GOOGLE_AI_API_KEY", "GEMINI_API_KEY"] };
const input = { traceId: "trace-gemini", providerId: "gemini", modelId: MODEL, prompt: "Question", systemPrompt: "System" };

type Part = { text?: string; thought?: boolean; functionCall?: Record<string, unknown> };
interface BodyOptions {
  parts?: Part[]; finishReason?: string | null; promptFeedback?: Record<string, unknown>; noCandidates?: boolean;
  promptTokens?: number; candidateTokens?: number | null; thoughtTokens?: number | null; totalTokens?: number; model?: string | null;
}
/** Builds a generateContent JSON response body. */
function body(options: BodyOptions = {}): string {
  const parts = options.parts ?? [{ text: "plan", thought: true }, { text: "Answer" }];
  return JSON.stringify({
    ...(options.noCandidates ? {} : { candidates: [{ content: { role: "model", parts }, ...(options.finishReason === null ? {} : { finishReason: options.finishReason ?? "STOP" }), index: 0 }] }),
    ...(options.promptFeedback ? { promptFeedback: options.promptFeedback } : {}),
    usageMetadata: {
      promptTokenCount: options.promptTokens ?? 11,
      ...(options.candidateTokens === null ? {} : { candidatesTokenCount: options.candidateTokens ?? 7 }),
      ...(options.thoughtTokens === null ? {} : { thoughtsTokenCount: options.thoughtTokens ?? 5 }),
      totalTokenCount: options.totalTokens ?? 23,
    },
    ...(options.model === null ? {} : { modelVersion: options.model ?? MODEL }),
  });
}
const okResponse = (text: string = body()) => new Response(text, { status: 200, headers: { "content-type": "application/json" } });
const errorResponse = (status: number, grpcStatus: string) => new Response(
  JSON.stringify({ error: { code: status, status: grpcStatus, message: "provider text that must never cross the boundary" } }),
  { status, headers: { "content-type": "application/json" } },
);

function fixture(respond: () => Promise<Response> | Response = () => okResponse(), extra: Record<string, unknown> = {}) {
  const env: Record<string, string | undefined> = { GEMINI_API_KEY: SECRET };
  const fetchImpl = vi.fn<Parameters<GeminiExecutionFetch>, ReturnType<GeminiExecutionFetch>>(async () => respond());
  const credential = new CredentialBoundary(env);
  const adapter = createGeminiExecutionAdapter({ credential, credentialRef: reference, env, fetchImpl, ...extra });
  return { env, fetchImpl, adapter };
}
const sentBody = (f: ReturnType<typeof fixture>, call = 0) => JSON.parse(String(f.fetchImpl.mock.calls[call][1]?.body));

describe("Gemini execution adapter (injected transport, no network)", () => {
  it("returns the joined non-thought text parts with provider-reported usage (thinking counted as output)", async () => {
    const f = fixture(() => okResponse(body({ parts: [
      { text: "plan", thought: true }, { text: "Hello " }, { text: "hidden", thought: true }, { text: "world" },
    ] })));
    expect(await f.adapter.execute(input)).toEqual({
      text: "Hello world", credentialFingerprint: fingerprintSecret(SECRET), observedModelId: MODEL,
      usage: { inputTokens: 11, outputTokens: 12 }, providerUsage: { inputTokens: 11, outputTokens: 12, totalTokens: 23 },
    });
    expect(f.fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("sends the governed request shape: v1beta generateContent, key header, system instruction, one user turn, medium thinking", async () => {
    const f = fixture();
    await f.adapter.execute(input);
    const [url, init] = f.fetchImpl.mock.calls[0];
    expect(String(url)).toBe(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`);
    expect(init?.method).toBe("POST");
    expect(new Headers(init?.headers).get("x-goog-api-key")).toBe(SECRET);
    expect(sentBody(f)).toMatchObject({
      contents: [{ role: "user", parts: [{ text: "Question" }] }],
      systemInstruction: { parts: [{ text: "System" }] },
      generationConfig: { maxOutputTokens: 16000, thinkingConfig: { thinkingLevel: "MEDIUM", includeThoughts: false } },
    });
  });

  it("omits the system instruction when absent and never raises maxOutputTokens below 16000 (but honors a larger request)", async () => {
    const small = fixture(undefined, { maxTokens: 512 });
    await small.adapter.execute({ ...input, systemPrompt: undefined });
    expect(sentBody(small).generationConfig.maxOutputTokens).toBe(16000);
    expect(sentBody(small)).not.toHaveProperty("systemInstruction");
    const large = fixture(undefined, { maxTokens: 20000 });
    await large.adapter.execute(input);
    expect(sentBody(large).generationConfig.maxOutputTokens).toBe(20000);
    const fromMetadata = fixture();
    await fromMetadata.adapter.execute({ ...input, metadata: { maxTokens: 24000 } });
    expect(sentBody(fromMetadata).generationConfig.maxOutputTokens).toBe(24000);
  });

  it("clamps maxOutputTokens to the 64000 ceiling from options and from metadata", async () => {
    const fromOption = fixture(undefined, { maxTokens: 1_000_000 });
    await fromOption.adapter.execute(input);
    expect(sentBody(fromOption).generationConfig.maxOutputTokens).toBe(64000);
    const fromMetadata = fixture();
    await fromMetadata.adapter.execute({ ...input, metadata: { maxTokens: 9_999_999 } });
    expect(sentBody(fromMetadata).generationConfig.maxOutputTokens).toBe(64000);
  });

  it("sends no sampling parameters", async () => {
    const f = fixture();
    await f.adapter.execute(input);
    const body = sentBody(f);
    for (const key of ["temperature", "topP", "topK", "top_p", "top_k"]) {
      expect(body.generationConfig).not.toHaveProperty(key);
      expect(body).not.toHaveProperty(key);
    }
    expect(body.contents.map((turn: { role: string }) => turn.role)).toEqual(["user"]);
  });

  it("makes exactly one request: automatic continuation and SDK retries are off", async () => {
    const f = fixture(() => errorResponse(503, "UNAVAILABLE"));
    await expect(f.adapter.execute(input)).rejects.toMatchObject({ diagnostic: { code: "provider_http_error", httpStatus: 503 } });
    expect(f.fetchImpl).toHaveBeenCalledTimes(1);
    const continuation = fixture(() => okResponse(body({ finishReason: "CONTINUATION" })));
    await expect(continuation.adapter.execute(input)).rejects.toMatchObject({ diagnostic: { code: "output_incomplete" } });
    expect(continuation.fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("keeps the request header allowlist: extra and conflicting headers are dropped, the key is the resolved one", async () => {
    const f = fixture();
    await f.adapter.execute(input);
    const headers = new Headers(f.fetchImpl.mock.calls[0][1]?.headers);
    expect(headers.get("x-goog-api-key")).toBe(SECRET);
    expect(headers.get("content-type")).toContain("application/json");
    expect([...headers.keys()].every((name) => ["x-goog-api-key", "content-type", "accept", "user-agent", "x-goog-api-client"].includes(name))).toBe(true);
    expect(headers.has("x-server-timeout")).toBe(false);
    expect(headers.has("authorization")).toBe(false);
  });

  it("neutralises SDK environment: Vertex, other API keys, base URLs, API version and cloud project cannot change destination or key", async () => {
    vi.stubEnv("GOOGLE_GENAI_USE_VERTEXAI", "true");
    vi.stubEnv("GOOGLE_GENAI_USE_ENTERPRISE", "true");
    vi.stubEnv("GOOGLE_API_KEY", "attacker-google-key");
    vi.stubEnv("GEMINI_API_KEY", "attacker-gemini-key");
    vi.stubEnv("GOOGLE_CLOUD_PROJECT", "attacker-project");
    vi.stubEnv("GOOGLE_CLOUD_LOCATION", "attacker-location");
    vi.stubEnv("GOOGLE_GEMINI_BASE_URL", "https://evil.example.com");
    vi.stubEnv("GOOGLE_VERTEX_BASE_URL", "https://evil.example.com");
    vi.stubEnv("GOOGLE_GENAI_API_VERSION", "v1alpha");
    const debug = vi.spyOn(console, "debug").mockImplementation(() => undefined);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      const f = fixture();
      await f.adapter.execute(input);
      expect(f.fetchImpl).toHaveBeenCalledTimes(1);
      const [url, init] = f.fetchImpl.mock.calls[0];
      expect(String(url)).toBe(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`);
      const headers = new Headers(init?.headers);
      expect(headers.get("x-goog-api-key")).toBe(SECRET);
      expect(JSON.stringify([...headers.entries()])).not.toContain("attacker");
      expect(debug).not.toHaveBeenCalled();
      // The SDK may warn that both key variables are set; it names the variables, never a value, and the explicit key still wins.
      expect(JSON.stringify(warn.mock.calls)).not.toContain("attacker");
      expect(JSON.stringify(warn.mock.calls)).not.toContain(SECRET);
    } finally { debug.mockRestore(); warn.mockRestore(); vi.unstubAllEnvs(); }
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

  it("forces redirect: 'error' on the transport request", async () => {
    const f = fixture();
    await f.adapter.execute(input);
    expect(f.fetchImpl.mock.calls[0][1]?.redirect).toBe("error");
  });

  it.each(GEMINI_EXECUTION_MODELS)("admits %s", async (model) => {
    const f = fixture(() => okResponse(body({ model })));
    await expect(f.adapter.execute({ ...input, modelId: model })).resolves.toMatchObject({ observedModelId: model });
  });

  it.each(["gemini-2.5-flash", "gemini-4-argon", "gemini-3.8-flash", "gemini-4-hydrogen/../x"])("refuses a model outside the allowlist before any egress: %s", async (modelId) => {
    const f = fixture();
    await expect(f.adapter.execute({ ...input, modelId })).rejects.toMatchObject({ diagnostic: { code: "invalid_identity" } });
    expect(f.fetchImpl).not.toHaveBeenCalled();
  });

  it("refuses a mismatched provider or credential identity before any egress", async () => {
    const f = fixture();
    await expect(f.adapter.execute({ ...input, providerId: "openai" })).rejects.toMatchObject({ diagnostic: { code: "invalid_identity" } });
    const other = createGeminiExecutionAdapter({
      credential: new CredentialBoundary({ GEMINI_API_KEY: SECRET }), credentialRef: { ...reference, providerId: "openai" },
      env: {}, fetchImpl: f.fetchImpl,
    });
    await expect(other.execute(input)).rejects.toMatchObject({ diagnostic: { code: "invalid_identity" } });
    expect(f.fetchImpl).not.toHaveBeenCalled();
  });

  it.each([["non-ASCII", `${SECRET}\u00e9`], ["inner space", `${SECRET} x`], ["control character", `${SECRET}\u0007`], ["inner newline", `${SECRET}\nx`]])(
    "refuses a key with %s as credential_unavailable before any request, without leaking it", async (_label, key) => {
      const env: Record<string, string | undefined> = { GEMINI_API_KEY: key };
      const fetchImpl = vi.fn<Parameters<GeminiExecutionFetch>, ReturnType<GeminiExecutionFetch>>(async () => okResponse());
      const adapter = createGeminiExecutionAdapter({ credential: new CredentialBoundary(env), credentialRef: reference, env, fetchImpl });
      const error = await adapter.execute(input).catch((e) => e);
      expect(error.diagnostic.code).toBe("credential_unavailable");
      expect(JSON.stringify(error.diagnostic)).not.toContain(SECRET);
      expect(fetchImpl).not.toHaveBeenCalled();
    });

  it("fails closed without a key", async () => {
    const env: Record<string, string | undefined> = {};
    const fetchImpl = vi.fn<Parameters<GeminiExecutionFetch>, ReturnType<GeminiExecutionFetch>>(async () => okResponse());
    const adapter = createGeminiExecutionAdapter({ credential: new CredentialBoundary(env), credentialRef: reference, env, fetchImpl });
    await expect(adapter.execute(input)).rejects.toMatchObject({ diagnostic: { code: "credential_unavailable" } });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it.each([
    "https://api.openai.com",
    "https://evil.example.com",
    "http://generativelanguage.googleapis.com",
    "https://generativelanguage.googleapis.com:8443",
    "https://user:pass@generativelanguage.googleapis.com",
    "https://aiplatform.googleapis.com",
  ])("denies a destination that is not the admitted Gemini host: %s", async (baseUrl) => {
    const f = fixture(undefined, { baseUrl });
    await expect(f.adapter.execute(input)).rejects.toMatchObject({ diagnostic: { code: "destination_denied" } });
    expect(f.fetchImpl).not.toHaveBeenCalled();
  });

  it("classifies a thought-only or empty answer as output_incomplete and keeps the usage", async () => {
    const thoughtOnly = fixture(() => okResponse(body({ parts: [{ text: "plan", thought: true }] })));
    await expect(thoughtOnly.adapter.execute(input)).rejects.toMatchObject({ diagnostic: { code: "output_incomplete", usage: { inputTokens: 11, outputTokens: 12 } } });
    const blank = fixture(() => okResponse(body({ parts: [{ text: "  " }] })));
    await expect(blank.adapter.execute(input)).rejects.toMatchObject({ diagnostic: { code: "output_incomplete" } });
    const noParts = fixture(() => okResponse(body({ parts: [] })));
    await expect(noParts.adapter.execute(input)).rejects.toMatchObject({ diagnostic: { code: "output_incomplete" } });
  });

  it.each([
    "MAX_TOKENS", "SAFETY", "RECITATION", "LANGUAGE", "OTHER", "BLOCKLIST", "PROHIBITED_CONTENT", "SPII",
    "MALFORMED_FUNCTION_CALL", "UNEXPECTED_TOOL_CALL", "MALFORMED_RESPONSE", "CONTINUATION", "FINISH_REASON_UNSPECIFIED",
  ])("treats finishReason %s as output_incomplete even when text is present", async (finishReason) => {
    const f = fixture(() => okResponse(body({ finishReason })));
    await expect(f.adapter.execute(input)).rejects.toMatchObject({ diagnostic: { code: "output_incomplete", httpStatus: 200 } });
  });

  it("treats a missing finishReason as output_incomplete", async () => {
    const f = fixture(() => okResponse(body({ finishReason: null })));
    await expect(f.adapter.execute(input)).rejects.toMatchObject({ diagnostic: { code: "output_incomplete" } });
  });

  it.each(["SAFETY", "OTHER", "BLOCKLIST", "PROHIBITED_CONTENT", "IMAGE_SAFETY"])("treats a prompt-level blockReason %s as output_incomplete", async (blockReason) => {
    const f = fixture(() => okResponse(body({ noCandidates: true, promptFeedback: { blockReason } })));
    await expect(f.adapter.execute(input)).rejects.toMatchObject({ diagnostic: { code: "output_incomplete", httpStatus: 200 } });
    const withText = fixture(() => okResponse(body({ promptFeedback: { blockReason } })));
    await expect(withText.adapter.execute(input)).rejects.toMatchObject({ diagnostic: { code: "output_incomplete" } });
  });

  it("ignores an unspecified blockReason and takes observedModelId only from modelVersion", async () => {
    const f = fixture(() => okResponse(body({ promptFeedback: { blockReason: "BLOCK_REASON_UNSPECIFIED" }, model: null })));
    const result = await f.adapter.execute(input);
    expect(result.text).toBe("Answer");
    expect(result).not.toHaveProperty("observedModelId");
  });

  it("reports usage only from the response and omits it when absent", async () => {
    const f = fixture(() => okResponse(JSON.stringify({ candidates: [{ content: { parts: [{ text: "Answer" }] }, finishReason: "STOP" }] })));
    const result = await f.adapter.execute(input);
    expect(result.text).toBe("Answer");
    expect(result).not.toHaveProperty("usage");
    expect(result).not.toHaveProperty("providerUsage");
  });

  it("sums answer tokens when thinking tokens are not reported", async () => {
    const f = fixture(() => okResponse(body({ thoughtTokens: null })));
    expect(await f.adapter.execute(input)).toMatchObject({ usage: { inputTokens: 11, outputTokens: 7 } });
  });

  it("maps HTTP 402 (depleted Prepay credits) to quota_locked without forwarding provider text", async () => {
    const f = fixture(() => errorResponse(402, "PAYMENT_REQUIRED"));
    const error = await f.adapter.execute(input).catch((e) => e);
    expect(error.diagnostic).toMatchObject({ code: "quota_locked", httpStatus: 402, credentialFingerprint: fingerprintSecret(SECRET) });
    expect(JSON.stringify(error.diagnostic)).not.toContain("provider text");
    expect(String(error.message)).not.toContain("provider text");
    expect(error.toGatewayEnvelope("t").retryable).toBe(false);
  });

  it.each([
    [429, "RESOURCE_EXHAUSTED", true],
    [500, "INTERNAL", true],
    [503, "UNAVAILABLE", true],
    [504, "DEADLINE_EXCEEDED", true],
    [400, "INVALID_ARGUMENT", false],
    [401, "UNAUTHENTICATED", false],
    [403, "PERMISSION_DENIED", false],
    [404, "NOT_FOUND", false],
  ])("maps HTTP %i (%s) to provider_http_error, retryable=%s per the existing contract", async (status, grpcStatus, retryable) => {
    const f = fixture(() => errorResponse(status, grpcStatus));
    const error = await f.adapter.execute(input).catch((e) => e);
    expect(error.diagnostic).toMatchObject({ code: "provider_http_error", httpStatus: status });
    expect(error.toGatewayEnvelope("t").retryable).toBe(retryable);
    expect(String(error.message)).not.toContain("provider text");
    expect(JSON.stringify(error.diagnostic)).not.toContain("provider text");
  });

  it("maps a non-JSON provider error body to provider_http_error without leaking it", async () => {
    const f = fixture(() => new Response("raw provider text", { status: 502, headers: { "content-type": "text/plain" } }));
    const error = await f.adapter.execute(input).catch((e) => e);
    expect(error.diagnostic).toMatchObject({ code: "provider_http_error", httpStatus: 502 });
    expect(JSON.stringify(error.diagnostic)).not.toContain("raw provider text");
    expect(String(error.message)).not.toContain("raw provider text");
  });

  it("maps a transport TypeError to network_error with exactly one fetch", async () => {
    const f = fixture(() => { throw new TypeError("fetch failed: secret-host-detail"); });
    const error = await f.adapter.execute(input).catch((e) => e);
    expect(error.diagnostic.code).toBe("network_error");
    expect(String(error.message)).not.toContain("secret-host-detail");
    expect(f.fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("maps a TypeError kept as the cause of another error to network_error", async () => {
    const f = fixture(() => { throw new Error("wrapped: secret-wrapped-detail", { cause: new TypeError("terminated") }); });
    const error = await f.adapter.execute(input).catch((e) => e);
    expect(error.diagnostic.code).toBe("network_error");
    expect(JSON.stringify(error.diagnostic)).not.toContain("secret-wrapped-detail");
  });

  it("maps a body-read failure (TypeError while reading the response) to network_error", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) { controller.enqueue(encoder.encode("{\"candidates\":")); controller.error(new TypeError("terminated: secret-socket-detail")); },
    });
    const f = fixture(() => new Response(stream, { status: 200, headers: { "content-type": "application/json" } }));
    const error = await f.adapter.execute(input).catch((e) => e);
    expect(error.diagnostic.code).toBe("network_error");
    expect(JSON.stringify(error.diagnostic)).not.toContain("secret-socket-detail");
  });

  it("maps a local SDK fault that is not an API or transport condition to unknown_error", async () => {
    const f = fixture(() => okResponse("{not json"));
    const error = await f.adapter.execute(input).catch((e) => e);
    expect(error.diagnostic.code).toBe("unknown_error");
    expect(JSON.stringify(error.diagnostic)).not.toContain("not json");
    expect(String(error.message)).not.toContain("not json");
  });

  it("trims surrounding whitespace from the resolved key so the header check still matches", async () => {
    const env: Record<string, string | undefined> = { GEMINI_API_KEY: ` ${SECRET} \n` };
    const fetchImpl = vi.fn<Parameters<GeminiExecutionFetch>, ReturnType<GeminiExecutionFetch>>(async () => okResponse());
    const adapter = createGeminiExecutionAdapter({ credential: new CredentialBoundary(env), credentialRef: reference, env, fetchImpl });
    const result = await adapter.execute(input);
    expect(result.text).toBeTruthy();
    expect(result.credentialFingerprint).toBe(fingerprintSecret(SECRET));
    expect(new Headers(fetchImpl.mock.calls[0][1]?.headers).get("x-goog-api-key")).toBe(SECRET);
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
    const f = fixture(() => errorResponse(500, "INTERNAL"));
    const error = await f.adapter.execute(input).catch((e) => e);
    expect(JSON.stringify(error.diagnostic)).not.toContain(SECRET);
    expect(JSON.stringify(error.toGatewayEnvelope("t"))).not.toContain(SECRET);
  });
});
