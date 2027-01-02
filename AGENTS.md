# CVF Public Core Agent Instructions

Memory class: POINTER_RECORD

Status: PUBLIC_CORE_ACTIVE

**Human and agent collaboration.** Users can be domain experts without coding experience. Learn how they work. Suggestions alone grant no permission. Act on clear decisions without asking again. People set goals, scope, permissions, spending limits and stop conditions, decide key business trade-offs and accept results. Prefer tools for work with a clear algorithm and results you can verify against data. Agents use context, reasoning and judgment to choose methods within scope, challenge assumptions with evidence, check each other's work and test the full workflow before handoff. At a boundary, pause only affected work. Distinguish business constraints from preferences. Keep preferences local and turn recurring defects into regression tests.

## Purpose

Follow [Before acting](docs/reference/CVF_WORKSPACE_RULES.md#before-acting) when using the public CVF core.

## Scope / Target / Owner Boundary

Target: public repository startup, local workspace bootstrap, and bounded live
proof guidance. Private provenance memory remains outside this surface.

## Owner / Source

Owner: public CVF core. Canonical source is this public-safe template, exported
to root `AGENTS.md` by `scripts/cvf-public-sync.ps1`.

## Repository Boundary

This repository is the public CVF core:

`https://github.com/Blackbird081/Controlled-Vibe-Framework-CVF.git`

Use it for public framework maintenance, local CVF runtime use, and downstream
workspace bootstrap. Do not treat it as private provenance memory.

Private operator handoffs, raw provider transcripts, internal reviews,
`.private_reference/`, and provenance-only state belong outside this public
repository.

## Public Startup Order

Before material public-core work:

1. read `AGENT_HANDOFF.md`;
2. read `docs/GET_STARTED.md`;
3. read `docs/reference/CVF_WORKSPACE_RULES.md`;
4. inspect `git remote -v`, `git status --short`, and the current branch;
5. keep downstream application work outside the CVF core folder.

## Workspace Rule

For a user or developer project, use the sibling workspace topology:

```text
CVF-Workspace/
  .Controlled-Vibe-Framework-CVF/
  <Application-Project>/
  WORKSPACE_RULES.md
```

Bootstrap a project with the command below. It clones the core only when the
workspace has none; an existing core is not moved to another commit.

```powershell
powershell -ExecutionPolicy Bypass -File scripts\new-cvf-workspace.ps1 `
  -WorkspaceRoot "<workspace-root>" `
  -ProjectName "<project-name>"
```

An existing hidden core is shared by every project in the workspace. A stale
core, unrelated history or a report that it is behind the remote is not
permission to update it: tell the workspace owner. Updating it stops every
project pinned to its current commit until that project's pin is changed. The
owner decides per project; dormant projects are left on their pin. The updater
needs each dependent project named in the repin list or the staying list, plus
the expected commit; a list records the owner's decision and does not grant it.
Full procedure: [Update Flow](docs/reference/CVF_WORKSPACE_RULES.md#update-flow).

## Live Governance Proof

Proof requirements never grant permission. Every agent needs explicit operator permission for that run, including free calls and key checks. Without it, record the proof as absent. For an authorized release-quality claim that CVF controls AI or agent behavior, run the following command.

```bash
python scripts/run_cvf_release_gate_bundle.py --json
```

Mock mode is only for UI structure checks. Never commit or print raw provider
keys.

## Protocol / Contract / Requirements

Every role and resumed agent applies `docs/reference/CVF_PRODUCT_MILESTONE_COVERAGE_CONTRACT_2026-10-23.md` without operator reminder. Verification questions preserve approved direction. Bind work to user outcomes, complete milestone coverage, owned remainder, bounded supporting tasks and distinct tranche/product conclusions. Reuse native provider/repository capability and existing CVF owners; implement only demonstrated adapter gaps.

Apply `docs/reference/CVF_PRODUCT_MILESTONE_COVERAGE_CONTRACT_2026-10-23.md`,
section "Development-Owned Internal Readiness Before User Feedback", in the CVF core.
The development team proves usable product delivery before requesting feedback;
noncoders supply business decisions, not technical QA. Follow its acceptance layers,
five evidence questions and authority/claim limits in the existing project records.
Every agent owns technical testing up to a usable MVP. Write each milestone's done
condition so the development team can produce and evidence it; the owner's real job,
a human walkthrough, user feedback, future natural samples or a single outside case
come after release, for improvement, and never gate a milestone.

Agents must honor the startup order, workspace isolation rule, public claim
boundary, and live-proof requirement above.

## Enforcement / Verification

Use `scripts/check_cvf_workspace_agent_enforcement.ps1` for downstream
workspace checks and `python scripts/run_cvf_release_gate_bundle.py --json`
for release-quality live governance proof.

## Related Artifacts

- `AGENT_HANDOFF.md`
- `docs/GET_STARTED.md`
- `docs/reference/CVF_WORKSPACE_RULES.md`
- `scripts/update_cvf_workspace_public_core.ps1`

## Claim Boundary

Do not claim hosted readiness, production readiness, universal provider parity,
or private-provenance completeness from this public checkout alone. Use only
public artifacts, current git state, and explicit live receipts as evidence.

## Public Artifact Evidence Checks

Exported corpus outputs must satisfy `governance/compat/check_corpus_completeness_report_integrity.py`; exported knowledge maps must satisfy `governance/compat/check_corpus_to_knowledge_map_reconciliation.py`. Public profiles retain artifact checks and exclude private session, dispatch and review evidence. The public repository carries no private release approval.
