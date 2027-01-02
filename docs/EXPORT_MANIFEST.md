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

Change summary: Preserve file names in Git-based project and Core checks. Explain how people, agents and tools share work in CVF.

Changed owners: Project gate, Core checks, agent instructions, project template, introduction and positioning.

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED. The project gate remains self-contained. The Core checks share a separate Git reader. Existing installations keep their pins.

Validation: Offline Linux tests passed 29 path and size cases and 39 project profile cases. The remaining profile test requires a registry outside this distribution. Hosted checks are pending.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"a98e85b6bff45ae5ca218e819069aae5410262f8","sourceCommit":"786eec453ab7b998801b1a26d0e8b69fc5e5f6c2","changedPaths":["AGENTS.md","README.md","docs/GET_STARTED.md","docs/reference/CVF_GOVERNED_WORK_LIFECYCLE_AND_DESIGN_CONTROL_STANDARD_2026-06-11.md","docs/reference/CVF_POSITIONING.md","governance/compat/check_corpus_packet_source_hash.py","governance/compat/check_forbidden_filesystem_state.py","governance/compat/check_governed_file_size.py","governance/compat/check_markdown_structural_completeness.py","governance/compat/check_memory_governance_compat.py","governance/compat/check_public_export_disposition.py","governance/compat/check_truth_foundation_claim_guard.py","governance/compat/git_path_records.py","governance/compat/test_check_governed_file_size.py","governance/compat/test_core_git_paths.py","governance/compat/test_downstream_git_paths.py","governance/toolkit/05_OPERATION/CVF_DOWNSTREAM_AGENTS_TEMPLATE.md","governance/toolkit/05_OPERATION/CVF_PUBLIC_CORE_AGENTS.md","scripts/lib/downstream_governance/cvf_dg_common.py","scripts/lib/downstream_governance/cvf_downstream_gate_runner.py"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
