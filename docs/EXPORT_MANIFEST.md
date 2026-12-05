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

Change summary: CVF Web fixes after v5.0.0. Sending a confirmed Working Brief from Home to the agent no longer asks for an R3 risk confirmation because the brief's own guidance mentions deployment: the first hand-off message is judged on what the user typed (fields, context, review answers, open items and their recorded field values) at INTAKE/R1. Risky user text still raises the level, a declared higher level is kept, an unreadable saved level fails closed to R3, attachments are scanned in full and later messages are checked in full as before. The multi-agent panel refuses Alibaba before any workflow, confirm dialog or provider call (and in Self-UAT), because its browser-direct call bypasses the free-quota guard. CHANGELOG [Unreleased] records both.

Changed owners: `CHANGELOG.md`, `EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/` (dashboard layout and Home page, AgentChat, AgentChatWithHistory, DynamicForm, SpecExport, MultiAgentPanel, agent-chat types, useAgentChat, the Working Brief risk-text collector, and tests).

Structural review: PUBLIC_PROJECTION_STRUCTURE_REVIEWED; 12 existing files changed and 2 test files added under existing folders; no new dependency, route, environment variable or network call. Enforcement and risk-check rules are unchanged; the hand-off basis can only add to a declared level.

Validation: Every copied file is byte-identical to the stated private source commit. In the private tree 15 named vitest files (219 tests) pass, `npm run check` (tsc --noEmit) in cvf-web is clean and eslint with --max-warnings=0 reports nothing on the changed files. An independent review approved the change after two fix rounds. No provider call was made. CI is the public gate.

```public-change-evidence-json
{"schemaVersion":"cvf.publicChangeEvidence.v1","publicBase":"0c122aa738a50f6c6922298494a9eac80bc20d59","sourceCommit":"e41f28033b9e7a0d3b18ad90fcd8d84a5a63856b","changedPaths":["CHANGELOG.md","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/(dashboard)/home/page.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/(dashboard)/layout-agent-handoff.test.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/app/(dashboard)/layout.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/AgentChat.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/AgentChatWithHistory.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/DynamicForm.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/MultiAgentPanel.alibaba-guard.test.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/MultiAgentPanel.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/SpecExport.test.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/SpecExport.tsx","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/agent-chat.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/hooks/useAgentChat.handoff-risk.test.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/hooks/useAgentChat.ts","EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/lib/spec-export-english-working-brief.ts"],"claimBoundary":"PUBLIC_CHANGE_TRACEABILITY_NOT_PRIVATE_CLOSURE"}
```

## Historical Export Binding

- Public source checkout: `30c5e53f33cc9a0be72dc4faa83d61b930b4a8c3`.
- Original export date: `2026-05-09`.
- Provenance tag: `provenance-pre-renewal-2026-05-09`.
- Provenance commit: `16cff60c596af619da040ba8887ce81396dad04e`.
- Original manifest bundle SHA256: `8c7c9924efc94ce9715c1ac5de5554cd338dc56e0f5073fdb339d9ed0165c4dc`.
- Frozen inventory is preserved byte-for-byte at `docs/evidence/archive/EXPORT_MANIFEST_2026-05-09.md`.
- Archived inventory SHA256: `2ED5727817E3C0BBFBDE0F906437F04E06922359967CA0F3ED121A5E7B4E6D0A`.
