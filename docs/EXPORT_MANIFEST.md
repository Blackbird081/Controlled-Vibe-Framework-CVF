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

Change summary: The Python SDK OpenAI and Claude adapters send requests only to the official provider address over a direct connection, require a key, refuse redirects and custom headers supplied by the environment, and report success only for a complete text answer.

Changed owners: Python SDK adapters, their offline tests, the toolkit guides and one example, the unit test CI job, the technical catalog and one system chain map fingerprint.

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; One new adapter transport module and one new test file. Only the unit test job changed in the workflow, and its fingerprint in the system chain map follows the new file. No runtime gate, profile, registry or version change.

Validation: Offline unit tests on one Windows machine without the anthropic package: 87 passed, 12 skipped for that reason. Suites on the minimum and latest vendor packages and one owner-approved request per provider were run on the private source, not on this projection. The changed workflow has not run before this pull request.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"7d97eafd10cc4877130f8f5134e7c81aefd0623a","sourceCommit":"831af9e0f9c3a9e5bc11dbbbb2950952032f3a76","changedPaths":[".github/workflows/documentation-testing.yml","EXTENSIONS/CVF_v1.3_IMPLEMENTATION_TOOLKIT/README.md","EXTENSIONS/CVF_v1.3_IMPLEMENTATION_TOOLKIT/community-registry/README.md","EXTENSIONS/CVF_v1.3_IMPLEMENTATION_TOOLKIT/examples/adapter_usage/claude_example.py","EXTENSIONS/CVF_v1.3_IMPLEMENTATION_TOOLKIT/examples/complete_lifecycle/README.md","EXTENSIONS/CVF_v1.3_IMPLEMENTATION_TOOLKIT/sdk/adapters/_provider_transport.py","EXTENSIONS/CVF_v1.3_IMPLEMENTATION_TOOLKIT/sdk/adapters/claude_adapter.py","EXTENSIONS/CVF_v1.3_IMPLEMENTATION_TOOLKIT/sdk/adapters/openai_adapter.py","EXTENSIONS/CVF_v1.3_IMPLEMENTATION_TOOLKIT/sdk/tests/unit/test_provider_destinations.py","docs/reference/CVF_TECHNICAL_PRODUCT_CATALOG_2026-05-18.md","docs/reference/system_chain/CVF_SYSTEM_CHAIN_MAP.json"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
