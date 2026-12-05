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

Change summary: CVF Web multi-agent workflow fixes after v5.0.0. A stale state read in the workflow hook skipped every agent while the run still reported completed; each agent now runs once, a missing key or provider error marks the task and run failed, the completion callback gets this run's last output, and the dashboard no longer closes the panel on success, which discarded the results. Risk is checked once, on the user's request, before any provider call: fixed role guidance ("critical constraints") and earlier agents' AI text no longer raise an R3 confirmation mid-run or block simple mode, while a risky request or a declared higher governance level still asks once up front. CHANGELOG [Unreleased] records both.

Changed owners: `CHANGELOG.md`, `EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/` (dashboard layout, MultiAgentPanel, the multi-agent workflow hook, and tests).

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; 5 existing files changed and 1 test file added under an existing folder; no new dependency, route, environment variable or network call. Enforcement and risk-check rules are unchanged; the panel now evaluates them once on the user's request instead of on each generated agent prompt.

Validation: Every copied file is byte-identical to the stated private source commit. In the private tree 5 named vitest files (82 tests) pass, `npm run check` (tsc --noEmit) in cvf-web is clean and eslint with --max-warnings=0 reports nothing on the changed files. An independent review approved the change. No provider call was made. CI is the public gate.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"63d59413f1bb46286f17ae367909aa74486b2205","sourceCommit":"b6098f0bd8bec470fc881bf6a167e69df86621a8","changedPaths":["CHANGELOG.md","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/(dashboard)/layout.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/MultiAgentPanel.alibaba-guard.test.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/MultiAgentPanel.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/MultiAgentPanel.workflow.test.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/multi-agent.test.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/multi-agent.tsx"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
