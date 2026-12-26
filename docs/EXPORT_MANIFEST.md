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

Change summary: The workspace updater replaces only the root cvfCoreCommit value and preserves all other manifest bytes. The project instructions distinguish a warning for an older Core from a failure for divergent history and reserve updates for the owner to approve.

Changed owners: Workspace updater and its shared rules library, downstream project template, overlay pipeline standard, workspace guide and technical product catalog.

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; Two existing PowerShell files and four documentation files change alongside this manifest. The public template and overlay keep their public-specific content. No new command, workflow, permission or package.

Validation: Four offline regression cases ran against the projected scripts in disposable Windows workspaces. They covered byte preservation, duplicate pins, a concurrent edit and rollback after the installer created a previously absent rules file. Public CI and real workspace updates are outside this check.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"40abd873f350cfd12b32da134535de0925c1ba89","sourceCommit":"b1c671015c128a3961960f434e420aea6dae2dd6","changedPaths":["docs/guides/CVF_WORKSPACE_CLASSIFICATION_AND_USAGE_GUIDE.md","docs/reference/CVF_TECHNICAL_PRODUCT_CATALOG_2026-05-18.md","docs/reference/CVF_WORKSPACE_OVERLAY_PIPELINE_STANDARD_2026-07-07.md","governance/toolkit/05_OPERATION/CVF_DOWNSTREAM_AGENTS_TEMPLATE.md","scripts/lib/CvfWorkspaceRules.ps1","scripts/update_cvf_workspace_public_core.ps1"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
