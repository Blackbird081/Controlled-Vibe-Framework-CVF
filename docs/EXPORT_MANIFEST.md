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

Change summary: Two product faults behind tests that failed now and then are repaired. The shared record store no longer reports COMMIT_UNKNOWN for a saved record when another process writes the same record right after it: a higher revision, or in the keyed store a record that another process has since deleted, now counts as proof that the write was saved, and other mismatches are still reported. A request that finds a stored memory is no longer refused with HTTP 400 because the memory id or scope looks like an identity number, a card number or an email: the prompt now numbers the memories, and the receipt keeps the ids and the scope. A third test, for the Home page, now waits until the button can be pressed.

Changed owners: Shared SQLite record store of the execution plane, durable memory route of the Web interface, and tests of both and of the Home page.

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; One test file is added next to the memory route. No rule, template, package list, gate or stored data format changes. The model no longer sees memory ids or the memory scope.

Validation: The offline workflow and commit-range checks and the related tests are run on this branch; results are in the pull request. In a local stress run on Linux the earlier store gave 58 false reports in about 27,000 writes by competing processes, and the repaired store gave none in 66,208. The sensitive-data check still applies to the memory summary itself, so a summary that holds such a number is still refused. Memory that a caller sends inside the request itself is unchanged and still carries its ids. Full Web build and tests and Markdown lint are left to public CI.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"3a1f77116cb271e9440368f2cbd0b903907769b0","sourceCommit":"4cee553b832b1e9047cddcb8b9f7bceb77639567","changedPaths":["EXTENSIONS/CVF_EXECUTION_PLANE_FOUNDATION/src/mao/atomic.sqlite.record.store.ts","EXTENSIONS/CVF_EXECUTION_PLANE_FOUNDATION/tests/mao.atomic.sqlite.record.store.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/api/execute/route.durable-memory.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/home/HomeSpecComposer.f1.test.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/durable-memory-route.id.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/durable-memory-route.ts"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
