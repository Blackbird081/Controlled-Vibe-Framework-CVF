# CVF Public-Core Agent Continuation

Memory class: POINTER_RECORD

Status: PUBLIC_CORE_ACTIVE

## Purpose

Provide a compact public-only continuation pointer for users, developers, and
agents working from the public CVF repository.

## Scope / Target / Owner Boundary

Target: public-core continuation and workspace-kit availability only. Private
session state and provenance continuity remain outside this file.

## Owner / Source

Owner: public CVF core. This template is mapped to root `AGENT_HANDOFF.md` by
`scripts/cvf-public-sync.ps1`.

## Repository Boundary

Remote tracking branch: `origin/main`

Public repository:

`https://github.com/Blackbird081/Controlled-Vibe-Framework-CVF.git`

Derive the exact public tip from git when needed. Do not use this file as
private provenance memory.

## Current Public-Core Move

The public core supports local-first runtime use and sibling downstream
workspace bootstrap. The workspace kit includes bootstrap, doctor, knowledge
ingest, evidence bridge, hooks, and hidden-core reconciliation scripts.

## Workspace Continuation

First installation: when the workspace has no hidden core,
`scripts/new-cvf-workspace.ps1` clones it. Nothing depends on it yet.

Routine update: an existing hidden core is shared by every project in the
workspace. A stale core, unrelated history or a report that it is behind the
remote is not permission to update it: tell the workspace owner. Updating it
stops every project pinned to its current commit until that project's pin is
changed. The owner decides per project; dormant projects are left on their pin.
The updater needs each dependent project named in the repin list or the staying
list, plus the expected commit; a list records the owner's decision and does not
grant it. Full procedure: `docs/reference/CVF_WORKSPACE_RULES.md`, section
"Update Flow".

## Protocol / Contract / Requirements

Derive the current public tip from git, keep downstream projects as siblings,
and replace a stale hidden core only on the owner's decision, through the
updater's backup plus fresh clone.

## Enforcement / Verification

Use `scripts/check_cvf_workspace_agent_enforcement.ps1` after bootstrap or
reconciliation.

## Related Artifacts

- `AGENTS.md`
- `docs/reference/CVF_WORKSPACE_RULES.md`
- `scripts/new-cvf-workspace.ps1`
- `scripts/update_cvf_workspace_public_core.ps1`

## Claim Boundary

This pointer does not expose private session state and does not claim hosted
readiness, production readiness, or hidden cross-agent memory transfer.
