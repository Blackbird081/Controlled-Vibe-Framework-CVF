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

Change summary: A fix to the external provider skill usage trace checker, which requires a structured trace table when a changed governed Markdown document claims that an agent used a provider-owned skill, plugin or connector. The local hooks call it with base and head at the current commit, and it only read the commit diff, so it checked no files at commit time; it now also reads staged, unstaged and untracked files when the range ends at `HEAD` (NUL-separated git output with quotepath off, so spaced and non-ASCII names work). Claim detection now reads whole paragraphs clause by clause, applies rule words such as must, if, not or checker only when they come before the claim verb, covers skill, plugin and connector wording (including plurals and namespaced ids) in English and Vietnamese, and needs a name before the surface noun so plain phrases such as "a different skill" are not flagged.

Changed owners: `governance/compat/check_external_provider_skill_usage_trace.py` and its test `governance/compat/test_check_external_provider_skill_usage_trace.py`.

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; two existing files changed; no new file, folder, extension, dependency, package, route or network call.

Validation: Both files are byte-identical to the stated private source commit. In this public tree the test file passes 12 tests, and a scan of all 2,210 tracked Markdown files finds no claim without a trace table, so no existing document is affected. In the private tree a scan of 6,245 governed documents also finds none, and a probe document with an untraced plugin claim is blocked by the hook command where the old checker checked 0 files. One independent review pass found a non-ASCII path defect and several detection gaps; all were fixed. Known limits: passive voice, lower-case phrases without a name, and claims after a rule word in the same clause are not detected; the trace table remains the declaration. The private standard text that describes these rules is not exported. CI is the public gate.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"78ffb85b3bff6db698649e1499989f31dd97bae3","sourceCommit":"25da70557bdb557814fc719abedc83fe9a15c571","changedPaths":["governance/compat/check_external_provider_skill_usage_trace.py","governance/compat/test_check_external_provider_skill_usage_trace.py"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
