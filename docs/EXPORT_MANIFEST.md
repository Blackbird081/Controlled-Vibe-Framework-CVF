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

Change summary: CVF Web gains a governed Gemini API-key lane. A new Model Gateway adapter calls Gemini through the official `@google/genai` SDK with an injected transport: every request is re-checked against the gateway destination policy and the v1beta models path, redirects are refused, headers are rebuilt from an allowlist and the key must be the CVF-resolved one; Vertex, enterprise, environment API keys, base URLs, API version, automatic continuation and SDK retries are pinned off or explicit. The governed `/api/execute` route runs Gemini 4 Hydrogen (default), Neon and Carbon with the same risk, DLP, quota, admission and receipt controls as OpenAI and Claude, and accepts the user's own key through the existing `x-cvf-user-provider-key` header. Settings no longer injects a build-time `NEXT_PUBLIC_GEMINI_API_KEY` into browser settings, deprecated Gemini ids are replaced, and Gemini 4 Carbon pricing is added. The Jev provisioning test bundle now disables code splitting (the SDK adds dynamic imports), and execution telemetry reads the credential source with optional chaining. PROVIDERS.md and CHANGELOG [Unreleased] record the lane as Experimental with no live call.

Changed owners: `CHANGELOG.md`, `PROVIDERS.md`, `EXTENSIONS/CVF_MODEL_GATEWAY/` (Gemini adapter, capability registry row, exports, README, package manifest and lockfile), `EXTENSIONS/CVF_EXECUTION_PLANE_FOUNDATION/package-lock.json` (records the gateway dependency), `EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/` (execute route and provider routing, gateway execution, Gemini key resolver, user-key helpers, providers route, lane metadata, MAO failure projection, model catalog and pricing, Settings, ApiKeyWizard, ProviderSwitcher, lockfile, and tests).

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; 5 files added under existing folders (one adapter, one key resolver, three test files) and existing files changed; no new route. One new runtime dependency, `@google/genai` 3.7.0 (Apache-2.0, pinned exactly), used only by the Gemini adapter; one new optional server environment variable, `CVF_GEMINI_API_KEY`. The public `CVF_MODEL_GATEWAY/src/index.ts` keeps its own barrel and gains only the two Gemini export lines.

Validation: Every copied file is byte-identical to the stated private source commit, except `CHANGELOG.md`, `PROVIDERS.md`, the public gateway `src/index.ts` (two export lines added) and the Execution Plane lockfile (regenerated with `npm install --package-lock-only`). In the private tree the gateway `npm run check` is clean and the Gemini adapter tests pass (71); cvf-web `tsc --noEmit` is clean, eslint with --max-warnings=0 reports nothing on the changed files, the size and step-sequence checkers are compliant, the touched test files pass, and `next build --webpack` compiles. Independent review returned PASS_WITH_FIXES and the fixes were applied with tests. No provider call was made. CI is the public gate.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"215b12ff34d74b0f1ff3be5505052bdeb5577c06","sourceCommit":"42a42943ca6e2b810495998148d9e93b7c703205","changedPaths":["CHANGELOG.md","EXTENSIONS/CVF_EXECUTION_PLANE_FOUNDATION/package-lock.json","EXTENSIONS/CVF_MODEL_GATEWAY/README.md","EXTENSIONS/CVF_MODEL_GATEWAY/package-lock.json","EXTENSIONS/CVF_MODEL_GATEWAY/package.json","EXTENSIONS/CVF_MODEL_GATEWAY/src/index.ts","EXTENSIONS/CVF_MODEL_GATEWAY/src/provider-capability-registry.ts","EXTENSIONS/CVF_MODEL_GATEWAY/src/providers/gemini/execution-adapter.ts","EXTENSIONS/CVF_MODEL_GATEWAY/tests/provider-capability-registry.test.ts","EXTENSIONS/CVF_MODEL_GATEWAY/tests/providers/gemini/execution-adapter.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/package-lock.json","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/(dashboard)/home/page.test.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/(dashboard)/home/page.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/api/execute/route-final-response.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/api/execute/route-provider-routing.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/api/execute/route.canonical-build.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/api/execute/route.canonical-denials.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/api/execute/route.dlp.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/api/execute/route.gemini-api-key-lane.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/api/execute/route.provider-attempt-admission.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/api/execute/route.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/api/providers/route.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/api/providers/route.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/ApiKeyWizard.test.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/ApiKeyWizard.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/ProcessingScreen.test.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/ProcessingScreen.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/ProviderSwitcher.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/Settings.test.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/Settings.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/agent-model-catalog.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/ai/types.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/canonical-web-gateway-execution.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/canonical-web-gateway-execution.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/gemini-env.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/gemini-env.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/governed-route-providers.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/hooks/useExecute.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/hooks/useExecute.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/model-pricing.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/provider-lane-metadata.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/provider-lane-metadata.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/server/jev-trial-provisioning.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/server/mao-canonical-role-plan.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/server/mao-canonical-single-worker.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/server/mao-canonical-single-worker.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/server/user-provider-key.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/server/user-provider-key.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/user-provider-key.ts","PROVIDERS.md"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
