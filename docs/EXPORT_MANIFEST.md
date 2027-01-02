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

Change summary: Stop the project gate and two Core checks from passing when a Git read fails or another work order changes. Decide activation from the bytes that were verified, and keep activation receipts current when only the line endings of three project configuration files change.

Changed owners: Project gate runner, workspace activation check, shared gate reader, forbidden file check, export disposition check and their tests.

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED. Only these repairs were applied to the public project gate. No new gate file or receipt format is added. Existing installations keep their pins.

Validation: Offline Windows tests passed 97 cases and skipped 2 across five test files. One further profile case requires a registry outside this distribution and fails the same way without this change. Hosted checks are pending.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"2d5466bf462b4939a2db63f99080e2791216facd","sourceCommit":"48ae7ca26f6080d59a6792fdedd023e6ba249967","changedPaths":["governance/compat/check_forbidden_filesystem_state.py","governance/compat/check_public_export_disposition.py","governance/compat/test_core_git_paths.py","governance/compat/test_downstream_git_paths.py","governance/compat/test_workspace_activation.py","scripts/lib/downstream_governance/cvf_dg_common.py","scripts/lib/downstream_governance/cvf_downstream_gate_runner.py","scripts/lib/downstream_governance/cvf_workspace_activation.py"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
