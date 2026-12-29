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

Change summary: Project instructions ask about a rate that can count per item or per order, write a changed decision down before the product changes and ask which is current when the product and its record disagree. Every hand-over says how to open the result and what was not checked, and a repair says what was wrong and whose figures changed. The first-preview rules move from the project template to the project development standard, which the template names. They now also allow a requested fault repair in the project's own program files when git holds the content from before the repair.

Changed owners: Downstream agent template, project development standard, workspace rules and the workspace onboarding test.

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; The first-preview limits stay summarised in the project template and are held in full in the standard of the pinned Core. A project whose pinned Core lacks that section uses the full chain. The template stays within its byte budget.

Validation: The workspace onboarding, doctor, activation and instruction carrier tests passed locally, together with the offline workflow and commit-range checks. Markdown lint is left to public CI. The latest wording has not been rehearsed with agents. No provider execution or deployment is claimed.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"17e19533f45a81b797c7f8c13821aaf66999456d","sourceCommit":"bbaf9350f88845437fa8ca1fecc591ac2be5ea51","changedPaths":["docs/reference/CVF_WORKSPACE_RULES.md","docs/reference/downstream_gate_profile/CVF_PROJECT_DEVELOPMENT_APPLICATION_STANDARD.md","governance/compat/test_workspace_onboarding_contract.py","governance/toolkit/05_OPERATION/CVF_DOWNSTREAM_AGENTS_TEMPLATE.md"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
