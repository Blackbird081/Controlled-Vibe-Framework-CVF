# CVF Model Gateway

`CVF_MODEL_GATEWAY` is the approved `B* Merge 3` gateway package.

It gives CVF one official gateway surface for:

- runtime adapter contracts and adapters from `CVF_v1.7.3_RUNTIME_ADAPTER_HUB`
- intake / validation / certification entrypoints from `CVF_v1.2.1_EXTERNAL_INTEGRATION`
- model-provider registry, provider health, quota, routing, fallback, sticky
  session, credential boundary, and gateway receipt primitives adapted from the
  CVF 16.5 `freellmapi` reference

Current-cycle execution class:

- `wrapper/re-export merge`
- `implementation-owner upgrade` for the model gateway runtime primitives
- source lineage stays explicit; legacy reference files are not copied wholesale
- active risk-model assets and release-evidence paths do not move

Source lineage:

- `EXTENSIONS/CVF_v1.7.3_RUNTIME_ADAPTER_HUB/`
- `EXTENSIONS/CVF_v1.2.1_EXTERNAL_INTEGRATION/`
- `.private_reference/legacy/CVF 16.5/freellmapi/`

Guard Contract boundary:

- routing fails closed on `deny`
- routing pauses on `requires_approval`
- provider choice requires registry allow-list, health usability, and quota allow
- receipts preserve policy, routing, fallback, quota, validation, and credential
  metadata without exposing raw secrets

Third-party dependency:

- `@anthropic-ai/sdk` 1.17.0 (Apache-2.0, official Anthropic TypeScript SDK) is used only by the Claude API-key adapter in `src/providers/anthropic/`; no other adapter imports it.
- `@google/genai` 3.7.0 (Apache-2.0, official Google Gen AI TypeScript SDK) is used only by the Gemini API-key adapter in `src/providers/gemini/`; no other adapter imports it. It is used because it accepts an injected `fetch` (`httpOptions.fetch`), so the adapter re-checks every request against the destination policy, forces `redirect: "error"`, rebuilds headers from an allowlist and requires the `x-goog-api-key` header to equal the CVF-resolved key. The adapter forces `vertexai: false`, passes `apiKey` and the base URL and API version explicitly (so `GOOGLE_GENAI_USE_*`, `GOOGLE_API_KEY`, `GEMINI_API_KEY`, `GOOGLE_*_BASE_URL` and `GOOGLE_GENAI_API_VERSION` cannot change the destination or credential), and turns off SDK retries and automatic continuation. The lane is Experimental with no live proof yet; it is tested offline only.
