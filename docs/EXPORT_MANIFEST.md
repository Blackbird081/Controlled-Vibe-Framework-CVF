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

Change summary: The cvf-web lockfile clears the npm audit advisories that turned the Web CI dependency audit red: dompurify 3.4.17 to 3.5.1 (high, used by jspdf for PDF export), cross-spawn 7.0.6 to 7.1.2 (critical, Windows command injection, test tooling only) and typescript-eslint 8.72.0 to 8.74.0 with minimatch 11.0.10 (moderate, lint tooling). npm audit now reports 0 vulnerabilities.

Changed owners: `EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/package-lock.json`.

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; one existing lockfile changed by `npm audit fix --package-lock-only`; no package.json change, no `--force`, no new direct dependency, route or network call.

Validation: The lockfile equals the stated private source commit's lockfile without one line: the private tree has an extra direct dependency (fflate) that this repository does not carry yet; the version changes are identical in both trees. In the private tree, type check passes, source lint is clean and the three ResultViewer PDF export test files pass (73 tests). CI is the public gate.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"4791ffa1815383c2c0e474846011c5898253f3ee","sourceCommit":"00563107c2c4f6a991585ebe448d43d1fe829d06","changedPaths":["EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/package-lock.json"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
