# CVF Project Reference

docType: reference

Memory class: SUMMARY_RECORD

Status: ACTIVE

## Purpose

This page holds the detail that used to live in the root README: providers,
workspace layout, the lifecycle, the modules, the governance rules for
maintainers and the project history. Newcomers should start with
[START_HERE.md](../../START_HERE.md). The [README](../../README.md) is the short
front page.

## Scope

It applies to readers who maintain, extend or audit CVF. It summarizes and
links to the owning documents; where they differ, the linked document wins.

## Providers

This is the reference for the provider story.

- **What the Web governed path runs.** The governed route (`/api/execute`) runs
  OpenAI and Alibaba (DashScope) models, and Claude only through the Claude
  subscription CLI lane. That lane calls Claude's own command-line tool, signed
  in with a Claude subscription instead of an API key. It needs a qualified
  Windows setup. Source: `cvf-web/src/lib/governed-route-providers.ts`.
- **Defaults.** New Web settings default to OpenAI `gpt-6-luna`. The allowed
  OpenAI models are `gpt-6-luna`, `gpt-6.1-terra`, `gpt-4o-mini` and `gpt-4o`.
- **What the certification table assesses.** The
  [provider matrix](../../docs/reference/CVF_PROVIDER_LANE_READINESS_MATRIX.md) lists
  three pairs: DeepSeek `deepseek-chat` is `CERTIFIED`, Alibaba `qwen-flash` is
  `EXPERIMENTAL`, and OpenAI `gpt-4o-mini` is `EXPERIMENTAL`. The Web default
  `gpt-6-luna` is not in the matrix, so it has no certification status. DeepSeek
  is certified in the matrix but is not on the Web governed route's supported
  list.
- **What the status words mean.** A lane is one provider and model pair. A
  canary is a fixed set of six live scenarios run against one lane. `CERTIFIED`
  means the latest three canary runs all passed six of six. `EXPERIMENTAL`
  means the integration exists without full canary evidence.
- **No parity claim.** CVF does not claim lanes are equal. Speed, strength,
  reliability and price belong to the provider. You use your own key and pay
  your own provider. A key is not needed to read the docs, open the Web UI or
  create a workspace.

## Workspace

The CVF root folder is for maintaining CVF. Do not clone or build application
projects inside it. Keep a CVF copy in a hidden sibling folder and put each
project beside it:

```text
CVF-Workspace/
  .Controlled-Vibe-Framework-CVF/
  WORKSPACE_RULES.md
  your-app/
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../docs/assets/readme/workspace-layout-dark.svg">
  <img alt="Diagram: a workspace folder holds a hidden pinned copy of CVF and your own project side by side; the doctor script checks the project against the pinned copy; your own clone is only for maintaining CVF." src="../../docs/assets/readme/workspace-layout-light.svg">
</picture>

One command creates this layout. Run it from a clone of this repository. The
paths are examples:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\new-cvf-workspace.ps1 `
  -WorkspaceRoot "C:\CVF-Workspace" -ProjectName "My-Project"
```

It clones the public repository into `.Controlled-Vibe-Framework-CVF` if that
folder is missing, and writes the project's `AGENTS.md`, `.cvf/` policy files, a
gate runner, a generated pull-request workflow and a bootstrap log. It stops
with `BLOCKED_WORKSPACE_SOURCE_SKEW` if the gate files in your clone and in the
workspace copy differ. The doctor script it prints (`check_cvf_workspace_agent_enforcement.ps1`,
with `-ProjectPath`) checks those files, the public remote and freshness
against `origin/main`. It does not prove hosted CI, real adoption or runtime AI
enforcement. [START_HERE.md](../../START_HERE.md) section 6 lists what is and is not
enforced for an outside coding agent.

The workspace copy is shared by every project in the workspace. Updating it stops, at their activation gate (`ACT_CORE_INTEGRITY`), the projects pinned to the previous commit. Never update for one project's benefit, on a restart or because a check reports the copy is behind; tell the owner which projects pin the current commit and wait for the owner's yes. The project lists record that decision; they do not grant it.

After the owner's yes, to replace an older workspace copy without merging histories, list folder names in UTF-8 JSON files, such as `["project-a", "project-b"]`: the projects to repin, and the projects that stay on the old pin and stop until repinned. Leave out a list that would be empty.

```powershell
cd "C:\CVF-Workspace"
powershell -ExecutionPolicy Bypass -File .\.Controlled-Vibe-Framework-CVF\scripts\update_cvf_workspace_public_core.ps1 `
  -WorkspaceRoot "C:\CVF-Workspace" `
  -ExpectedCoreCommit "<approved-commit>" `
  -UpdateProjectManifests -ProjectListPath ".\projects-to-repin.json" `
  -StayingProjectListPath ".\projects-staying.json"
```

See [Workspace Rules](../../docs/reference/CVF_WORKSPACE_RULES.md), the
[Workspace Isolation Guard](../../governance/toolkit/05_OPERATION/CVF_WORKSPACE_ISOLATION_GUARD.md)
and the [New Machine Setup Checklist](../../docs/reference/CVF_NEW_MACHINE_SETUP_CHECKLIST.md).
On a fresh clone you can install one extension only (`npm ci` where a
`package-lock.json` exists, otherwise `npm install`), or prepare the four
foundation packages (named below) with `scripts/bootstrap_foundations.ps1` or
`scripts/bootstrap_foundations.sh`.

## How CVF works

The reference lifecycle has seven steps. Each answers one control question.

`INTAKE -> DESIGN -> SPEC -> WORK ORDER -> BUILD -> REVIEW -> FREEZE`

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../docs/assets/readme/lifecycle-dark.svg">
  <img alt="Diagram: the seven CVF lifecycle steps in order, INTAKE, DESIGN, SPEC, WORK ORDER, BUILD, REVIEW and FREEZE, each with the question it answers." src="../../docs/assets/readme/lifecycle-light.svg">
</picture>

| Step | Question it answers |
| --- | --- |
| `INTAKE` | What outcome is wanted, by whom, and under which risk, cost, data and authority limits? |
| `DESIGN` | What solution shape may satisfy that intent, without yet allowing any work? |
| `SPEC` | What exact contract must hold, and what must be refused when an input is missing? |
| `WORK ORDER` | Who may do which bounded task, with which tools, paths, budget and stop rules? |
| `BUILD` | Was only the approved task carried out? |
| `REVIEW` | Does the result meet the intent, the design, the spec and the permission given? |
| `FREEZE` | What result, limits, evidence and next move are now durable? |

These are seven decisions, not seven documents. Small work can fold several of
them into one clear request. A tranche (a small, bounded step of delivery) does
not restart from zero. It inherits accepted earlier evidence and enters at the
first step it needs. Machines check facts such as paths, hashes and test
results. Reviewers keep the judgment and the power to advance, return or block.

`SPEC` is separate from `DESIGN` because a proposed solution is not yet a
testable contract. `WORK ORDER` is separate from `BUILD` because a contract is
not yet permission to change files, call a provider or spend quota. CVF may
prepare these controls for a non-coder, but it keeps the decisions and asks for
approval where policy or risk requires it. The lifecycle words alone do not
prove that every workspace or integration enforces every gate. Check the
current work order, receipts and review for what is actually enforced.

The governance decision gate answers `ALLOW`, `NEEDS_APPROVAL` or `BLOCK`.
Work that touches production data, outside APIs or security is at least risk
level R2. For who does what when several agents share one filesystem, see the
[Seven-Step Shared-Workspace Agent Relationship Model](../../docs/reference/CVF_SEVEN_STEP_SHARED_WORKSPACE_AGENT_RELATIONSHIP_MODEL_2026-09-09.md).
The [Quick Orientation](../../docs/guides/CVF_QUICK_ORIENTATION.md) (Vietnamese) gives
a worked example.

What CVF is good at: keeping human approval and audit evidence inside the
delivery loop, setting what an agent may do, change and spend and under whose
authority, giving coder and non-coder paths a governed way to run, leaving
provider choice with the user, and keeping reconciliation records so later
audits are faster and cheaper.

## Developer technical design

Start with [ARCHITECTURE.md](../../ARCHITECTURE.md): module map, dependency layers,
active reference path and interaction sequence. The deeper set:

| Need | Read |
| --- | --- |
| Module map and layer vocabulary | [Architecture Map](../../docs/reference/CVF_ARCHITECTURE_MAP.md) |
| Diagram-first view | [Architecture Diagrams](../../docs/reference/CVF_ARCHITECTURE_DIAGRAMS.md) |
| Deep architecture baseline | [Master Architecture Whitepaper](../../docs/reference/CVF_MASTER_ARCHITECTURE_WHITEPAPER.md) |
| Public APIs and external-asset metadata | [Reference API Docs](../../docs/reference/api/README.md) and [External Asset Governance API Contract](../../docs/reference/CVF_W67_T1_EXTERNAL_ASSET_GOVERNANCE_API_CONTRACT.md) |

The main modules:

| Module | Main path | What it owns |
| --- | --- | --- |
| Web app | `EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/` | dashboard, Home specification page, trusted forms, `/api/execute`, provider settings, evidence display and export |
| Trusted form routing | `cvf-web/src/lib/form-routing.ts` and `trusted-form-corpus.ts` | maps plain requests onto the 40 trusted forms (see Forms and skills below) |
| External asset governance | `cvf-web/src/lib/server/external-asset-governance.ts` | review before CVF admits outside knowledge or capabilities, then registry admission (`POST /api/governance/external-assets/prepare`) |
| Governed asset registry | `cvf-web/src/lib/server/asset-registry.ts` | append-only registry and queryable readout |
| Guard contract | `EXTENSIONS/CVF_GUARD_CONTRACT/` | shared guard rules, policy and risk contract, SDK boundary |
| Governance runtime | `EXTENSIONS/CVF_v1.1.1_PHASE_GOVERNANCE_PROTOCOL/` | phase and governance orchestration |
| Compatibility gates | `governance/compat/` and `governance/toolkit/05_OPERATION/` | local and CI checks that block drift between docs, tests, guards and release posture |
| Workspace bootstrap | `scripts/new-cvf-workspace.ps1` | project isolation and generated agent rules |

The four foundation packages under `EXTENSIONS/` hold CVF's core modules, each
as a separate package: Control Plane Foundation (intake, retrieval, context
packaging, design and orchestration), Execution Plane Foundation (gateway, adapters,
execution evidence), Governance Expansion Foundation
(operational governance modules) and Learning Plane Foundation (evaluation,
truth scoring, pattern detection, feedback ledger). Their short names are CPF,
EPF, GEF and LPF.

**Version labels.** v5.0.0 is the published release (see the
[CHANGELOG](../../CHANGELOG.md)). Folder names such as `CVF_v1.6_AGENT_PLATFORM` and
`CVF_v1.1.1_PHASE_GOVERNANCE_PROTOCOL` carry an extension's own version: a
minor number for a new capability and a patch number for a sub-extension
([Versioning Policy](../../docs/VERSIONING.md)). `v3.7-W46T1` is the label of the
architecture snapshot in the Master Architecture Whitepaper. The repository
does not state how v5.0.0 maps onto the extension numbers.

## Forms and skills

CVF has two catalogs for different tasks. On the Web Home page, people pick a
result template to prepare a specification. The
[end-user form index](../../governance/skill-library/registry/user-skills/INDEX.md)
lists reusable forms you can fill in. Agents use the
[agent package index](../../docs/reference/agent_system_skills/generated/skill-index.json)
to look up packages. Check each entry's certification, status and scope before
you rely on it.

The 40 trusted forms are the result templates in `trusted-form-corpus.ts` that
the corpus rescreen cleared. An item is classed `TRUSTED_FOR_VALUE_PROOF` when
no check failed and its output actionability, governance compatibility and
front-door suitability all passed.
Only such items may back a public value claim. Authority:
[Template / Skill Corpus Rescreen Standard](../../docs/reference/CVF_TEMPLATE_SKILL_CORPUS_RESCREEN_STANDARD_2026-04-14.md).
The screening matrix (D2) and the trusted subset (D3) are private provenance
records under `docs/baselines/archive/`.

## Repository map

The [project catalog](../../docs/reference/CVF_TECHNICAL_PRODUCT_CATALOG_2026-05-18.md)
and the [Module Inventory](../../docs/reference/CVF_MODULE_INVENTORY.md) hold the
current directory map.
Dated proof elsewhere on this page keeps its original scope. It does not
certify current `main` or every module.

| Path | Purpose |
| --- | --- |
| `EXTENSIONS/CVF_GUARD_CONTRACT/` | shared guard contract and SDK boundary |
| `EXTENSIONS/CVF_v1.1.1_PHASE_GOVERNANCE_PROTOCOL/` | governance runtime, orchestrator, workflow bridge |
| `EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/` | Web UI, Home page, guard APIs, governed execute path |
| `governance/` | governance toolkit, policy, operation guards, compat checks |
| `docs/` | docs, baselines, roadmaps, reviews, release records |
| `scripts/` | workspace bootstrap and update, proof tools |

## Key docs

- Learn the model: [Core Knowledge Base](../../docs/CVF_CORE_KNOWLEDGE_BASE.md),
  [Governance Model](../../docs/concepts/governance-model.md),
  [Risk Model](../../docs/concepts/risk-model.md), [Docs Index](../../docs/INDEX.md)
- Use the system: [Getting Started](../../docs/GET_STARTED.md) (Vietnamese),
  [CHEAT_SHEET](../../docs/CHEAT_SHEET.md),
  [Solo Developer Guide](../../docs/guides/solo-developer.md),
  [Enterprise Guide](../../docs/guides/enterprise.md),
  [Deploy Guide](../../docs/guides/CVF_DEPLOY_GUIDE.md)
- Track status and evidence: [Release Manifest](../../docs/reference/CVF_RELEASE_MANIFEST.md),
  [Module Inventory](../../docs/reference/CVF_MODULE_INVENTORY.md),
  [Versioning Policy](../../docs/VERSIONING.md),
  [Context Continuity Model](../../docs/reference/CVF_CONTEXT_CONTINUITY_MODEL.md),
  [Memory Record Classification](../../docs/reference/CVF_MEMORY_RECORD_CLASSIFICATION.md)
- Continue deeper: [Reference README](../../docs/reference/README.md) and
  [Whitepaper Progress Tracker](../../docs/reference/CVF_WHITEPAPER_PROGRESS_TRACKER.md)

## For maintainers

**Release-quality proof.** Evidence that CVF classified, routed, allowed or
blocked, and recorded a real AI call must come from real provider calls. Mock
mode is valid only for UI structure checks such as navigation and static
badges. Maintainers run:

```bash
python scripts/run_cvf_release_gate_bundle.py --json
```

The gate runs UI-only mock E2E and live governance E2E. It fails if no
DashScope-compatible live key is set. `DASHSCOPE_API_KEY` is accepted directly.
`ALIBABA_API_KEY`, `CVF_ALIBABA_API_KEY` and `CVF_BENCHMARK_ALIBABA_KEY` are
accepted aliases. The gate's choice of key is a property of the gate. It does
not certify the Alibaba lane. `--e2e` is a targeted UI-only check, not
governance evidence. Operators can run allowlisted local governance jobs from
`/governance/operations` in the Web app. Live jobs pass a local cost and quota
check using `.cvf/config/cost-quota-policy.json` and append local records under
`.cvf/runtime/`. These files are local-first, not a cloud control plane.

**Governance as code.** CVF treats governance as an executable system: code,
tests and release checks that enforce policy, not only documents. Control owners
include a runtime guard (code that checks a request while the system runs), a
gateway precondition (a required condition before a provider call may enter the
governed path), an approval checkpoint (a human or policy stop before sensitive
work continues), a CI compatibility gate (automated checks that block drift
before merge) and the decision gate (`ALLOW`, `NEEDS_APPROVAL` or `BLOCK`). The
authoritative mapping is the
[Governance Control Matrix](../../docs/reference/CVF_GOVERNANCE_CONTROL_MATRIX.md).
Rules are numbered `GC-nnn` (governance control):

- `GC-018` stops continuation after a work wave closes. New work needs a fresh,
  bounded, scored candidate.
- `GC-020` keeps pause, resume and agent transfer truthful through handoff.
- `GC-021` allows Fast Lane, a lighter governance route, for low-risk additive
  work inside an already authorized tranche. Structural or scope-expanding work
  stays on the full lane.
- `GC-022` sorts durable memory into `FULL_RECORD`, `SUMMARY_RECORD` and
  `POINTER_RECORD`.
- `GC-032` keeps governed artifact writing source-first, with typed evidence.
- `GC-045` requires new governed Markdown files to carry the sections their
  type needs, enforced by `CVF_MARKDOWN_STRUCTURAL_COMPLETENESS_GUARD.md`.
- `GC-047` and `GC-048` require manifest, ledger and reconciliation evidence
  before a complete scan or a corpus-derived knowledge map may be claimed.

`governance/compat/check_foundational_guard_surfaces.py` also blocks
unsynchronized changes to core governance files. The guard registry lives in
[Core Knowledge Base](../../docs/CVF_CORE_KNOWLEDGE_BASE.md) and the
[Operation Guard Toolkit](../../governance/toolkit/05_OPERATION/). Guards named by
checkers:

- [Canon Summary Evidence Separation Guard](../../governance/toolkit/05_OPERATION/CVF_CANON_SUMMARY_EVIDENCE_SEPARATION_GUARD.md)
- [Governed Artifact Authoring Guard](../../governance/toolkit/05_OPERATION/CVF_GOVERNED_ARTIFACT_AUTHORING_GUARD.md)
- [Knowledge Absorption Priority Guard](../../governance/toolkit/05_OPERATION/CVF_KNOWLEDGE_ABSORPTION_PRIORITY_GUARD.md)
- [Template Skill Standard Guard](../../governance/toolkit/05_OPERATION/CVF_TEMPLATE_SKILL_STANDARD_GUARD.md)
- [Markdown Structural Completeness Guard](../../governance/toolkit/05_OPERATION/CVF_MARKDOWN_STRUCTURAL_COMPLETENESS_GUARD.md)
- [Guard Surface Classification](../../docs/reference/CVF_GUARD_SURFACE_CLASSIFICATION.md)

**Knowledge authority.** The [SOT Three-Layer Knowledge Authority](../../docs/reference/sot_three_layer/README.md)
(SOT is Source of Truth) is a design in which a Refinery prepares source-bound
data without creating truth, a Truth Kernel alone evaluates trust and issues
decisions and receipts, and Truth Flow distributes verified references. It is
proven in one activation seam and one downstream application, not as a
universal claim.

**Governing future changes.** [GC-018 Continuation Candidate Template](../../docs/reference/CVF_GC018_CONTINUATION_CANDIDATE_TEMPLATE.md),
[Fast Lane Audit Template](../../docs/reference/CVF_FAST_LANE_AUDIT_TEMPLATE.md),
[Fast Lane Review Template](../../docs/reference/CVF_FAST_LANE_REVIEW_TEMPLATE.md) and
[Post-Closure Reassessment Trigger Template](../../docs/reference/CVF_POST_CLOSURE_REASSESSMENT_TRIGGER_TEMPLATE.md).

**Contributing.** For contributor attribution and AI collaboration roles, see
[Contributors](../../CONTRIBUTORS.md). Extension authors start with the
[Extension Author Boundary](../../docs/reference/CVF_EXTENSION_AUTHOR_BOUNDARY.md). It
says where to add trusted forms, provider lanes, skills and governance guards,
and which surfaces need explicit authorization. For substantive changes:

1. update the affected code or docs
2. add the required baseline or review artifact
3. run the governance compatibility gates
4. keep claims truthful to the current baseline

Helpful entry points: [CHANGELOG](../../CHANGELOG.md),
[Incremental Test Log](../../docs/CVF_INCREMENTAL_TEST_LOG.md) and
[Architecture Decisions](../../docs/CVF_ARCHITECTURE_DECISIONS.md).

## History

Everything here is dated and keeps its original scope. None of it certifies
current `main`. The wave and tranche codes (for example `W149`) are the
project's internal delivery labels. Each code is explained in the linked record.

- **Release candidate, 2026-04-21.** CVF entered release candidate state. Records:
  [RC Truth Packet](../../docs/reference/CVF_RELEASE_CANDIDATE_TRUTH_PACKET_2026-04-21.md),
  [Demo Script](../../docs/guides/CVF_DEMO_SCRIPT_2026-04-21.md) (three walkable demos,
  no paid API call needed by default),
  [Known Limitations Register](../../docs/reference/CVF_KNOWN_LIMITATIONS_REGISTER_2026-04-21.md),
  [Live Evidence Publication Packet](../../docs/reference/CVF_LIVE_EVIDENCE_PUBLICATION_PACKET_2026-04-21.md)
  and the [5-Minute RC Setup](../../docs/guides/CVF_5_MINUTE_RC_SETUP.md).
- **Release readiness, 2026-03-20.**
  [Release Readiness Status](../../docs/reference/CVF_RELEASE_READINESS_STATUS_2026-03-20.md),
  the earlier system-unification reviews and the closure sequence MC1 to MC5
  (five numbered milestone closures of the architecture baseline, assessed in the
  [Master Architecture Whitepaper](../../docs/reference/CVF_MASTER_ARCHITECTURE_WHITEPAPER.md)).
- **Provider evidence, April 2026.** Alibaba/DashScope was then the certified
  lane on its earlier model. A trusted-form check (`W149`) passed 40 of 40
  forms through the direct API and through the browser, and a release-gate run
  (`W152`) passed 7 of 7. A DeepSeek confirmatory subset passed 12 of 12. These
  receipts do not transfer to today's `qwen-flash` target. See the
  [Alibaba](../../docs/audits/alibaba-canary/INDEX.md) and
  [DeepSeek](../../docs/audits/deepseek-canary/INDEX.md) canary receipts.
- **Non-coder value, April 2026.** On the Alibaba lane, risky requests were
  blocked or guided, `NEEDS_APPROVAL` was no longer a dead end, and risk
  visibility and follow-up rounds existed in the main non-coder flow. A
  knowledge-injected run scored 0.950 against 0.175 for a raw run (a +0.775
  difference). One first-use journey (`W119`) passed on three locked cases.
  See the [Public Non-Coder Value Statement](../../docs/reference/archive/CVF_PUBLIC_NONCODER_VALUE_STATEMENT_2026-04-17.md).
- **Downstream adoption, April 2026.** The workspace bootstrap and doctor passed
  on three sample project kinds (command-line productivity, web app planning,
  data analysis) with a secret-free bridge to Web evidence. See the
  [W114 public evidence packet](../../docs/reference/CVF_W114_PUBLIC_EVIDENCE_PACKET_2026-04-23.md).
- **Test counts quoted in April 2026.** Control Plane Foundation 2999, Execution
  Plane Foundation 1301, Governance Expansion Foundation 625, Learning Plane
  Foundation 1493 and `cvf-web` 2027. They were not re-verified for this page.
- **Since 2026-11.** Web v1 slices (a canonical gateway, durable attempt
  records, Stop and Resume, and a draft, review and revision role plan), the Home
  specification composer, browser-side AI clarification with the user's own
  OpenAI key, and Safety and Compliance pages.

## Claim Boundary

This page is a summary for orientation. It does not certify current `main`,
any provider lane or any module. Dated proof keeps its original scope.
