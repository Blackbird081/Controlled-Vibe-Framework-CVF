# START HERE

Last updated: 2026-12-04

This is the one page to read first. Read it top to bottom, then follow your
role in section 8. [README.md](README.md) is the reference page for status, the
repository map and the maintainer rules. It comes second.

## 1. What CVF is

CVF stands for **Controlled Vibe Framework**. "Vibe coding" means telling an AI
what you want in plain language and letting it do the work. CVF adds control to
that: you set the goal, the scope, the permissions, the spending cap and the
stop conditions. The AI agent works inside those limits. You accept or reject
the result.

CVF is for people who do not write code but want to direct AI agents. It is
also for builders who want rules and evidence around agent work. It tackles
three problems: uncontrolled provider cost, agent actions nobody approved, and
no trustworthy record of what ran. CVF does not write code for you. It is a
layer of rules and evidence between you, the agent and the place where the
agent runs.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/where-cvf-sits-dark.svg">
  <img alt="Diagram: you set the goal, scope, permissions, spending cap and stop conditions; CVF checks the request, answers ALLOW, NEEDS_APPROVAL or BLOCK and keeps receipts; only an allowed request reaches the agent and AI provider." src="docs/assets/readme/where-cvf-sits-light.svg">
</picture>

## 2. Status today

- The latest published release is v4.0.0, approved for local-first use on
  2026-05-16. The `main` branch has changed since then, and that approval does
  not certify the current `main` ([CHANGELOG](CHANGELOG.md#unreleased)).
- **Works today:** a local Web app that turns a plain request into a
  specification, runs governed AI calls and keeps records. A workspace script
  creates a separate project folder with agent rules installed. Checker
  scripts guard the repository itself.
- **Not claimed:** equal quality or cost across AI providers, control over
  every agent session everywhere, or a finished product. The project catalog
  calls the connected Web slice "an unfinished system".
- **Hosting:** you run CVF yourself. The [Deploy Guide](docs/guides/CVF_DEPLOY_GUIDE.md)
  explains hosting the Web app on your own Netlify or Vercel account. It also
  records that the maintainers' site `cvfcoding.vn` builds from `main`.
- **Providers:** the Web governed path runs OpenAI and Alibaba (DashScope)
  models, and Claude through Claude's command-line tool. New Web settings
  default to OpenAI `gpt-6-luna`. A separate certification table covers other
  model names. Read [README, Providers](README.md#providers) before you rely on
  any provider claim.

## 3. What you need

- Windows for the setup scripts, which are PowerShell files. The Web app itself
  starts with npm. Other systems are not documented here.
- Git.
- Node.js 24, or Node.js 22 from 22.12. The CVF Windows launcher checks for
  these and reports Node.js 26 as unsupported, because CVF's SQLite library
  does not install on it. npm comes with Node.js.
- Python 3 for the checker scripts (CI uses 3.11). The Web app does not need it.
- **API key.** Nothing below needs one except real AI answers. Start with an
  OpenAI key, because Web defaults to OpenAI. You pay your own provider. Only
  maintainers who run the release gate need a DashScope (Alibaba) key.

## 4. Quick start

All commands on this page are for PowerShell on Windows.

1. Clone and install the Web app:

   ```powershell
   git clone https://github.com/Blackbird081/Controlled-Vibe-Framework-CVF.git
   cd Controlled-Vibe-Framework-CVF\EXTENSIONS\CVF_v1.6_AGENT_PLATFORM\cvf-web
   npm ci
   ```

2. Start it with `npm run dev`, then open `http://localhost:3000`.
   **Success:** the login page loads. In development mode it lists local
   practice accounts, so no external sign-in is needed. Sign in with the
   `owner` account shown on the page.
3. Optional, for real AI answers. Copy `.env.example` to `.env.local` in the
   same folder, put your key in `OPENAI_API_KEY`, and restart. Never commit
   `.env.local`.
4. Try the Home page (sections 5 and 6). The pre-check works without a key.
5. Create your own project. Go back to the repository root, then run the
   script. `C:\CVF-Workspace` is only an example; use any empty folder outside
   the CVF repository:

   ```powershell
   cd ..\..\..
   powershell -ExecutionPolicy Bypass -File .\scripts\new-cvf-workspace.ps1 `
     -WorkspaceRoot "C:\CVF-Workspace" -ProjectName "My-Project"
   ```

   **Success:** the script prints `Workspace bootstrap complete.` and then a
   "doctor" command, a check script for your new project. Run it (the paths
   follow your example):

   ```powershell
   powershell -ExecutionPolicy Bypass -File "C:\CVF-Workspace\.Controlled-Vibe-Framework-CVF\scripts\check_cvf_workspace_agent_enforcement.ps1" `
     -ProjectPath "C:\CVF-Workspace\My-Project"
   ```

   A good result ends with `RESULT: PASS` or `RESULT: PASS WITH NOTE`. On a
   fresh project the doctor may instead print `INSTALLED_ASSESSMENT_REQUIRED`
   and exit with code 2. That means the CVF files are installed and the first
   reviewed assessment is still due. It is not a setup failure. A missing API
   key does not fail this doctor.

**Two copies of CVF.** Step 1 gives you one clone. You need it to run the Web
app and to get the setup script. The script then makes a second copy for you:
if `C:\CVF-Workspace\.Controlled-Vibe-Framework-CVF` does not exist, it clones
the public repository there. Your project's `.cvf/manifest.json` pins that
second copy by relative path and commit. The doctor reads rules from it. The
script stops with `BLOCKED_WORKSPACE_SOURCE_SKEW` if the gate files in your
clone and in the second copy differ. If that happens, bring the two to the
same version: pull your clone, then run the workspace update command in
[README, Workspace](README.md#workspace). You never clone by hand a second time. Your own clone is for
maintaining CVF. Do not build your product inside it. Work only in
`C:\CVF-Workspace\My-Project`.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/workspace-layout-dark.svg">
  <img alt="Diagram: a workspace folder holds a hidden pinned copy of CVF and your own project side by side; the doctor script checks the project against the pinned copy; your own clone is only for maintaining CVF." src="docs/assets/readme/workspace-layout-light.svg">
</picture>

## 5. After you log in

Choose a result on the Home page, or describe your own task, and let CVF turn
it into a specification you can hand to an agent. Then look at the other pages
the release notes name: Knowledge Intake (`/knowledge/intake`), Artifact Export
(`/artifacts`) and Work Transfer (`/work-transfer`). The Safety and Compliance
pages show real records or an empty state. If you have a key, follow the
[first receipt guide](docs/guides/CVF_NON_CODER_SETUP_GUIDE_2026-05-24.md): run
one trusted template and keep the receipt it returns.

## 6. One example: what CVF will and will not do

On the Web Home page, describe a task. Before it drafts anything, Home checks
whether you are asking CVF to act outside the site.

- "Write an email to the suppliers" is ordinary drafting. Home goes on to build
  a specification you can hand to an agent.
- "Please send an email to the suppliers" is an action outside the site. Home
  stops and shows "CVF cannot take actions outside this site". You can make a
  checklist to do it yourself, or continue with "I only want to write a
  specification for this task". The exported specification rates such a request
  risk level R3.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/home-precheck-dark.svg">
  <img alt="Diagram: Home asks whether a task requires CVF to act outside the site. Write an email to the suppliers builds a specification; Please send an email to the suppliers stops and offers a checklist or a specification-only path." src="docs/assets/readme/home-precheck-light.svg">
</picture>

Sources: `home-spec-external-request.test.ts`, `HomeSpecComposer.tsx` and
`home-spec-export.ts` under `EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/src/components/home/`.
This is the Home pre-check, not the provider gate. The gate answers `ALLOW`,
`NEEDS_APPROVAL` or `BLOCK` ([governance control matrix](docs/reference/CVF_GOVERNANCE_CONTROL_MATRIX.md)).

## 7. How CVF constrains an outside coding agent

Say you use another coding agent in your project folder. The script wrote these
files for it (sources: `new-cvf-workspace.ps1`, the downstream gate profile):

- `AGENTS.md`: the agent's rules. They tell it to read `.cvf/manifest.json` and
  `.cvf/policy.json` first, to declare its role and phase, to use real provider
  calls for governance proof, and to stop and report if a required file is
  missing.
- `.cvf/manifest.json` and `.cvf/policy.json`: the pinned CVF copy, the
  seven-step lifecycle, and the policy flags (live evidence required, mock mode
  for UI checks only).
- `scripts/cvf_gates/` and `.cvf/gate-profile.lock.json`: a gate runner pinned
  by hash, plus a generated GitHub workflow, `.github/workflows/cvf-downstream-gates.yml`.
- `WORKSPACE_RULES.md` at the workspace root, a bootstrap log, and catalog files.

The doctor checks that these files exist and are valid, that the project is
separate from the CVF core, that the core is the public remote at the pinned
commit and matches `origin/main`, and that the lifecycle and front-door files
are present.

What is **not** enforced:

- The agent is expected to follow `AGENTS.md`. Nothing in these files stops an
  agent that ignores it while it works.
- The git pre-commit template is installed but inactive until you copy it to
  `.git/hooks/pre-commit`.
- The generated workflow can only run on GitHub pull requests and pushes. The
  file alone is not evidence that a run happened.
- The doctor says so itself: it is "not a claim of hosted CI, real adoption or
  runtime AI enforcement". The [Quick Orientation](docs/guides/CVF_QUICK_ORIENTATION.md)
  (Vietnamese) says the same: telling an outside tool to "read the CVF rules"
  is a written procedure, not proof that CVF blocks or records every action.

## 8. Where to go next

Reading order: this page, then your role below, then [README.md](README.md)
when you need status or the repository map.

| You are | Read next |
| --- | --- |
| Non-coder or operator | [Non-coder first receipt guide](docs/guides/CVF_NON_CODER_SETUP_GUIDE_2026-05-24.md) (Vietnamese readers: [Getting Started](docs/GET_STARTED.md)) |
| Builder or integrator | [The controlled execution loop](docs/concepts/controlled-execution-loop.md) |
| Architecture reader | [ARCHITECTURE.md](ARCHITECTURE.md) |
| AI agent | [AGENTS.md](AGENTS.md), which routes you to the session front door and the rules |

For a short task cheat sheet, see [CHEAT_SHEET](docs/CHEAT_SHEET.md). To find any
file or module, use the [project catalog](docs/reference/CVF_TECHNICAL_PRODUCT_CATALOG_2026-05-18.md).

## 9. Glossary

| Term | Meaning |
| --- | --- |
| Agent | An AI tool that does assigned work (writing code, drafting a document) inside the limits you set. |
| Operator | The person who directs the agents and makes the decisions, usually you. |
| Provider | The company whose AI model answers, such as OpenAI or Alibaba. You pay it directly. |
| Lane | One provider and model pair, for example Alibaba `qwen-flash`, treated as one governed route. |
| Risk level | R0 to R3, from low to high. Production data, outside APIs and security changes are at least R2. |
| Decision | The gate's answer: `ALLOW`, `NEEDS_APPROVAL` or `BLOCK`. |
| Specification | A written description of the result you want and how to check it. |
| Work order | The agent's assignment: which files and actions are allowed, and when to stop. |
| Receipt | A record of what the AI did, what came back and who approved it. |
| Freeze | The step that locks a finished result and what may happen next. |
| Workspace | A parent folder holding the CVF copy and your projects side by side. |
| Tranche | A small, bounded step of delivery, like a sprint or a pull request. |
| Governed path | The route where CVF checks a request, decides and records it. |

The full lifecycle is `INTAKE`, `DESIGN`, `SPEC`, `WORK ORDER`, `BUILD`,
`REVIEW`, `FREEZE`. It is explained in the controlled execution loop page above.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/lifecycle-dark.svg">
  <img alt="Diagram: the seven CVF lifecycle steps in order, INTAKE, DESIGN, SPEC, WORK ORDER, BUILD, REVIEW and FREEZE, each with the question it answers." src="docs/assets/readme/lifecycle-light.svg">
</picture>

## 10. Licence

Licensed under [CC BY-NC-ND 4.0](LICENSE).
