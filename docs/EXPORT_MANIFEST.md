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

Change summary: New workspace projects now tell the AI assistant to record its `CVF Agent Declaration` (project, core commit, phase, risk ceiling, role, handoff and next move) in the project's active handoff, never in or as a footnote to a message the owner reads. The downstream AGENTS template said to "declare" or "emit" it without saying where, while the same template forbids those internal terms toward the owner; in a substitute-user trial the declaration reached the owner as an English footnote. The project session-memory text written at project creation carries the same instruction. CHANGELOG [Unreleased] records it.

Changed owners: `CHANGELOG.md`, `governance/toolkit/05_OPERATION/CVF_DOWNSTREAM_AGENTS_TEMPLATE.md` (three sentences reworded, line count unchanged at 180), `scripts/lib/downstream_catalog/CvfDownstreamBootstrapContent.ps1` (one sentence reworded in the generated project session memory).

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; no file added, moved or removed; no new route, dependency or rule; text-only changes inside existing files.

Validation: Both template files are byte-identical to the stated private source commit; `CHANGELOG.md` gains one Fixed entry. In the private tree the carrier compaction gate is compliant (180 lines, 18892 of 20480 bytes) and the workspace onboarding contract tests pass (3). No provider call was made. CI is the public gate.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"26243a7d171c98235f4f2e4f227e03b0a39c165b","sourceCommit":"4802961514e834f035a6f94b6e8def90de0f4d3b","changedPaths":["CHANGELOG.md","governance/toolkit/05_OPERATION/CVF_DOWNSTREAM_AGENTS_TEMPLATE.md","scripts/lib/downstream_catalog/CvfDownstreamBootstrapContent.ps1"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
