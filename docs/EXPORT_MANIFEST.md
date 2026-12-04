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

Change summary: README.md and the new START_HERE.md are rewritten for newcomers. START_HERE is the single first page: what CVF is, current status, prerequisites, a PowerShell quick start with success signals, the Home pre-check example, what is and is not enforced for an outside coding agent, reading order and a glossary. README keeps reference and maintainer content, states one provider story, fixes the workspace bootstrap and doctor commands, and drops two links that were dead on this repository. Four light and dark diagrams are added under docs/assets/readme/.

Changed owners: `README.md`, `START_HERE.md`, `docs/assets/readme/` (eight SVG files).

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; one changed file, one new root document and one new asset folder of eight script-free SVG files made with the MIT diagram-design skill; no code, dependency, package, route or network call.

Validation: All ten files are byte-identical to the stated private source commit. Every relative link in README.md and START_HERE.md resolves in this repository. The private pre-commit governance chain (92 checks) passed on the source commits, and blind newcomer reads moved from 5/10 to 7/10.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"5e31218cb0942839d075a324f8696e84b004d7ee","sourceCommit":"45a32ae44af5d3e63d301cf66e3fd7bb7085171e","changedPaths":["README.md","START_HERE.md","docs/assets/readme/home-precheck-dark.svg","docs/assets/readme/home-precheck-light.svg","docs/assets/readme/lifecycle-dark.svg","docs/assets/readme/lifecycle-light.svg","docs/assets/readme/where-cvf-sits-dark.svg","docs/assets/readme/where-cvf-sits-light.svg","docs/assets/readme/workspace-layout-dark.svg","docs/assets/readme/workspace-layout-light.svg"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
