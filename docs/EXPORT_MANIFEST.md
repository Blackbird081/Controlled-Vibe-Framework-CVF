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

Change summary: Two tools that project agents run inside the shared Core no longer leave files there. The workspace check fetches the public version without writing FETCH_HEAD, and the package listing tool writes no compiled Python files. Before this, agents reported those files to an owner who could not use the information. The Excel cell checker of the frontend UI package now counts the formula cells whose saved number it did not check, and how many of them have no saved number. Its exit code does not change. Four development libraries of the Web interface move to patched versions, because a security advisory for js-yaml stopped the dependency check.

Changed owners: Workspace check, package listing tool, Excel cell checker of the frontend UI package and their tests. Web dependency lock.

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; No rule, template, package list or gate changes. A Git older than 2.29 does not know the fetch option, so the workspace check falls back to the earlier command there and still leaves FETCH_HEAD.

Validation: The offline workflow and commit-range checks and the tests of the three tools are run on this branch; results are in the pull request. Markdown lint is left to public CI. Four agent runs, two on a Core with the FETCH_HEAD repair and two on the Core just before it, left that file only in the earlier Core. None of the four hand-over messages mentioned the file, so these runs do not show clearer messages. The compiled-file repair came out of those runs and has a test but no agent run. The Excel checker still compares a formula by its expression only, so a wrong saved number is not detected. npm audit reports no known vulnerability in the Web lock after the change; the Web build and tests are left to public CI.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"aed3f7a389036d46aa7c353e4eccfcc0aeb29ec9","sourceCommit":"639bd90409745453c22dfe476964e6b825c0c6fb","changedPaths":["EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/package-lock.json","docs/reference/agent_system_skills/packages/cvf-engineering-frontend-ui/scripts/check_xlsx_cells.py","governance/compat/run_skill_control_plane_inventory.py","governance/compat/test_skill_control_plane_inventory.py","governance/compat/test_workspace_doctor_readiness.py","scripts/check_cvf_workspace_agent_enforcement.ps1","scripts/test_check_xlsx_cells.py"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
