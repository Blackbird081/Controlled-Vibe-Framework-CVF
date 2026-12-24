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

Change summary: New project instructions explain how to find and read a skill in a verified Core. The frontend package adds four Web checks and a local focus restoration example. Web search and suggestions use the same description. The Web lockfile updates the HTML parser to parse5 8.1.1.

Changed owners: Frontend guidance, example and MIT licence, registry description, generated ASSF index, downstream template, Web skill index, suggestion roster and dependency lockfile.

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; The skill ID, triggers and source integrity checks are unchanged. Regenerating the Web catalog drops a reference to an absent source note. The parser update is confined to the dependency lockfile.

Validation: The ASSF index and instruction carrier checks passed. Offline bootstrap produced the updated instructions. The inventory check still reports the same missing audit package as the base. All 35 targeted Web tests passed offline on Node 22. The Web dependency audit returned zero findings. No claim of live governance or autonomous skill use.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"ab5e933695cce625e472343810c4b0e62c140a61","sourceCommit":"129aaf579968add3f7c5be92ba6f556e53e97de5","changedPaths":["EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/package-lock.json","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/public/data/skills-index.json","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/server/jev-web-assf-roster.json","docs/reference/agent_system_skills/generated/skill-index.json","docs/reference/agent_system_skills/packages/cvf-engineering-frontend-ui/SKILL.md","docs/reference/agent_system_skills/packages/cvf-engineering-frontend-ui/examples/empty-state/LICENSE.upstream","docs/reference/agent_system_skills/packages/cvf-engineering-frontend-ui/examples/empty-state/index.html","docs/reference/agent_system_skills/registry/entries/cvf-engineering-frontend-ui.json","governance/toolkit/05_OPERATION/CVF_DOWNSTREAM_AGENTS_TEMPLATE.md"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
