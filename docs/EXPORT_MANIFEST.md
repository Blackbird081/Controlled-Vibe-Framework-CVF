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

Change summary: CVF Web Home specifications that withhold the first local preview now name the specific cause for the receiving agent in fixed English wording (outside action such as sending a message or deleting data, production or security, database or API, explicit risk level), and the readable part, downloaded summary and on-screen summary tell the owner in Vietnamese or English, without jargon, why the assistant checks first; no user text is copied into the rules. Open questions drop a restatement whose content words all appear in an earlier one, an exclusions answer that only states what is left out is not a question unless it asks whether, and "nothing to attach" is an answer. Home "### Provided" lists labels only; the feature field is labelled "Core Features". The downstream AGENTS template asks agents to test every control they ask the owner to try and to name files created outside the project. Risk levels and first-preview grants are unchanged. CHANGELOG [Unreleased] records it.

Changed owners: `EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/` (SpecExport, Home spec export, open questions, readable section, composer, risk check, development template, and tests), `governance/toolkit/05_OPERATION/CVF_DOWNSTREAM_AGENTS_TEMPLATE.md`, `CHANGELOG.md`.

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; one test file added beside the existing Home export tests; no new route, dependency or workflow.

Validation: Every copied file is byte-identical to the stated private source commit, except `CHANGELOG.md`. In the private tree the Home, SpecExport and risk-check suites pass (29 files, 1,118 tests; three timing-sensitive UI tests timed out once under load and passed on rerun), eslint and `tsc --noEmit` are clean, and the workspace onboarding and doctor tests pass. Independent review returned PASS_WITH_FIXES and every finding was applied. No provider call was made. CI is the public gate.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"5c03b52d1c337317e484935d0a1619f867844e20","sourceCommit":"290ea2b85354ac6ffd82dfa8c559eb23ac100ada","changedPaths":["CHANGELOG.md","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/SpecExport.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/home/HomeSpecComposer.export.test.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/home/HomeSpecComposer.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/home/home-spec-export.dedupe.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/home/home-spec-export.no-preview-notice.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/home/home-spec-export.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/home/home-spec-open-questions.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/home/home-spec-readable.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/risk-check.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/templates/development.ts","governance/toolkit/05_OPERATION/CVF_DOWNSTREAM_AGENTS_TEMPLATE.md"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
