# Controlled Vibe Framework (CVF)

> **Developed by Tien - Tan Thuan Port@2026**
>
> **Controlled vibe coding. Safe and governable, with speed and cost in mind.**
>
> **You know the work. The agent knows the craft. The decisions stay yours.** See [CVF positioning](docs/reference/CVF_POSITIONING.md).

English | [Vietnamese guide (Tieng Viet)](docs/GET_STARTED.md)

[![Version](https://img.shields.io/badge/version-5.0.0-9e6b2b.svg)](https://github.com/Blackbird081/Controlled-Vibe-Framework-CVF/releases/tag/v5.0.0)
[![License](https://img.shields.io/badge/license-CC%20BY--NC--ND%204.0-blue.svg)](LICENSE)
[![CI](https://img.shields.io/badge/CI-governed%20verification%20active-brightgreen.svg)](.github/workflows/cvf-ci.yml)

CVF helps you direct AI agents to build software without writing code.

- **You** set goals and limits, decide key business trade-offs and choose what to accept.
- **Agents** own the technical work, interpret context and use judgment to resolve exceptions.
- **Tools** follow precise rules to perform tasks whose results can be verified against data.

## What CVF is

"Vibe coding" means telling an AI agent what you want in plain language and
letting it do the work. CVF adds control. You set the goal, scope,
permissions, spending cap and stop conditions. CVF checks each request, answers
`ALLOW`, `NEEDS_APPROVAL` or `BLOCK`, and keeps a record of what ran. You
accept the result.

CVF sits between your code and your AI providers. It does not replace your
agent tools or write code for you. It is for non-coders who direct AI agents,
and for builders who want rules and evidence around agent work.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/where-cvf-sits-dark.svg">
  <img alt="Diagram: you set the goal, scope, permissions, spending cap and stop conditions; CVF checks the request, answers ALLOW, NEEDS_APPROVAL or BLOCK and keeps receipts; only an allowed request reaches the agent and AI provider." src="docs/assets/readme/where-cvf-sits-light.svg">
</picture>

## Status

- Latest release: **v5.0.0** (2026-12-05), a major release: it removes some
  v4 features and requires OAuth outside development. Its release gate passed
  9 of 9 checks. See the [CHANGELOG](CHANGELOG.md).
- You run CVF yourself with your own provider key. No key is needed to read
  the docs, open the Web app or create a workspace.
- What CVF does not prove: [known limitations](docs/reference/CVF_KNOWN_LIMITATIONS_REGISTER_2026-04-21.md).

## Quick start

Create a workspace for your project (Windows PowerShell, from a clone of this
repository):

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\new-cvf-workspace.ps1 `
  -WorkspaceRoot "C:\CVF-Workspace" -ProjectName "My-Project"
```

Run the Web app:

```powershell
cd EXTENSIONS\CVF_v1.6_AGENT_PLATFORM\cvf-web
npm ci
npm run dev
```

Requirements, what success looks like and a worked example are in
[START_HERE.md](START_HERE.md).

## Read next

| You are | Read |
| --- | --- |
| New to CVF | [START_HERE.md](START_HERE.md) |
| Non-coder or operator | [Non-coder setup guide](docs/guides/CVF_NON_CODER_SETUP_GUIDE_2026-05-24.md), Vietnamese: [Getting Started](docs/GET_STARTED.md) |
| Builder or integrator | [ARCHITECTURE.md](ARCHITECTURE.md), [Controlled Execution Loop](docs/concepts/controlled-execution-loop.md) |
| AI agent | [AGENTS.md](AGENTS.md) |
| Maintainer | [Project reference](docs/guides/CVF_PROJECT_REFERENCE.md): providers, lifecycle, modules, governance rules, history |

For maintainers: the guard registry is in the
[Core Knowledge Base](docs/CVF_CORE_KNOWLEDGE_BASE.md) and the
[Operation Guard Toolkit](governance/toolkit/05_OPERATION/). Guards named by the
checkers:
[Governed Artifact Authoring](governance/toolkit/05_OPERATION/CVF_GOVERNED_ARTIFACT_AUTHORING_GUARD.md),
[Knowledge Absorption Priority](governance/toolkit/05_OPERATION/CVF_KNOWLEDGE_ABSORPTION_PRIORITY_GUARD.md),
[Template Skill Standard](governance/toolkit/05_OPERATION/CVF_TEMPLATE_SKILL_STANDARD_GUARD.md),
[Canon Summary Evidence Separation](governance/toolkit/05_OPERATION/CVF_CANON_SUMMARY_EVIDENCE_SEPARATION_GUARD.md)
and `GC-045`
[Markdown Structural Completeness](governance/toolkit/05_OPERATION/CVF_MARKDOWN_STRUCTURAL_COMPLETENESS_GUARD.md).
Release records: [Release Manifest](docs/reference/CVF_RELEASE_MANIFEST.md),
[Module Inventory](docs/reference/CVF_MODULE_INVENTORY.md) and
[Versioning Policy](docs/VERSIONING.md).

## License

[CC BY-NC-ND 4.0](LICENSE). Owned by **Tien / Blackbird081**, with Claude and
Codex as AI collaboration contributors. See [Contributors](CONTRIBUTORS.md).
