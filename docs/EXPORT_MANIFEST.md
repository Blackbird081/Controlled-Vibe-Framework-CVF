# Public Export Manifest

Memory class: POINTER_RECORD
Status: ACTIVE_REFERENCE
docType: reference

## Purpose

Bind current public changes to their source and preserve the historical export
inventory without presenting that inventory as current release proof.

## Scope / Applies To

Owner: public projection release steward. Applies to the curated public export;
private session, dispatch and release approval evidence remain in provenance.

## Contract / Requirements

Every substantive public change carries the summary below and a generated
same-delta path binding. The exporter derives that binding after projection.

## Enforcement / Verification

The existing public candidate preflight and baseline-update public profile
reject missing, unchanged or incomplete change evidence. Frozen inventory bytes
are checked by their raw SHA256. Current public CI determines candidate status.

## Related Artifacts

- [Public documentation index](INDEX.md).
- [Release manifest](reference/CVF_RELEASE_MANIFEST.md).
- [Frozen May 9 inventory](evidence/archive/EXPORT_MANIFEST_2026-05-09.md).

## Claim Boundary

Public change traceability does not prove private closure, provider governance,
production readiness or a successful QBS benchmark claim.

## Public Change Evidence

Change summary: CVF Web lets users bring their own Claude or OpenAI key to governed `/api/execute` runs, so a public deployment does not need to hold an operator key. The key saved in the browser's Settings is sent per request in the `x-cvf-user-provider-key` header, never in the body. The server validates it (a malformed key returns 400 `USER_PROVIDER_KEY_INVALID`, echoes nothing and never falls back to a server key), uses it before any server key and only for that run through a per-request credential boundary, and ignores it for Alibaba, DeepSeek and the Claude subscription lane. Risk, DLP, quota, rate limit, admission and receipts apply unchanged; receipts keep only the key id and short fingerprint, and the provider-attempt ledger and cost events mark user-paid runs. Home readiness and ProcessingScreen accept a browser key, and Settings explains how the key is used in English and Vietnamese. CHANGELOG [Unreleased] records it.

Changed owners: `CHANGELOG.md`, `EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/` (execute route and final response, gateway execution credential wiring, provider-attempt admission, execute telemetry and control-plane cost events, user-key helpers for browser and server, useExecute, ProcessingScreen, Home, Settings, and tests).

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; 4 files added under existing folders (two user-key helpers and two test files) and existing files changed; no new route or dependency. One new request header, `x-cvf-user-provider-key`, accepted only for the Claude API-key lane and OpenAI.

Validation: Every copied file is byte-identical to the stated private source commit, except `CHANGELOG.md` (bullet inserted). In the private tree cvf-web `tsc --noEmit` is clean, eslint with --max-warnings=0 reports nothing on the changed files, the governed file-size and execute-route step-sequence checkers are compliant, and the touched and new test files pass (280 tests in the final review run). Independent review returned PASS_WITH_FIXES, and the fixes were re-verified as PASS. No provider call was made. CI is the public gate.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"99c482b788f503dab8d53ef821fd5aeb21170426","sourceCommit":"044a3ca081a07446307854447366e7643f61f026","changedPaths":["CHANGELOG.md","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/(dashboard)/home/page.test.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/(dashboard)/home/page.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/api/execute/route-final-response.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/api/execute/route.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/api/execute/route.user-provider-key.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/ProcessingScreen.test.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/ProcessingScreen.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/Settings.test.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/Settings.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/ai/types.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/canonical-web-gateway-execution.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/canonical-web-gateway-execution.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/control-plane-events.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/execute-telemetry.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/hooks/useExecute.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/hooks/useExecute.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/provider-attempt-admission.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/server/user-provider-key.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/server/user-provider-key.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/user-provider-key.ts"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
