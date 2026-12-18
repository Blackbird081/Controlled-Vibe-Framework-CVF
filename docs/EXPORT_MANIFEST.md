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

Change summary: Projects can follow optional workspace guidance before asking a business question. Project authority is unchanged. The Web lockfile updates Vite to 8.3.7, its required build dependencies and semver, retaining the Vitest release and audit threshold.

Changed owners: Workspace rules, downstream instructions, workspace creation, update and root wrapper scripts, technical product catalog and the Web dependency lock.

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED. No new files or routes. No private workspace data.

Validation: The five routing files match the encoding-corrected sources after public name mapping. The Web lock matches the private source commit. Clean install, dependency audit and non-live Web tests were checked locally.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"0daaeb87f48f6599177a0a0b7b35ae61cf378623","sourceCommit":"4276932b015ffb46b472f05d7379582a9240a4f7","changedPaths":["EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/package-lock.json","docs/reference/CVF_TECHNICAL_PRODUCT_CATALOG_2026-05-18.md","docs/reference/CVF_WORKSPACE_RULES.md","governance/toolkit/05_OPERATION/CVF_DOWNSTREAM_AGENTS_TEMPLATE.md","scripts/install_cvf_workspace_root_wrappers.ps1","scripts/new-cvf-workspace.ps1","scripts/update_cvf_workspace_public_core.ps1"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
