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

Change summary: The first small program an owner asks for may now run on the project's existing local data, under the same kind of limits as Owner-Requested Repair. Before this, a first program was limited to sample or typed data, so an agent could withhold the program or its result until project activation was reviewed. The program runs on this machine only, sends nothing, leaves the data files unchanged and keeps data and results out of git. The question about a missing money rule still comes first. Rules for governed tranches do not change. Specifications exported from CVF Web Home keep their own limit of sample or typed data. A program that takes typed amounts must no longer read one amount silently as another: it accepts clear forms such as 285.500, 285,500 and 285500, and refuses or asks about the rest.

Changed owners: Project development standard and downstream agent template.

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; The local-data conditions and the typed-amount rule stay in the Small Low-Risk First Preview section of the standard and the template stays a summary that agrees with it. A project whose pinned Core lacks that section uses the full chain. The template stays within its byte budget.

Validation: The offline workflow and commit-range checks and the workspace onboarding, doctor, activation and instruction carrier tests are run on this branch; results are in the pull request. Markdown lint is left to public CI. Ten agent runs with invented data and one model installed this rule: none withheld the program or its result, against five of ten before under a looser count, and all amounts were right. The two cases were known to the author of the rule. Two runs copied amounts of a row from the owner's invented list into a project record, which the rule tells agents not to do. Sixteen agent runs on one new sealed case tried the typed-amount rule with two models: a slip in typing gave a wrong amount in 1 of 88 entries with the rule and 48 of 88 without it; one of eight pages with the rule still took a short amount without asking. A rehearsal with invented data on this branch before the typed-amount rule passed three of six cases and is recorded as not passed; most failed points were about the hand-over message. This does not show that agents follow every step reliably. No provider governance proof or deployment is claimed.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"7e315173ea408a905c4b8398cb4cfaec191f3cfa","sourceCommit":"c2b1dc5e49216a79d15541902e8b0453abbf9116","changedPaths":["docs/reference/downstream_gate_profile/CVF_PROJECT_DEVELOPMENT_APPLICATION_STANDARD.md","governance/toolkit/05_OPERATION/CVF_DOWNSTREAM_AGENTS_TEMPLATE.md"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
