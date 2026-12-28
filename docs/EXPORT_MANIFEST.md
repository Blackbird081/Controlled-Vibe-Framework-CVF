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

Change summary: The public catalog offers 25 packages with readable instructions. It omits the audit entry whose instructions are unavailable. Excel export requests now select the frontend package, which includes a workbook checker. Five existing product files have explicit Windows scan exceptions. ADR-016 through ADR-019 retain their headings and link to a sealed archive.

Changed owners: Skill registry, selection profiles, frontend instructions and workbook checker, truth index, Web projections, catalog replay, public surface manifest, decision ledger, documentation indexes, archive guards and regression tests.

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED. The catalog replay checks selection, metadata and loader receipts. The Web view distinguishes historical evidence gaps. The Windows exceptions apply to exact paths. The sealed archive preserves its source bytes.

Validation: All 25 offline search and read cases matched. The Web library test now checks each listed agent skill for one nonempty hint in both English and Vietnamese. TypeScript and 50 focused Web tests passed locally. Inventory, Web projection, workbook and public surface checks passed locally. Historical verification still lacks 98 references to eight documents. No provider execution or deployment is claimed.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"78834925e0cd53769cc4d78c79182729fa7516f9","sourceCommit":"5561feb9bf2d18018b3f19c44e14ea00b214a639","changedPaths":[".gitattributes","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/public/data/assf-skill-control-plane.json","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/public/data/skills-index.json","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/scripts/build-skill-index.js","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/SkillDetailView.test.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/SkillLibrary.test.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/SkillReading.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/generated/governance-model.generated.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/server/jev-capability-suggestion.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/server/jev-web-assf-roster.json","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/skill-presentation.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/types/skill.ts","docs/CVF_ARCHITECTURE_DECISIONS.md","docs/CVF_ARCHITECTURE_DECISIONS_ARCHIVE_ADR016-019.md","docs/INDEX.md","docs/reference/agent_system_skills/CVF_PUBLIC_CATALOG_EVIDENCE.md","docs/reference/agent_system_skills/CVF_WEB_SKILL_CONTROL_PLANE_PROJECTION_STANDARD.md","docs/reference/agent_system_skills/README.md","docs/reference/agent_system_skills/control_plane/generated/skill-inventory.json","docs/reference/agent_system_skills/control_plane/source/skill-selection-profiles.json","docs/reference/agent_system_skills/generated/skill-index.json","docs/reference/agent_system_skills/packages/cvf-engineering-frontend-ui/SKILL.md","docs/reference/agent_system_skills/packages/cvf-engineering-frontend-ui/scripts/check_xlsx_cells.py","docs/reference/agent_system_skills/packages/cvf-engineering-test-evidence-audit/README.md","docs/reference/agent_system_skills/packages/cvf-engineering-test-evidence-audit/skill.source.json","docs/reference/agent_system_skills/public-catalog-evidence.json","docs/reference/agent_system_skills/registry/entries/cvf-engineering-frontend-ui.json","docs/reference/agent_system_skills/registry/entries/cvf-engineering-test-evidence-audit.json","docs/reference/agent_system_skills/truth/generated/skill-truth-index.json","docs/reference/agent_system_skills/truth/packets/cvf-engineering-test-evidence-audit.json","governance/compat/check_cvf_web_skill_control_plane_projection.py","governance/compat/check_docs_governance_compat.py","governance/compat/check_skill_truth_packets.py","governance/compat/generate_skill_control_plane_inventory.py","governance/compat/guard_binding_catalog.py","governance/compat/public_skill_queries.json","governance/compat/replay_public_skill_catalog.py","governance/compat/test_cvf_web_skill_control_plane_projection.py","governance/compat/test_replay_public_skill_catalog.py","governance/compat/test_skill_control_plane_inventory.py","governance/public-surface-manifest.json","governance/toolkit/05_OPERATION/CVF_PUBLIC_DOCS_INDEX.md","scripts/test_check_public_surface.py","scripts/test_check_xlsx_cells.py"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
