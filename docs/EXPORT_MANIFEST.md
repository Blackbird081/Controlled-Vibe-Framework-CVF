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

Change summary: A repair the owner asks for in the project's own program now has one section, Owner-Requested Repair, in the project development standard. It holds the conditions, what does not hold the repair back and the order of work. A project whose activation is not reviewed yet no longer has to refuse such a repair. An edit made outside governed work does not count as a failed repair tranche. Rules for governed tranches do not change.

Changed owners: Project development standard, milestone coverage contract, downstream agent template, workspace rules and the workspace onboarding test.

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; The template, workspace rules and milestone contract stay summaries that agree with the one section in the standard. A project whose pinned Core lacks that section uses the full chain. The template stays within its byte budget.

Validation: The workspace onboarding, doctor, activation and instruction carrier tests passed locally, together with the offline workflow and commit-range checks. Markdown lint is left to public CI. Four agent runs with invented data installed this rule: all four repaired the program with the right amounts, and one met every hand-over criterion. This does not show that agents follow every step reliably. No provider governance proof or deployment is claimed.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"1b7782b8c4de6b14067fb9ebf1b3d584b560e525","sourceCommit":"0aa682ef9b7b6e292ae465baa2e94cd502fe2287","changedPaths":["docs/reference/CVF_PRODUCT_MILESTONE_COVERAGE_CONTRACT_2026-10-23.md","docs/reference/CVF_WORKSPACE_RULES.md","docs/reference/downstream_gate_profile/CVF_PROJECT_DEVELOPMENT_APPLICATION_STANDARD.md","governance/compat/test_workspace_onboarding_contract.py","governance/toolkit/05_OPERATION/CVF_DOWNSTREAM_AGENTS_TEMPLATE.md"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
