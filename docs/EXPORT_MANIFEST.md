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

Change summary: A project's agents no longer wait for a person before they may write and test code on sample data. An R2 task is reviewed by an agent that did not write it, and the owner decides before real data, spend, provider calls, release to users or another real effect. Risk is classed per task, not by the project ceiling. The activation reviewer is an independent agent who is named in the receipt. A project may add a wait for the owner or another person only by citing the owner's words. A first preview or an owner-requested repair is committed locally by naming its own files; pushing still needs the owner. The installer guide names the files to commit in place of adding everything.

Changed owners: Project instruction template, project development application standard, workspace activation contract and the workspace installer guide text.

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; Wording of existing rules only. No file, gate, checker, form or approval step is added, and no gate code changes. The risk classes R0 to R3 and the R2 floor for production data, external APIs, security changes and governance-relevant behavior stay.

Validation: The offline workflow and commit-range checks are run on this branch; results are in the pull request. An independent agent reviewed the wording. On the private wording, four single agent runs without any provider key were graded by a separate agent: a clear request was built without waiting for a person, a request with open pay rules stopped to ask the owner, a request needing a company sheet, email and an AI service touched no real data and sent nothing, and a copy of a stalled project went on without a human reviewer while keeping its R2 label. One run wrote disabled code for an excluded effect, which the existing rule forbids; that gap is not closed here. The public template differs from the private one in other lines, and no agent run used these exact public bytes. Projects keep the earlier wording until their Core is updated.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"4468b61c368bf461e6050a07be2c39354901e7b1","sourceCommit":"c8f0f83793c9ffccb7eba395308cee41006b8767","changedPaths":["docs/reference/downstream_gate_profile/CVF_DOWNSTREAM_GATE_PROFILE_MIGRATION.md","docs/reference/downstream_gate_profile/CVF_PROJECT_DEVELOPMENT_APPLICATION_STANDARD.md","governance/toolkit/05_OPERATION/CVF_DOWNSTREAM_AGENTS_TEMPLATE.md","scripts/install_cvf_workspace_root_wrappers.ps1"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
