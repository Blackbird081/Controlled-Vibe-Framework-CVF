# Providers

Status: CURRENT PUBLIC PROVIDER BOUNDARY

CVF is provider-agnostic. Providers are execution lanes behind a governance
boundary, not the definition of CVF itself.

## Purpose

Explain the current public provider lanes, adapter expectations, and key
handling rules without implying unsupported provider parity.

## Scope

This file covers public provider posture and operator key handling. Detailed
release-gate evidence and quality benchmark methodology live under
`docs/evidence/` and `docs/benchmark/`.

## Claim Boundary

Provider claims are lane-specific. A provider may be adapter-ready without
being certified for parity, quality, cost, speed, reliability, or rate limits.

## Current Public Lane Status

| Provider | Model | Public status | Boundary |
|---|---|---|---|
| Alibaba/DashScope | `qwen-turbo` / configured lane | `CERTIFIED`: latest governed live canary PASS 6/6 on 2026-05-09. | Requires operator-supplied key; active release-quality lane. |
| DeepSeek | `deepseek-chat` | `CERTIFIED`: latest governed live canary PASS 6/6 on 2026-05-09. | Model-specific governed-path evidence; not a parity claim. |
| OpenAI | `gpt-4o-mini` | Historical/model-specific: 2026-05-09 governed live canary receipts are present, but their later projection does not itself reverse the reviewed R65 Option B disposition. The lane is not currently `CERTIFIED`. | `EXPERIMENTAL`; no certification badge or blanket OpenAI parity claim. Fresh governed promotion must reconcile the readiness matrix and Known Limitations L-007. |
| Gemini (API key) | `gemini-4-hydrogen` (default), `gemini-4-neon`, `gemini-4-carbon` | `EXPERIMENTAL`: governed-route API-key lane added 2026-12-06, tested offline only; no live call yet. Not `CERTIFIED`. | Server key (`CVF_GEMINI_API_KEY`, `GOOGLE_AI_API_KEY` or `GEMINI_API_KEY`) or the user's own key from Settings; no canary and no parity claim. |
| Claude (API key) | `claude-sonnet-5-5` (default), `claude-opus-5-5`, `claude-haiku-5-5` | `EXPERIMENTAL`: governed-route API-key lane added 2026-12-06; one Model Gateway adapter live call passed on `claude-sonnet-5-5`. Not `CERTIFIED`. | Requires an operator-supplied key on the server (`CVF_ANTHROPIC_API_KEY` or `ANTHROPIC_API_KEY`); no governed-route canary yet and no parity claim. |

## Adapter Requirements

A provider adapter should expose:

- provider id
- model id
- request id or equivalent trace id
- timeout and retry posture
- cost/token signal when available
- raw key redaction boundary
- error taxonomy
- output text or structured payload
- governance receipt metadata

## Key Handling

Use environment variables. Do not commit provider keys.

Accepted DashScope-compatible aliases:

```text
DASHSCOPE_API_KEY
ALIBABA_API_KEY
CVF_ALIBABA_API_KEY
CVF_BENCHMARK_ALIBABA_KEY
```

DeepSeek:

```text
DEEPSEEK_API_KEY
```

OpenAI:

```text
OPENAI_API_KEY
CVF_OPENAI_API_KEY
```

Gemini:

```text
GOOGLE_AI_API_KEY
GEMINI_API_KEY
CVF_GEMINI_API_KEY
```

Other provider keys should follow the same rule: operator supplied, never
printed, never committed, never included in evidence.
