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

Change summary: Development-owned MVP before user feedback becomes a rule every agent follows. Each milestone's done condition must be something the development team can produce and evidence up to a usable MVP; the owner's real job, a human walkthrough, user feedback, future natural samples, an external account or a single outside case belongs to the later release and improvement step and never gates a milestone or holds a lane open; a checkpoint that needs future samples names its expiry. Public `AGENTS.md` states it in Protocol / Contract / Requirements, the product milestone coverage contract adds it to Roadmap Creation And Progressive Detail, and the project AGENTS template carries the same sentence. CHANGELOG [Unreleased] records it.

Changed owners: `AGENTS.md` and its exported source `governance/toolkit/05_OPERATION/CVF_PUBLIC_CORE_AGENTS.md` (the same four lines, byte-identical), `CHANGELOG.md`, `docs/reference/CVF_PRODUCT_MILESTONE_COVERAGE_CONTRACT_2026-10-23.md` (one paragraph added), `governance/toolkit/05_OPERATION/CVF_DOWNSTREAM_AGENTS_TEMPLATE.md` (one sentence appended; line count unchanged at 180).

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; no file added, moved or removed; no new route, dependency, checker or workflow; text-only changes inside existing files.

Validation: The project AGENTS template is byte-identical to the stated private source commit. The public `AGENTS.md` and contract are public projections that differ from the private files, so the same paragraph is applied to each without the private-only learning-record pointer. In the private tree the carrier compaction gate is compliant and the workspace onboarding and doctor tests pass (9). No provider call was made. CI is the public gate.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"eb7a127db4bc67791f3585d5ba93ff9907c9b998","sourceCommit":"751bd11e7a3a5f6a8e3939eb8567b0d85b164ca2","changedPaths":["AGENTS.md","CHANGELOG.md","docs/reference/CVF_PRODUCT_MILESTONE_COVERAGE_CONTRACT_2026-10-23.md","governance/toolkit/05_OPERATION/CVF_DOWNSTREAM_AGENTS_TEMPLATE.md","governance/toolkit/05_OPERATION/CVF_PUBLIC_CORE_AGENTS.md"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
