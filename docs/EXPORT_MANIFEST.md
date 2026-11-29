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

Change summary: The Web risk check now rates Vietnamese requests the same way as English ones. Text is normalized to NFC first, so accents typed as separate marks match. Vietnamese requests to delete data (both spellings "xóa" and "xoá", with objects such as data, records or files) and to send email or notifications ("gửi email", "gửi thư điện tử", "gửi thông báo") are critical outside actions, like "delete ... data" and "send ... email". A cue syllable inside a longer word does not match, and on-screen wording such as "hiện thông báo lỗi" does not count as sending. Every execution path (enforcement, the execute route and the governance bar) applies this. On the generic Home path, these outside actions no longer withhold the whole first local preview in either language: the preview covers only the local part and always marks the outside action as left out. Other critical terms such as production, deploy or security still raise the Home level.

Changed owners: `EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/risk-check.ts`, `EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/risk-check.test.ts`, `EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/home/home-spec-export.ts`, `EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/home/HomeSpecComposer.wave2.test.tsx`.

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; four existing files changed; no new file, folder, extension, dependency, package, route or network call.

Validation: All four files are byte-identical to the stated private source commit, and every module they import is identical between the public base and the private parent. In the private tree the full Web suite passes in Docker without network (7,687 tests on the Node and Python test image), and lint and type checks pass. Two independent review passes found a design conflict with the Home first-preview rule, an over-broad notification cue, a case that lowered the level without the left-out note, and a scope issue for matched templates; all were fixed, and the operator chose the Home behaviour. Known limits: unaccented Vietnamese, a verb and its object on separate lines (also true for English), and other wordings such as "huỷ dữ liệu" are not detected; this is not a complete net. CI is the public gate.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"3352c20b8e85bf8edcfacf9970d5517b68923611","sourceCommit":"9b303e8013d016728d2e89437f4ba16b3494fe36","changedPaths":["EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/home/HomeSpecComposer.wave2.test.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/home/home-spec-export.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/risk-check.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/risk-check.ts"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
