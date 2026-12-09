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

Change summary: Two scheduled public workflows had been red for three weeks. The weekly live governance smoke now runs on `ubuntu-24.04`, because `ubuntu-latest` moved to 26.04 where the Playwright release in use cannot install Chromium. The as-built system catalog drift gate no longer fails on `governance/compat/agent_autorun_command_catalog.py`, which the public projection withdraws on purpose (`scripts/public_autorun_contract.py` WITHDRAWN_PATHS); any other missing wiring target still fails, with a new test. The gap index README now lists all 13 generated gaps (the parked known-value redaction gap was missing). CHANGELOG [Unreleased] records it.

Changed owners: `.github/workflows/cvf-scheduled-live-governance-smoke.yml` (runner pin), `governance/compat/check_as_built_system_catalog_drift.py` and its test, `docs/reference/system_chain/gaps/README.md` (one row and two counts), `CHANGELOG.md`.

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; no file added, moved or removed; no new dependency or workflow; one checker narrows a false failure and gains one test.

Validation: The workflow change is byte-identical in intent to the stated private source commit; the public checker is the public projection of the same fix. Locally `check_as_built_system_catalog_drift.py --enforce` is COMPLIANT in both the private tree and this clone and its 13 tests pass. The live smoke can only be confirmed by its next scheduled or dispatched run. No provider call was made. CI is the public gate.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"70cdf75d2beadf3c6c8ae90b6bd6283f24691555","sourceCommit":"1d000307fddbc9ad60a457fb8a2d52bae2a9d350","changedPaths":[".github/workflows/cvf-scheduled-live-governance-smoke.yml","CHANGELOG.md","docs/reference/system_chain/gaps/README.md","governance/compat/check_as_built_system_catalog_drift.py","governance/compat/test_check_as_built_system_catalog_drift.py"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
