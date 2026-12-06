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

Change summary: CVF Web gains a governed Claude API-key lane. A new Model Gateway adapter calls Claude through the official `@anthropic-ai/sdk` and the governed `/api/execute` route runs it next to OpenAI and Alibaba, with the same risk, DLP, budget, admission and receipt controls. Every SDK request is re-checked against the gateway destination policy with redirects refused; retries, SDK logging and telemetry are off; outgoing headers are rebuilt from an allowlist and the bearer must be the CVF-resolved key. Claude Opus, Sonnet and Haiku 5.5 are allowlisted (default Sonnet 5.5), the key is read from `CVF_ANTHROPIC_API_KEY` then `ANTHROPIC_API_KEY`, and the subscription lane still wins when it is switched on. A request for an unsupported provider is refused instead of falling through to Alibaba; stale Claude model ids and first-block answer parsing are fixed. PROVIDERS.md and CHANGELOG [Unreleased] record the lane as Experimental.

Changed owners: `CHANGELOG.md`, `PROVIDERS.md`, `EXTENSIONS/CVF_MODEL_GATEWAY/` (Claude adapter, capability registry row, exports, README, package manifest and lockfile), `EXTENSIONS/CVF_EXECUTION_PLANE_FOUNDATION/package-lock.json` (records the gateway dependency), `EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/` (execute and providers routes, gateway execution, key resolver, route budget, lane metadata, MAO failure projection, Settings and ProviderSwitcher model ids, lockfile, and tests).

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; 5 files added under existing folders (one adapter, one key resolver, three test files) and existing files changed; no new route. One new runtime dependency, `@anthropic-ai/sdk` 1.17.0 (Apache-2.0, pinned exactly), used only by the Claude adapter; one new optional server environment variable, `CVF_ANTHROPIC_API_KEY`. The public `CVF_MODEL_GATEWAY/src/index.ts` keeps its own barrel and gains only the two Claude export lines.

Validation: Every copied file is byte-identical to the stated private source commit, except `CHANGELOG.md`, `PROVIDERS.md`, the public gateway `src/index.ts` (two export lines added) and the Execution Plane lockfile (regenerated with `npm install --package-lock-only`). In the private tree the gateway `npm run check` is clean and the Claude adapter and registry tests pass (59 tests); cvf-web `tsc --noEmit` is clean and the touched route, gateway execution, providers, Settings, lane metadata and MAO test files pass. Independent review returned PASS_WITH_FIXES and the fixes were re-verified. One operator-approved live call through the gateway adapter passed on `claude-sonnet-5-5`; no governed-route live run was made. CI is the public gate.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"9a6e7c15b475df300a1de690038b425cce06cd88","sourceCommit":"808c3cd44ebf6fe0e9007a54d92aff392dca9361","changedPaths":["CHANGELOG.md","EXTENSIONS/CVF_EXECUTION_PLANE_FOUNDATION/package-lock.json","EXTENSIONS/CVF_MODEL_GATEWAY/README.md","EXTENSIONS/CVF_MODEL_GATEWAY/package-lock.json","EXTENSIONS/CVF_MODEL_GATEWAY/package.json","EXTENSIONS/CVF_MODEL_GATEWAY/src/index.ts","EXTENSIONS/CVF_MODEL_GATEWAY/src/provider-capability-registry.ts","EXTENSIONS/CVF_MODEL_GATEWAY/src/providers/anthropic/execution-adapter.ts","EXTENSIONS/CVF_MODEL_GATEWAY/tests/provider-capability-registry.test.ts","EXTENSIONS/CVF_MODEL_GATEWAY/tests/providers/anthropic/execution-adapter.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/package-lock.json","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/api/execute/route-provider-routing.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/api/execute/route.canonical-build.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/api/execute/route.canonical-denials.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/api/execute/route.claude-api-key-lane.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/api/execute/route.dlp.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/api/execute/route.provider-attempt-admission.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/api/execute/route.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/api/providers/route.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/api/providers/route.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/ProviderSwitcher.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/Settings.test.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/Settings.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/ai/providers.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/ai/providers.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/ai/types.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/anthropic-env.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/anthropic-env.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/canonical-web-gateway-execution.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/canonical-web-gateway-execution.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/execute-route-budget.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/governed-route-providers.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/openclaw-engine.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/provider-lane-metadata.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/provider-lane-metadata.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/server/mao-canonical-role-plan.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/server/mao-canonical-single-worker.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/server/mao-canonical-single-worker.ts","PROVIDERS.md"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
