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

Change summary: The decision record for the frozen layer blocker and the protected local git hooks published in the previous change. ADR-055 in `docs/CVF_ARCHITECTURE_DECISIONS.md` records that changes under `v1.0/`, `v1.1/` and `ECOSYSTEM/doctrine/` are blocked by machine check on commit, merge, push and in CI, and that files under `.githooks/` are protected guard surfaces. Section XX of `docs/CVF_CORE_KNOWLEDGE_BASE.md` names the owners. The core guard self-protection policy gains the one sentence that says `.githooks/` is protected; the previous change left it out because a guard policy edit needs this decision record.

Changed owners: `docs/CVF_ARCHITECTURE_DECISIONS.md`, `docs/CVF_CORE_KNOWLEDGE_BASE.md`, `governance/toolkit/05_OPERATION/CVF_CORE_GUARD_SELF_PROTECTION_GUARD.md`, and the knowledge base fingerprint in `docs/reference/system_chain/CVF_SYSTEM_CHAIN_MAP.json`.

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; text additions to existing documents only; no new file, folder, extension, dependency, package, route or network call.

Validation: The guard policy file is byte-identical to the stated private source commit. The ADR and knowledge base texts are the same blocks the private source appends; the public copies of both documents differ from the private ones elsewhere and keep their public content. ADR-054 covers private work, so the public file goes from ADR-053 to ADR-055. Only the knowledge base fingerprint in the system chain map changes; verdicts, postures and the verification date are unchanged, and the map freshness check passes with the public profile. CI is the public gate.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"009c1b4cdeb9d9e9a6a9db5a3c57ac06600eeefc","sourceCommit":"8e70104e0d9d2836eb2c778bc457fa725f6a67be","changedPaths":["docs/CVF_ARCHITECTURE_DECISIONS.md","docs/CVF_CORE_KNOWLEDGE_BASE.md","docs/reference/system_chain/CVF_SYSTEM_CHAIN_MAP.json","governance/toolkit/05_OPERATION/CVF_CORE_GUARD_SELF_PROTECTION_GUARD.md"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
