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

Change summary: A workspace's shared Core is no longer moved without the owner naming the affected projects. The updater plans before it writes, stops while a dependent project is in neither the repin list nor the staying list, changes only listed pins, keeps a backup and restores after a late failure. Generated root wrappers no longer pull the Core in place, overlays into the Core are refused, and guides tell agents to report a stale Core instead of updating it. The workspace doctor still fails its freshness check when the Core is behind the remote, with a message that this is not permission to update.

Changed owners: Workspace updater, root wrapper installer, manager, bootstrap, clone initializer and doctor scripts, the shared workspace rules library, the public AGENTS and continuation files, workspace guides, the technical catalog, ADR-062, the core knowledge base and its system chain map fingerprint.

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; One new script library under scripts/lib. Workspace scripts, guidance and records only. The knowledge base fingerprint in the system chain map follows its new text; its review date is unchanged. No runtime, gate profile, registry or version change.

Validation: Local offline checks on Windows only. The updater's test suites are not distributed in this repository. No provider or live behavior was tested.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"58d10adc72f5b683148afada76deee9537edc64d","sourceCommit":"50799b5e9b8c672f96af69255266016012b364e1","changedPaths":["AGENTS.md","AGENT_HANDOFF.md","docs/CVF_ARCHITECTURE_DECISIONS.md","docs/CVF_CORE_KNOWLEDGE_BASE.md","docs/GET_STARTED.md","docs/guides/CVF_PROJECT_REFERENCE.md","docs/guides/CVF_WORKSPACE_CLASSIFICATION_AND_USAGE_GUIDE.md","docs/reference/CVF_NEW_MACHINE_SETUP_CHECKLIST.md","docs/reference/CVF_TECHNICAL_PRODUCT_CATALOG_2026-05-18.md","docs/reference/CVF_W114_PUBLIC_EVIDENCE_PACKET_2026-04-23.md","docs/reference/CVF_WORKSPACE_OVERLAY_PIPELINE_STANDARD_2026-07-07.md","docs/reference/CVF_WORKSPACE_PAID_USER_AUTHORING_GUIDE.md","docs/reference/CVF_WORKSPACE_PAID_USER_SAFE_ONBOARDING_FLOW.md","docs/reference/CVF_WORKSPACE_RULES.md","docs/reference/system_chain/CVF_SYSTEM_CHAIN_MAP.json","docs/reference/workspace_distribution/README.md","governance/toolkit/05_OPERATION/CVF_DOWNSTREAM_AGENTS_TEMPLATE.md","governance/toolkit/05_OPERATION/CVF_PUBLIC_CORE_AGENTS.md","governance/toolkit/05_OPERATION/CVF_PUBLIC_CORE_CONTINUATION.md","governance/toolkit/05_OPERATION/CVF_WORKSPACE_ISOLATION_GUARD.md","scripts/check_cvf_workspace_agent_enforcement.ps1","scripts/initialize_cvf_project_clone.ps1","scripts/install_cvf_workspace_root_wrappers.ps1","scripts/lib/CvfWorkspaceRules.ps1","scripts/lib/downstream_catalog/CvfDownstreamBootstrapContent.ps1","scripts/lib/downstream_catalog/CvfGoldenHarnessSupport.ps1","scripts/manage_cvf_workspace.ps1","scripts/new-cvf-workspace.ps1","scripts/update_cvf_workspace_public_core.ps1"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
