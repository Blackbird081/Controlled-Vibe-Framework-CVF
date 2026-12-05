# CVF Alibaba Free Quota Model Ledger

Memory class: GOVERNED_REFERENCE_LEDGER
Status: ACTIVE_REFERENCE
docType: reference
Last updated: 2026-12-05

## Purpose

Use the operator's current free quota before it expires, choosing the nearest
expiry first among models compatible with the authorized test. Expired models
are locked; no paid fallback is permitted. This is test-cost control, not a
model-quality ranking, production-default choice or a live execution grant.

## Scope / Applies To

The operator supplied Free Quota console screenshots in chat on 2026-12-05
and rotated the Alibaba API key the same day. The 20 visible rows below are
enabled with Stop-on-Exhaust On; absolute expiry dates are used because capture
time/timezone is unknown. The workspace ID is not visible in the screenshots.
The operator stated on 2026-12-05 that the new key and this capture belong to
the same workspace as the configured endpoint
(`ws-pxgeef9hg5vwddtl.ap-southeast-1`); this is an operator statement, not
independently verified by a live call or console query. Units are
console-displayed and rounded. Models absent from this capture are not admitted
without a fresh visible quota.

## Owner / Source

- Machine source: `docs/reference/model_gateway/CVF_ALIBABA_FREE_QUOTA_MODEL_LEDGER.json`.
- Gateway projection: `EXTENSIONS/CVF_MODEL_GATEWAY/src/alibaba-free-quota-model-ledger.ts`.
- Projection helper: `python scripts/refresh_alibaba_quota_ledger.py --write`; `--check` detects drift.
- Current credential: ignored `.cvf/config/alibaba.env.local`; existing Alibaba settings in local env files were synchronized. No raw key in tracked artifacts.
- Earlier snapshots (2026-11-11 and before) remain in Git and the dated connectivity records.

## Current Credential And Endpoint

Configured Singapore endpoint:
`ws-pxgeef9hg5vwddtl.ap-southeast-1.maas.aliyuncs.com`.
OpenAI-compatible path: `/compatible-mode/v1/chat/completions`. The canonical
local config supplies the key to Python and the Web server resolver. The operator
rotated the key on 2026-12-05; other clients must reload their configuration.

## Required Test Selection And Locks

1. Run `python scripts/cvf_alibaba_free_quota.py --family text` before selecting.
2. Choose earliest expiry among compatible models; ties sort by model code.
   Current text order is the two `*-character` rows (2027-02-09), then
   `qwen4-max`, `decision-model`, `glm-5.4` and `qwen4-35b-a3b`. Model family alone does not establish API
   compatibility; verify method and response with a bounded request.
3. Lock at the start of the displayed expiry date in Asia/Ho_Chi_Minh. The
   `qwen4-max`, `glm-5.4`, `decision-model` and `qwen4-35b-a3b` rows are new text
   entries; none matches a retired lock (the `glm-5.1`/`5.2`/`5.3` locks are
   exact IDs and do not cover `glm-5.4`).
4. Unlisted, expired, disabled, exhausted or Stop-on-Exhaust-off models are
   denied. Preserve deny-only retired IDs unless newly established explicitly.
5. Keep `CVF_ALIBABA_FREE_QUOTA_ONLY=1`; no paid fallback. Keep Stop-on-Exhaust on.
6. The operator stated on 2026-12-05 that the new key and this capture belong to
   the configured endpoint workspace; the local scope flag may be set on that
   basis. Workspace ID is not visible in the images, so billing equivalence
   remains an operator statement rather than independent proof.

## Current Model List

| Model | Family | Remaining / total | Expiry |
|---|---|---|---|
| `qwen4-max` | text | 1M / 1M | 2027-02-13 |
| `glm-5.4` | text | 1M / 1M | 2027-03-04 |
| `decision-model` | text | 1M / 1M | 2027-02-23 |
| `qwen4-35b-a3b` | text | 1M / 1M | 2027-03-04 |
| `qwen-plus-character` | text | 926.72K / 1M | 2027-02-09 |
| `qwen-flash-character` | text | 987.86K / 1M | 2027-02-09 |
| `qwen-mt-image-2.0` | vision | 100 / 100 | 2027-02-09 |
| `qwen-audio-3.1-asr-flash-message` | speech | 1M / 1M | 2027-02-09 |
| `qwen-audio-3.1-live` | speech | 36K / 36K | 2027-02-18 |
| `qwen-audio-3.1-tts-plus` | speech | 10K / 10K | 2027-02-09 |
| `qwen-audio-3.1-asr-flash-streaming` | speech | 1M / 1M | 2027-02-09 |
| `qwen-audio-3.1-realtime-flash` | speech | 1M / 1M | 2027-02-09 |
| `qwen-audio-3.1-asr-flash` | speech | 1M / 1M | 2027-02-09 |
| `qwen-audio-3.1-tts-flash` | speech | 1M / 1M | 2027-02-09 |
| `qwen-audio-3.1-asr-flash-filetrans` | speech | 1M / 1M | 2027-02-09 |
| `qwen-audio-3.1-tts-next` | speech | 1M / 1M | 2027-02-09 |
| `qwen3.8-livetranslate-flash-realtime` | speech | 1M / 1M | 2027-02-09 |
| `fun-asr-flash-2026-06-15` | speech | 36K / 36K | 2027-02-09 |
| `qwen-audio-3.1-realtime-plus` | speech | 1M / 1M | 2027-02-09 |
| `qwen3.7-text-embedding` | embedding | 1M / 1M | 2027-02-09 |

Balances are rounded capture observations, not current usage counters.

## Enforcement / Verification

- The pure gateway selector orders date-eligible entries and applies expiry,
  remaining-balance/status/Stop-on-Exhaust and endpoint-confirmation rules.
- The existing Web Alibaba completion path and gateway Alibaba streaming/vision
  entry points, plus the generic gateway Alibaba execute adapter, call the shared rule before their transport. The CSV endpoint's
  exact host is recognized; arbitrary MaaS subdomains remain denied.
- The Python planner emits a secret-free plan and never calls a provider.
  Existing standalone scripts or external clients are not an OS-level sandbox;
  agents must use this planner plus the current local config and their existing
  grants. No arbitrary-process interception, daemon or console mutation is claimed.
- `python scripts/refresh_alibaba_quota_ledger.py --check` verifies JSON/source
  agreement. Source-only tests check boundary dates, family selection and
  refusal conditions; no live governance proof or free billing is inferred.

## Documentation And Evidence Boundary

The previous workspace denial and quota observations are historical evidence:
[previous connectivity result](../../reviews/CVF_ALIBABA_QUOTA_CONNECTIVITY_2026-11-11.md).
The 2026-11-11 key returned HTTP 200 with the expected canary for both then-visible
text models; see `docs/reviews/evidence/cvf-alibaba-default-workspace-connectivity-20261111.json`.
No live call was made for the 2026-12-05 refresh, so no connectivity evidence
exists for the rotated key or the four new text models. Connectivity evidence,
when later recorded, demonstrates connectivity only, not governed execution or free billing.

## Public Export Disposition

DEFERRED_PRIVATE_ONLY

## Claim Boundary

This ledger describes operator-supplied quota data and cooperative selection
rules. It does not prove billing cost, model compatibility, live governance,
controller protection or system-chain completion. Key material stays local.
