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

Change summary: CI reports the test counts from each run. Web CI checks coverage in a single required run and watches additional inputs. Generated commit instructions separate review from staging and check the selected files before committing.

Changed owners: CVF CI and Web CI workflows, workspace wrapper installer, ProcessingScreen tests, pending execution SQLite store tests, the public static CI gate and its regression tests.

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED. The test summaries preserve failure exit codes. Web tests check late completions, retries and cleanup failures. The installer retains the existing project layout. The public gate checks that the coverage command runs the same test suite with the same exclusions.

Validation: Local tests covered generated PowerShell commands, Web test cases and CI failure paths. The static gate tests also reject missing coverage, failure fallbacks and changed test selection. Hosted checks for this revision are pending.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"e133050aa41d4bbe343b4d60cda35f01d3c8abdc","sourceCommit":"b56f157c612727b8df35be4a045d46e5e951ea72","changedPaths":[".github/workflows/cvf-ci.yml",".github/workflows/cvf-web-ci.yml","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/ProcessingScreen.test.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/pending-agent-execution-sqlite-store.test.ts","scripts/install_cvf_workspace_root_wrappers.ps1","scripts/run_cvf_static_ci_gate.py","scripts/test_run_cvf_static_ci_gate.py"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
