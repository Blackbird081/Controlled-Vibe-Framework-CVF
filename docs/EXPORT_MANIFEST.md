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

Change summary: New project instructions explain how to find an applicable skill in a verified Core and read its guidance with a receipt. The frontend package adds four web checks and a local example for restoring keyboard focus after clearing a filter.

Changed owners: Frontend guidance, example and MIT licence, frontend registry description, generated ASSF index and downstream project template. Existing projects and the two Web catalog files are unchanged.

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; The six files keep the existing skill ID, selection triggers and source integrity checks. The preview instructions distinguish reading linked examples from trying a copy inside the project.

Validation: The ASSF index, public instruction carrier and Web projection checks passed. Offline bootstrap produced the updated instructions. The inventory check still reports the same missing audit package as the base. The Web catalog description remains unchanged. No claim of live governance or autonomous skill use.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"ab5e933695cce625e472343810c4b0e62c140a61","sourceCommit":"1f15ca17c6b458ab424abf512191e10ec5657a96","changedPaths":["docs/reference/agent_system_skills/generated/skill-index.json","docs/reference/agent_system_skills/packages/cvf-engineering-frontend-ui/SKILL.md","docs/reference/agent_system_skills/packages/cvf-engineering-frontend-ui/examples/empty-state/LICENSE.upstream","docs/reference/agent_system_skills/packages/cvf-engineering-frontend-ui/examples/empty-state/index.html","docs/reference/agent_system_skills/registry/entries/cvf-engineering-frontend-ui.json","governance/toolkit/05_OPERATION/CVF_DOWNSTREAM_AGENTS_TEMPLATE.md"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
