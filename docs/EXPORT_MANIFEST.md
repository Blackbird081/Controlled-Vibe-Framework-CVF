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

Change summary: CVF Web Home specifications that withhold the first local preview now name the reason for the receiving agent in fixed English wording (physical-safety hazard, outside action, a named outside-effect cue category, sensitive data, high-risk terms or a certified template floor of R2 or higher) and ask it to confirm with the user during intake when the wording only describes the result; no user text is copied into the rules. A whole request part (the multi-line description or a clarification) answered again now points at Task instead of being repeated, while short parts never do. Open questions strip the user's list markers before matching, and "none yet" in the files/samples/links answer is not an open question unless an uncertainty follows. Risk levels and first-preview grants are unchanged. CHANGELOG [Unreleased] records it.

Changed owners: `EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/` (SpecExport, Home spec export, Home open questions, Home intake rules, Home composer, and tests), `CHANGELOG.md`.

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; one test file added beside the existing Home export tests; no new route, dependency or workflow.

Validation: Every copied file is byte-identical to the stated private source commit, except `CHANGELOG.md`. In the private tree the Home, SpecExport, risk and Home page suites pass (2,444 tests; two unrelated timing-sensitive tests passed on rerun), eslint with --max-warnings=0 and `tsc --noEmit` are clean. Independent review returned FAIL, then PASS_WITH_FIXES on re-verification, and every finding was applied. No provider call was made. CI is the public gate.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"17c9f92139b75c0f02d51bc3962233f720d03aff","sourceCommit":"6afb70bb226b90414aaeabebb812ca1839f4eae6","changedPaths":["CHANGELOG.md","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/SpecExport.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/home/HomeSpecComposer.export.test.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/home/HomeSpecComposer.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/home/home-spec-export.trial-c.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/home/home-spec-export.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/home/home-spec-open-questions.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/spec-export-home-intake.ts"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
