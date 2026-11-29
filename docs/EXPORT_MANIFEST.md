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

Change summary: Two maintenance controls for the CVF repository. A blocker stops changes to the frozen layers `v1.0/`, `v1.1/` and `ECOSYSTEM/doctrine/`: `governance/compat/check_frozen_folder_edits.py` checks the commits being pushed from the public pre-push hook and the commit range of every pull request and push in the static CI workflow, falling back to all commits since the checker was introduced when a range cannot be resolved (force-push, first push). The only escape is a newly added review or baseline document that names the exact frozen paths, the operator authorization and a rollback boundary; git errors fail closed. An advisory architecture boundary watch, `scripts/cvf_architecture_boundary_watch.py` with rules and baseline in `scripts/cvf_architecture_boundaries.json`, reports only new breaks of four boundary rules (one-way SOT3 chain, no imports of frozen or reference folders, product code does not import governance checkers, the guard contract stands alone), new dependency cycles and new cross-extension relative imports; it never blocks. The core guard self-protection checker now treats `.githooks/` as protected.

Changed owners: new `governance/compat/check_frozen_folder_edits.py` and its test; new `scripts/cvf_architecture_boundary_watch.py`, `scripts/cvf_architecture_boundaries.json` and its test; `governance/compat/check_core_guard_self_protection.py`, its test and `governance/toolkit/05_OPERATION/CVF_CORE_GUARD_SELF_PROTECTION_GUARD.md`; `.githooks/pre-push`; `.github/workflows/cvf-static-ci.yml`.

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; new files only inside the existing `governance/compat/` and `scripts/` folders; no new folder, extension, dependency, package, route or network call.

Validation: The eight checker, test, policy and boundary files are byte-identical to the stated private source commit. `.githooks/pre-push` is byte-identical to its private source `scripts/cvf-public-pre-push-hook.sh` at that commit, and `.github/workflows/cvf-static-ci.yml` is the public workflow with the same 13-line step the private workflow has. In this public tree the three test files pass 126 tests with 3 skipped (hooks that the public tree does not ship), the boundary watch reports 0 new violations and the frozen folder range check passes. One independent reviewer checked the work in several passes; all raised findings were fixed. CI is the public gate.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"0bc00fddb38b77644a441000df1e6f2aa474c893","sourceCommit":"daefc9a0b58124304139f4f29ba2285071db20c5","changedPaths":[".githooks/pre-push",".github/workflows/cvf-static-ci.yml","governance/compat/check_core_guard_self_protection.py","governance/compat/check_frozen_folder_edits.py","governance/compat/test_check_core_guard_self_protection.py","governance/compat/test_check_frozen_folder_edits.py","governance/toolkit/05_OPERATION/CVF_CORE_GUARD_SELF_PROTECTION_GUARD.md","scripts/cvf_architecture_boundaries.json","scripts/cvf_architecture_boundary_watch.py","scripts/test_cvf_architecture_boundary_watch.py"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
