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

Change summary: The web bug report form states what was really done, chat prompts may ask one important question and hand-overs keep open questions. New projects start at intake, reproduce a fault before fixing it and choose packages from a short list. A workspace may continue on an approved Core pin when the Core is only behind the public version. The package lookup lists active packages, explains each match and can write a receipt that holds no request text.

Changed owners: Web wizards, chat prompts, export brief and development template. Downstream agent template, workspace rules, isolation guard, workspace check and bootstrap content. Skill inventory, lookup and receipt checker. Documentation workflow, job catalog, system chain map, decision record, knowledge base and regression tests.

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; The catalogue check now runs in CI and counts in the final status job. The receipt format has a validation function covered by tests. The checker command does not read receipts and does not require them on work records. The downstream template stays within its line and byte budget.

Validation: The changed Python tests, public profile checks and catalogue check passed locally. Markdown lint, the web tests and the TypeScript check were not rerun on the final candidate and are left to public CI. One lookup parity test needs a fixture that is not published and did not pass in this tree. No provider execution or deployment is claimed.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"ae4fad6222bb2d43fd425720a3c22c1e8cd25423","sourceCommit":"7416553a157131f44083fa48c91bf1372beaa072","changedPaths":[".github/workflows/documentation-testing.yml","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/AppBuilderWizard.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/MarketingCampaignWizard.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/MultiAgentPanel.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/ProductDesignWizard.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/ai/types.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/cvf-system-prompt.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/honest-outcome-prompts.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/open-questions.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/spec-export-english-working-brief.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/templates/development.ts","docs/CVF_ARCHITECTURE_DECISIONS.md","docs/CVF_CORE_KNOWLEDGE_BASE.md","docs/reference/CVF_WORKSPACE_RULES.md","docs/reference/system_chain/CVF_SYSTEM_CHAIN_MAP.json","governance/compat/check_cvf_skill_usage_receipt_trace.py","governance/compat/generate_skill_control_plane_inventory.py","governance/compat/guard_binding_catalog.py","governance/compat/run_skill_control_plane_inventory.py","governance/compat/test_orchestrator_capability_projection.py","governance/compat/test_skill_control_plane_inventory.py","governance/compat/test_workspace_activation.py","governance/compat/test_workspace_doctor_readiness.py","governance/compat/test_workspace_onboarding_contract.py","governance/toolkit/05_OPERATION/CVF_DOWNSTREAM_AGENTS_TEMPLATE.md","governance/toolkit/05_OPERATION/CVF_WORKSPACE_ISOLATION_GUARD.md","scripts/check_cvf_workspace_agent_enforcement.ps1","scripts/lib/CvfWorkspaceRules.ps1","scripts/lib/downstream_catalog/CvfDownstreamBootstrapContent.ps1"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
