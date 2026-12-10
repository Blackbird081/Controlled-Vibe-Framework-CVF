# CHANGELOG — Controlled Vibe Framework (CVF)

---

## [Unreleased]

### Added

- CVF Web: Claude now runs on the governed route with your own Anthropic API
  key (Claude Opus 5.5, Sonnet 5.5 or Haiku 5.5), next to OpenAI and Alibaba.
  Set `CVF_ANTHROPIC_API_KEY` (or `ANTHROPIC_API_KEY`) on the server. The
  subscription lane is unchanged and still wins when it is switched on. The
  lane is marked Experimental: one live call through the Model Gateway adapter
  passed on Claude Sonnet 5.5; a live run through the whole governed route is
  still to come. The Model Gateway uses the official `@anthropic-ai/sdk` for it: in an
  existing checkout, run `npm install` in `EXTENSIONS/CVF_MODEL_GATEWAY` once
  before starting or building CVF Web.
- CVF Web: Gemini (4 Hydrogen, Neon or Carbon) now runs on the governed route
  with your own Google API key, set as `CVF_GEMINI_API_KEY` on the server or
  saved in Settings. Experimental: tested offline only, no live call yet. After
  updating, run `npm install` in `EXTENSIONS/CVF_MODEL_GATEWAY` once.
- CVF Web: bring your own key. A Claude or OpenAI key you save in Settings is
  now used for your governed runs, even when the server has no key of its own.
  The key is stored only in your browser and is sent to the CVF server in a
  request header (never in the request body) with each governed run; it is used
  only for that run, and the server does not store it (only a short
  fingerprint is recorded). Your key is used before any server key, and spend
  from it is marked as user-paid; all risk, DLP, quota and approval checks
  apply as before.

### Changed

- Agents: every agent now owns technical testing up to a usable MVP. Each
  milestone's done condition must be something the development team can
  produce and evidence; the owner's real job, a walkthrough or user feedback
  comes after release and never gates a milestone. Stated in `AGENTS.md`, the
  product milestone coverage contract and the project AGENTS template.

### Fixed

- CVF Web Home: when the first local preview is withheld, the agent rule now names
  the specific cause (sending a message, notification or email or deleting data;
  production or security; a database or API; an explicit risk level), and the
  owner gets a short plain note in Vietnamese or English on why the assistant
  checks first. Open questions restated in several answers are listed once, an
  exclusions answer that only states what is left out is not a question, and
  "nothing to attach" is an answer. Provided lists labels only; the feature
  field is labelled "Core Features". Risk levels and preview grants are
  unchanged. The project AGENTS template asks agents to test every control they
  ask the owner to try and to name files created outside the project.

- CVF Web Home: when a specification withholds the first local preview, it now
  tells the receiving agent why in plain fixed wording (outside effect, outside
  action, hazard, sensitive data, risk terms or template floor) and asks it to
  confirm with the user when the wording only describes the result. A
  multi-line description is no longer repeated under User Input and Input
  Coverage, a bulleted uncertainty no longer renders as "- - ...", and "no
  files yet" in the files answer is no longer listed as an open question.

- CI: the weekly live governance smoke runs on ubuntu-24.04 (ubuntu-latest moved
  to 26.04, where the Playwright release in use cannot install Chromium), and the
  weekly as-built catalog check accepts paths the public projection withdraws on
  purpose; the gap index README lists all 13 gaps.

- Workspaces: new projects now tell the AI assistant to keep its CVF start-up
  declaration (project, phase, risk level and similar internal fields) in the
  project's handoff file. It no longer belongs in, or as a footnote to, a
  message the owner reads, so owner messages stay in plain words.

- CVF Web: the default Claude model is now `claude-sonnet-5-5` instead of a
  retired id, and Claude answers are read from every text block, so an answer
  that follows a thinking block is no longer lost or reported empty.
- CVF Web: a request for a provider the governed route does not run is refused
  instead of silently falling through to Alibaba.
- CVF Web: sending a confirmed Working Brief from Home to the agent no longer
  asks for an R3 risk confirmation just because the brief's own guidance
  mentions deployment. The first hand-off message is judged on what the user
  typed (fields, context, review answers, open items and their recorded field
  values) at INTAKE/R1; risky user text still raises the level, a declared
  higher level is kept, an unreadable saved level fails closed to R3, and every
  later message is checked in full as before.
- CVF Web: the multi-agent panel refuses Alibaba before any workflow, confirm
  dialog or provider call, and asks the user to run Qwen from Home, where the
  free-quota guard applies. Self-UAT refuses it the same way.
- CVF Web: multi-agent workflows run again. A stale state read skipped every
  agent while the run still reported completed; each agent now runs once, a
  missing key or provider error marks the run failed, and the results stay on
  screen instead of the panel closing on success.
- CVF Web: a multi-agent run is checked for risk once, on the user's request,
  before any provider call. Role guidance and earlier agents' AI text no longer
  trigger an R3 confirmation mid-run or block simple mode; a risky request or a
  declared higher level still asks once before anything starts.

## [v5.0.0] — Major Release — 2026-12-05

Status: RELEASE_GATE_PASS_LOCAL_FIRST (release gate 9 of 9 checks PASS, 2026-12-05)

### Summary

CVF 5.0.0 collects the public changes made since v4.0.0 (2026-05-16): a larger
public source tree (CVF Web, the model gateway, guard and plane foundations), a
Windows workspace bootstrap, a reworked CVF Web Home flow, stricter governance
checks in CI, and a short newcomer front door. It is a MAJOR release because
v4.0.0 behaviour no longer holds: some v4.0.0 Web modules and one API route are
removed, and CVF Web requires OAuth configuration outside test and development.
`docs/VERSIONING.md` says minor versions must not break existing behaviour. The
scope stays bounded: local-first operation with your own provider key.
Output-quality parity with direct providers is not claimed.

### Breaking changes and removals

- **Removed v4.0.0 Web modules (`0f536901`)**: the Governance Tax logger, DLP
  benchmark, Provider Policy Engine, QBS Benchmark panel, `ApprovalPanel` and
  `ProviderPreferenceSelector` (v4.0.0 Tracks A, B, D, E). Also removed:
  `GET /api/benchmark/qbs-summary`, env var `CVF_TAX_LOG_DIR`, the
  `public/content/{en,vi}` guide pages and the Track D/E review documents.
- **OAuth is required outside test and development (`0f536901`, `a6ac1527`)**:
  set `CVF_OAUTH_PROVIDER`, `CVF_OAUTH_IDENTITY_BINDINGS_JSON`,
  `NEXTAUTH_SECRET` and a GitHub or Google OAuth client pair (see
  `.env.example`). Identities not listed in the bindings are denied.
- **Login and proxy (`5cec6000`, `0f536901`, `3dd0e3e6`)**: unauthenticated
  `/` goes to login instead of `/landing`. `middleware.ts` is now
  `src/proxy.ts`; `/api/*` bypasses the proxy auth and each API route owns its
  own authentication.
- **Web durable memory reads must match the origin principal (`3501fac7`,
  ESC-002)**: records without an origin (legacy records) are no longer read
  through Web.
- **Default OpenAI model is `gpt-6-luna` (`b26dab91`)** when the user has not
  chosen one. `gpt-4o-mini` stays selectable.
- **CLI boolean flags no longer consume the next argument (`d690a8e6`,
  `c3ebfd6f`)**: `--json`, `--verbose`, `--dry-run`, `--stream`, `--receipt`,
  `--certified` and `--count` are plain switches now.
- Inferred: the removals count as breaking because the v4.0.0 entry advertised
  them; no upgrade test of a v4.0.0 deployment was run.

### Migrating from v4

1. Set the OAuth variables from `.env.example`: `CVF_OAUTH_PROVIDER`,
   `NEXTAUTH_SECRET` and the GitHub or Google client pair.
2. Set `CVF_OAUTH_IDENTITY_BINDINGS_JSON` to list every identity that may sign
   in. Anyone not listed is denied.
3. Remove consumers of `GET /api/benchmark/qbs-summary`. No replacement
   endpoint is provided in this release. Drop `CVF_TAX_LOG_DIR` from your
   environment, since nothing reads it.
4. Check scripts that call `cvf` with `--json`, `--verbose`, `--dry-run`,
   `--stream`, `--receipt`, `--certified` or `--count`. A value that used to
   follow one of these flags is now parsed as its own argument.
5. Expect the login page at `/` when signed out. Update checks that expected
   `/landing`, and custom code that relied on `middleware.ts`.
6. If you relied on the old OpenAI default, pin the model you want.

### Added

- **CVF Web pages and flows**: `/workspace`, `/lpci`, `/runtime` (read-only),
  `/skills/suggest`, `/help/setup` (Windows setup guide), and read-only
  `/governance/mao-runs` and `/governance/sot3-evidence` readouts, with new API
  routes for artifact drafts, execute control, receipts, check runs, memory
  and LPCI.
- **Home specification flow** (UI01, accepted after blind run 6): fixed
  safety guidance and outside-action limits before template choice. Small
  R0/R1 requests can reach one bounded first local preview (new files only,
  sample or typed data, no network, sending, publishing, account, money,
  device or real personal data); other packets state it is not granted.
- **Settings Integrations tab** (Supabase, HTTP or none) with a connection
  test route, and an optional AI clarification step on Home that runs in the
  browser with the user's own saved OpenAI key.
- **Workspace bootstrap for Windows**: `scripts/new-cvf-workspace.ps1`,
  `scripts/manage_cvf_workspace.ps1` (`-Action Status|Update|Repair`), a
  workspace doctor and rule packs. Advisory `scripts/cvf_host_check.ps1`
  reports host load; it blocks nothing.
- **Governance and guard runtime**: W7 boundary signals in the evidence
  receipt schema, handoff and context-profile contracts, an MPI-T5 memory
  access claim checker, and `cvf execute` plus further CLI commands (`run`,
  `skill`, `receipt`, `trace`, `provider`, `benchmark`).
- **Provider lanes**: governed workflow packs, a model-gateway Alibaba
  free-quota ledger (free quota only, no paid fallback, stop on exhaust), and
  provider canary receipt indexes with a link-integrity checker.
- **Home pre-check and hand-off (synced 2026-12-05)**: Home stops a request
  to act outside the site (send an email, book, call, order) and offers a
  checklist or a specification-only path; clarification questions; a guide
  for handing the finished specification to an AI assistant; Vietnamese
  template aliases and ask-back data; and the Bảng theo dõi template's
  Vietnamese XLSX download, generated in the browser with `fflate` 0.8.3
  (MIT). Risk checks rate Vietnamese and English requests alike.
- **Release gate live provider**: `--live-provider {alibaba,openai}`; the
  live E2E specs follow the current Home, login and Settings UI.
- **External-agent round trip** kit (protocol 1.2), an EARTR source-pack
  profile, the public technical catalog and benchmark evidence summaries. No
  public QBS quality score is claimed.

### Changed

- **Front door (2026-12-05)**: short `README.md`, a single newcomer page
  `START_HERE.md`, and reference detail moved to
  `docs/guides/CVF_PROJECT_REFERENCE.md`.
- **CI and public sync**: public-sync preflight is scoped to the public
  distribution repository, with strict remote validation kept for public
  pushes and pull requests; Netlify builds from the monorepo root on Node 22.
- **Frozen-folder guard** (`e7f99f67`): `check_frozen_folder_edits.py` blocks
  edits to `v1.0/`, `v1.1/` and `ECOSYSTEM/doctrine/` (contributors only).
- **CVF Web platform**: Next.js 16.1.6 to 16.4.6; `npm run dev` now runs
  `next dev --webpack`; `test:run` excludes `*.live.test.*`; new workspace
  dependencies on seven `cvf-*` packages.

### Fixed

- Auth.js session cookie is resolved from the effective origin, so signed-in
  roles survive HTTPS deployments.
- Proof timeout tests no longer depend on store disk speed (2026-12-05).
- AI Safety page, kernel telemetry route and compliance report no longer show
  simulated numbers; they show an empty state.
- Web durable memory is bound to the server-resolved principal (ESC-002): a
  signed-in user could previously read or overwrite another user's records.
- Hosted-build fixes for LPCI and Netlify; Windows long-path clone.

### Security

- npm audit lockfile fix in cvf-web (2026-12-05): dompurify 3.5.1,
  cross-spawn 7.1.2, typescript-eslint 8.74.0 (with minimatch 11.0.10);
  `npm audit` reports 0 advisories. No `package.json` change.

### Release gate

`python scripts/run_cvf_release_gate_bundle.py --json --live-provider openai`
passed 9 of 9 checks on 2026-12-05: capability preflight, Web build, guard
contract type check, provider readiness, secrets scan, docs governance, mock
UI E2E, live governance E2E and the SOT3 canonical release proof. The run was
on the private provenance tree at `7942acc26`; the public product code was
synced from it before this release. Result JSON SHA-256 prefix
`89875063812d224b`.

Scope of that proof:

- Live governed E2E ran on OpenAI `gpt-6-luna` (the Web default) through the
  signed service-identity (automation) path with a temporary lineage journal
  and the in-process rate limiter. The browser-session path for
  `/api/execute` (OAuth-bound session, per-user role, team budget,
  org-scoped knowledge) is not live-proven by this gate.
- The browser-direct Idea Brief test proves the client UI path only: one
  OpenAI call, HTTP 200, INTAKE phase gate reached.
- SOT3 ran on Alibaba `qwen-plus-character` (free quota) with mocked
  enforcement, output validation and session provenance; it proves context
  injection and one correlated provider call, not enforcement.
- Earlier runs the same day failed on stale gate tooling (secret-scan scope,
  UI locators, lineage admission, an unreachable Redis rate-limit store, the
  R3 pre-run confirm, streamed-body capture); each was fixed before the
  passing run.

### Known limitations

- Browser-direct Alibaba calls from `MultiAgentPanel` use the hardcoded
  international host and the model `qwen-flash`, without the free-quota guard.
  `AgentChat` already refuses browser-direct Alibaba calls.
- Provider-lane badges (Certified / Experimental) are no longer shown in
  Settings; the governed-route model list and notes replace them.
- A Working Brief handed to the agent chat carries no declared risk, so the
  chat asks the user to confirm risk R3 before a harmless idea brief runs.
- Distributed rate limiting through Upstash Redis is not proven by this
  release; the gate used the in-process limiter.
- Claude is available on the governed Web route only through the subscription
  CLI lane, not through an API key. An API-key lane is planned after v5.0.0.
- DeepSeek is certified in the provider matrix but is not on the Web governed
  route.
- `gpt-6-luna` has no canary certification status in the provider matrix.
- Not claimed: multi-tenant cloud quota enforcement, or live-proven status
  for any lane marked bounded or advisory.
- Full register: `docs/reference/CVF_KNOWN_LIMITATIONS_REGISTER_2026-04-21.md`.

## [v4.0.0] — GA Release — 2026-05-16

Status: GA_LOCAL_FIRST_APPROVED

### Summary

CVF 4.0.0 is the first Generally Available release of the local-first governance
control plane. It ships post-RC2 stability work, EA infrastructure tracks A–E,
three Web Integration tranches (T1–T3), and a complete Quality Benchmark Suite
methodology. The GA decision is bounded: local-first operability is proven;
output-quality parity with direct providers is not claimed.

### What shipped since v4.0.0-rc.1

#### Web Integration — Tranches 1, 2, 3 (end-user discovery surface)

- **Knowledge Intake** (`/knowledge/intake`): governed knowledge packet submission
  with visible source, audience, and review boundary — bilingual EN/VI.
- **Artifact Export** (`/artifacts`): governed HTML review packet generation.
  Claim upgraded to **governed artifact generation** — confirmed 2026-05-16:
  `POST /api/artifacts/export` returns a live `governanceReceipt`
  (`decision: ALLOW`, `riskLevel: R0`) when the governance engine is configured.
- **Work Transfer** (`/work-transfer`): audit-history review and governed HTML
  artifact export for handover or review.
- **Sidebar navigation**: all three routes wired from first login (T1).
- **Home page quick-action cards** (T3): Knowledge Intake (emerald) and
  Artifact Export (indigo) cards on the post-login home screen — bilingual EN/VI.
- **Landing page governed-workflows callout** (T3): three-column callout linking
  to all three governed routes — bilingual EN/VI.
- **Public README Web Workflows section** (T3): route table with descriptions,
  discoverable by evaluators before login.

Evidence: `docs/reviews/CVF_WEB_INTEGRATION_TRANCHE_3_CLOSURE_2026-05-16.md`

#### EA Enhancement Tracks A–E

- **Track A** — Governance Tax Measurement instrumentation.
- **Track B** — QBS Benchmark Dashboard tab in `/governance`.
- **Track C** — Audit Receipt Integrity model with SHA-256 manifest.
- **Track D** — Provider Policy Engine with preference tiers and failover.
- **Track E** — DLP Quality Benchmark with synthetic corpus.

Evidence: `docs/evidence/cvf-16-5-runtime-absorption.md`; 76 tests pass.

#### Post-RC2 GA Readiness

- 6/6 baseline regression streams closed (BR).
- 11/11 cost/quota cases closed (CQ).
- DeepSeek N=8 smoke/sanity confirmed.
- Hosted CI2-H 7/7 PASS (GitHub Actions run `25575296660`).

Evidence: `docs/evidence/local-first-release-gate-proof-2026-05-16.md`

#### Quality Benchmark Suite (QBS)

- Methodology and run artifacts are public.
- Alibaba/DashScope R10 checkpoint preregistered.
- No public QBS quality score is claimed until a powered run and reviewer
  scoring are published.

Evidence: `docs/benchmark/README.md`

#### CVF 16.5 knowledge absorption

- Knowledge Intake, Artifact Export, Work Transfer, and Change Handoff surfaces
  hardened for non-coder use.
- Nine governed runtime contracts adopted (controlled memory, tool call trace,
  agent boundary delegation, MCP business adapter, observability delta signal,
  knowledge vault intake, document artifact renderer, OpenSpec change adapter,
  governed skill evolution loop).

#### Infrastructure

- GC-045 Markdown Structural Completeness Guard added and enforced.
- GC-023 File Size Guard wired in `.githooks/pre-commit`.
- Public surface scanner (`scripts/check_public_surface.py`) added.
- Provider lanes: Alibaba/DashScope 7/7 release gate PASS;
  DeepSeek and OpenAI canary receipts 6/6 PASS.

### Claim boundary

- `GA_LOCAL_FIRST_APPROVED`: local-first operability with live provider lanes proven.
- Not claimed: output-quality parity with direct providers, multi-tenant cloud
  quota enforcement, full DeepSeek regression confirmation.
- Artifact Export "governed artifact generation" claim requires the governance
  engine to be configured; without it, the export produces HTML structure only.

### Related artifacts

- `docs/evidence/local-first-release-gate-proof-2026-05-16.md`
- `docs/evidence/web-governance-path.md`
- `docs/reviews/CVF_WEB_INTEGRATION_TRANCHE_3_CLOSURE_2026-05-16.md`
- `docs/evidence/cvf-16-5-runtime-absorption.md`
- `docs/evidence/current-cvf-quality-status.md`

---

## [v4.0.0-rc.1] — Public Release Candidate Tag Binding

Date: 2026-05-08

### Added

- Public RC tag binding for `v4.0.0-rc.1`.
- Release notes draft: `docs/reference/CVF_RELEASE_NOTES_V4_0_0_RC_1_2026-05-08.md`.
- WPR-1 contributor boundary: `docs/reference/CVF_EXTENSION_AUTHOR_BOUNDARY.md`.
- WPR-2 deploy guide: `docs/guides/CVF_DEPLOY_GUIDE.md`.
- WPR-3 exposure audit: `docs/reviews/CVF_PUBLIC_EXPOSURE_AUDIT_2026-05-08.md`.

### Verified

- Release gate PASS 7/7: Web build, TypeScript guard contract, provider readiness, secrets scan, docs governance, UI mock Playwright, and live governance Playwright.
- W149 trusted-form corpus evidence remains the live value baseline: Alibaba direct API 40/40, Alibaba browser UI 40/40, DeepSeek confirmatory 12/12.
- RC truth remains bounded by `docs/reference/CVF_RELEASE_CANDIDATE_TRUTH_PACKET_2026-04-21.md` and `docs/reference/CVF_KNOWN_LIMITATIONS_REGISTER_2026-04-21.md`.

### Boundary

- This is a release candidate, not GA.
- No runtime behavior, provider behavior, deploy config, governance policy, or trusted-form corpus changed in WPR-4.
- GitHub Release publication remains operator/CLI-token dependent; the in-repo release notes are the canonical draft.

---

## [2026-03-21] — Federated Plane Convergence: Phase 0-2 Complete

### Added

- **CVF_PLANE_FACADES** — New extension package (`EXTENSIONS/CVF_PLANE_FACADES/`)
  - `GovernanceFacade` — Guard evaluation, phase validation, assertAllowed, audit
  - `ExecutionFacade` — Governance-checked execution, risk-based model routing (R0→CHEAP, R3→REASONING)
  - `KnowledgeFacade` — RAG retrieval (stub), deterministic context packaging, PII filter
  - `LearningFacade` — Reputation scoring (10% delta cap), batch task ledger, disabled by default
- **Phase 0 deliverable** — `docs/roadmaps/CVF_PHASE_0_PLANE_OWNERSHIP_INVENTORY.md`
  - Plane Ownership Matrix: 39 modules classified (24 KEEP, 12 MERGE, 1 DEPRECATE)
  - Dependency Map: 5 cross-plane dependencies identified
  - Overlap Register: 6 overlap groups requiring merge
  - Active-Path Criticality Register: 3 critical, 12 important, 24 breadth
- **Phase 1 deliverable** — `docs/roadmaps/CVF_PHASE_1_CONTRACT_BOUNDARY_CONVERGENCE.md`
  - Contract Matrix: 16 contracts across 4 planes
  - Canonical Facade Definitions: 4 TypeScript interfaces
  - Cross-Plane Interaction Rules: 8 rules (XP-01 to XP-08)
  - Boundary Violation Register: 6 violations found (2 HIGH: duplicate types/engine)
- **Phase 2 deliverable** — `docs/roadmaps/CVF_PHASE_2_FEDERATED_PLANE_FACADES.md`

### Changed

- **Whitepaper Section 7** — Replaced mixed "Architecture Invariants" with EA-approved 3-tier structure:
  - 7.1 Current Frozen Invariants (4 items — already true in code)
  - 7.2 Migration Guardrails (6 items — transition rules)
  - 7.3 Target-State Design Principles (6 items — future intent)
- **Federated Convergence Roadmap REV2** — Added baseline re-verify gate (Phase 0) and independent subsystem rollback highlight (Phase 3)

### Deprecated

- `CVF_V2_RESTRUCTURING_ROADMAP.md` — big-bang approach replaced by Federated Convergence
- `CVF_FEDERATED_PLANE_CONVERGENCE_ROADMAP_PROPOSAL_2026-03-21.md` — REV1 replaced by REV2

### Fixed

- `knowledge.facade.ts` — `readonly Array<T>` → `ReadonlyArray<T>` (TypeScript syntax)
- `tsconfig.json` — Removed `rootDir`/`outDir`, added `noEmit: true` (path mapping conflict)

### Baseline Verified

- Risk Model: **R0-R3** (types.ts:31) ✅
- Guard Shared Default: **8** (index.ts:47-59) ✅
- Guard Full Runtime: **15** (cvf.sdk.ts:819-839) ✅
- Phases: **INTAKE → DESIGN → BUILD → REVIEW → FREEZE** ✅

---

## [2026-03-19] — CVF Edit Integration: Phase 1-6 Verified Complete (Level 4.0)

### Verified

- **Phase 1 — Governance Runtime Hardening** — 15 guards, `MANDATORY_GUARD_IDS` (`authority_gate`, `phase_gate`, `ai_commit`), pipeline orchestrator with rollback/fail/pause
- **Phase 2 — Verification & Review Hardening** — Conformance runner (22 scenarios, 14 categories), `cvf-checklists.ts`, anomaly detection (DEAD_PATH, UNREACHABLE_STATE, LOOP_TRAP)
- **Phase 3 — Failure Handling & Traceability** — `governance.audit.log.ts` with hash ledger snapshots, artifact integrity verification
- **Phase 4 — Context & Scale Architecture** — `multi.agent.runtime.ts` (tenant isolation, resource locking, conflict detection, message bus, session TTL)
- **Phase 5 — Ecosystem Integration** — `cvf.sdk.ts` (`cvf.evaluate()`, `cvf.processEntry()`, `cvf.runConformance()`), 3 adapters (API/CLI/MCP), extension bridge
- **Phase 6 — Validation & Benchmarking** — 602 tests ALL PASS (504 governance + 98 guard contracts)

### Changed

- `CVF_GOVERNANCE_AUDIT_LOG_2026-03-19.md` — Updated enforcement table, conclusion from Level 2.5→4.0, all 4 audit deliverables checked
- `CVF_ARCHITECTURE_REVIEW_CONSOLIDATED_2026-03-19.md` — Updated gap map (3/5 resolved, 2/5 partial), maturity scores, governance Level 2.5→4.0
- `CVF_IMPROVEMENT_PROPOSALS_2026-03-19.md` — Status from "Proposed" to "✅ Implemented", all 6 groups Done
- `CVF_EDIT_INTEGRATION_ROADMAP_2026-03-19.md` — Added Phase 1-6 verification results table

### Governance Level

- **Previous:** Level 2.5 (Framework + Partial Runtime Governance)
- **Current:** **Level 4.0** (Ecosystem Standard — Enforceable Governance with SDK integration)

---

## [2026-03-13] — CVF Enterprise Features (Task 8.6)

### Added

- **NextAuth.js Integration** — Added `src/auth.ts` with Mock Credentials, GitHub, and Google SSO providers.
- **Enterprise RBAC** — Implemented 5 enterprise roles: Owner, Admin, Developer, Reviewer, Viewer.
- **Enterprise Guard Context** — Wired WebUI `session.role` securely into `GuardRequestContext.metadata.userRole`.
- **PhaseGateGuard Update** — Evaluates Enterprise RBAC allowed phases dynamically based on NextAuth roles.
- **RiskGateGuard Update** — Evaluates Enterprise RBAC maximum risk levels based on NextAuth roles.
- **Enterprise UI Hub** — `/admin/team` dashboard to map user roles.
- **Approval Workflow** — `/approvals` inbox for Admins/Owners to process ESCALATED R3 requests.
- **Compliance Reports** — `/reports/compliance` analytics dashboard auto-generating governance metrics UI.

### Changed

- `middleware.ts` upgraded to utilize NextAuth edge compatibility without breaking legacy fallback `verifySessionCookie`.
- Upgraded `playwright.config.ts` to cleanly invoke `npm run dev` with Next.js specific server ports.
- CVF Roadmap and task history updated to fully clear out deferred tasks from Sprint 8.

---

## [2026-03-06] — CVF v3.0 Core Foundation Primitives (branch cvf-next)

### Added

- **CVF v3.0 Core — "Git for AI Development"** — `EXTENSIONS/CVF_v3.0_CORE_GIT_FOR_AI/`
  - **Layer 0 (Foundation Primitives)** — NEW layer below all existing layers
  - **AI Commit Model**: schema (9 CommitTypes), parser (deterministic SHA-256 commit_id), validator (8 RULE checks)
  - **Artifact Staging**: 4-state machine CANDIDATE→IN_GOVERNANCE→ACCEPTED/REJECTED
  - **Artifact Ledger**: append-only, content-addressed, version tracking with lineage
  - **Process Model**: gate-required stage advance, multi-process, auto-complete
  - 49 tests (100% PASS), coverage 90/80/90/90
- **CVF Core vs CVF Full** — officially distinct scopes:
  - CVF Core = standalone (AI dev teams)  
  - CVF Full = Core + Verification + Observability (enterprise)
- **ADR-016** — Major version gate for v3.0 (DRAFT)
- **Docs new**: CVF_ARCHITECTURE_MAP.md, CVF_WHITEPAPER_GIT_FOR_AI.md, CVF_ADOPTION_STRATEGY.md, CVF_SKILL_LIFECYCLE.md

---

## [2026-03-06] — CVF v1.1.2 Phase Governance Hardening

### Added

- **GOVERNANCE_PIPELINE** — deterministic fixed 6-module execution order (De_xuat_02)
- **Trust Boundary** — SHA-256 contentHash per artifact, `verifyAllHashes()` (De_xuat_06)
- **Hash Ledger** — `getHashLedger()`, `detectTampering()`, Hash Ledger audit snapshots (De_xuat_06)
- **Capability Isolation** — `PHASE_CAPABILITIES` map, `CapabilityViolationError` (De_xuat_07)
- **Self-Debugging** — `detectAnomalies()`: DEAD_PATH, UNREACHABLE_STATE, LOOP_TRAP (De_xuat_04)
- **System Invariants** — `checkInvariants()`, 3 built-in invariants INV-01/02/03 (De_xuat_05)
- **Governance Executor** — `runtime/governance.executor.ts` pipeline orchestrator (De_xuat_01)
- **Evolution Governance Rules** — 3-layer model (CORE/VERIFICATION/OBSERVABILITY), 5 Design Invariants INV-A→E
- **ADR-015** — v1.1.2 integration decision
- Tests increased from 12 → 22 (10 new), all PASS

---

## [2026-03-06] — CVF v1.1.1 Phase Governance Protocol Integrated

### Added

- **CVF v1.1.1 Phase Governance Protocol** — `EXTENSIONS/CVF_v1.1.1_PHASE_GOVERNANCE_PROTOCOL/`
  - **Layer 1.5 (Development Governance)** — NEW layer between Core and Tools
  - 9-stage deterministic pipeline: SPEC→STATE_MACHINE→STATE_DIAGRAM→IMPLEMENTATION→STATE_VALIDATION→UNIT_TESTING→SCENARIO_SIMULATION→PHASE_GATE→COMPLETE
  - 7 sub-modules: phase_protocol, phase_gate, state_enforcement, diagram_validation, structural_diff, scenario_simulator, reports
  - 21 TypeScript files
- **ADR-014** — Phase Governance Protocol integration decision

### Fixed (during integration)

- `scenario.generator.ts` — added MAX_SCENARIOS=100, MAX_DEPTH=50, cycle-safe DFS
- `mermaid.parser.ts` — added `toStateMachine()` converter for data structure compatibility
- `gate.result.ts` — added R0–R3 canonical risk level mapping

---

## [2026-03-05] — CVF_Layer AI Stack Integrated (v1.8.1 + v1.7.3 update + tools/)

### Added

- **CVF v1.8.1 Adaptive Observability Runtime** — `EXTENSIONS/CVF_v1.8.1_ADAPTIVE_OBSERVABILITY_RUNTIME/`
  - **Adaptive Governance**: Risk-based enforcement feedback loop (normal/moderate/strict/block)
  - **Observability**: 10 modules — telemetry, satisfaction, cost, regression, health, A/B testing
  - **Storage**: metrics.store, audit.store, snapshot.store
  - **UI Dashboards**: risk, skill analytics, cost, security audit
  - **SDK**: cvf.client.ts + integration.hooks.ts
- **Edge Security** merged into v1.7.3 Runtime Adapter Hub — PII detector, secret detector, injection precheck, vault + rehydration
- **Skill Security Scanner** — `tools/skill_security_scanner/` — pre-install static security analysis (behavior chain, obfuscation, base64 decode, prompt injection)
- **ADR-013** — CVF_Layer AI Stack refactoring decision: tách compound system thành 3 đích đến

### Architecture decisions

- CVF_Layer AI Stack = compound system (3 repos + 1 layer) → refactored into 3 đích đến:
  - Adaptive + Observability (tight coupling) → v1.8.1 (sub-extension of v1.8, Layer 2.5+3)
  - Edge Security → merge vào v1.7.3 (natural extension, Layer 5)
  - Security Scanner → tools/ (Layer 2 static analysis tool)
- Không tạo v3.0 — áp dụng Decision Framework: chưa đủ scope cho MAJOR version mới
- `CVF_Layer AI Stack/` folder at root sẽ bị xóa sau khi tích hợp xong

---

## [2026-03-05] — v1.2.2 Skill Governance Engine Integrated

### Added

- **CVF v1.2.2 Skill Governance Engine** — `EXTENSIONS/CVF_v1.2.2_SKILL_GOVERNANCE_ENGINE/`
  - **Skill Spec Schema (CSS-1.0)**: Chuẩn hóa toàn bộ skills với R0–R3 canonical mapping, evaluation block bắt buộc, maturity lifecycle
  - **Constitution Layer**: 5 CVF Rules STRICT, `constitution.ts` — không component nào được bypass
  - **Governance Kernel**: Risk threshold evaluation (≤70 = approve), integrity check, skill verification
  - **Phase Manager** (với Governance Gate): Phase transition bị block nếu không pass GovernanceKernel
  - **Skill Fusion Intelligence**: Multi-factor ranking (semantic 35% + historical 20% + maturity 15% − risk 15% − cost 15%)
  - **Evolution Engine** (Acontext-style): Execution trace → Pattern distill → Dynamic skill → Probation → Governance approve
  - **Internal Ledger**: skill_usage, risk_decision, dynamic_promotion, execution_trace logs
  - **Policy System**: global.policy.yaml + domain.policy.yaml + risk.matrix.yaml + cost.control.policy.yaml
  - **Maturity Model**: EXPERIMENTAL → PROBATION (5+ runs, 70% success) → STABLE (20+ runs, 85% success) → DEPRECATED
- **ADR-012** — Versioning Decision Framework (3 criteria: Scope / Dependency / User Impact) + v1.2.2 integration rationale
- **Decision Framework**: Permanent rule: "MỞ VERSION MỚI khi scope hoàn toàn mới. MỞ RỘNG LAYER CŨ khi là natural extension." Prevents version sprawl.

### Fixed (During Integration)

- Risk threshold conflict: `global.policy.yaml` aligned to 70 (matches `governance.kernel.ts`)
- Phase Manager: Added `GovernanceKernel.evaluate()` gate for GOVERNANCE_DECISION / EXECUTION / LEDGER_RECORD phases
- `skill.schema.yaml`: Added mandatory `evaluation` block (success_metrics, failure_conditions, rollback_strategy)
- `skill.schema.yaml`: Added `risk_r_level` enum (R0–R3) with numeric mapping documentation
- `TREEVIEW.md`: Removed duplicate `/fusion` reference — now only exists under `/skill_system/fusion/`

### Architecture decisions

- v1.2.2 is sub-extension of v1.2 (Skill Governance) — same domain, NOT a new MAJOR/MINOR version
- Layer 2 (Tools) — technical governance tooling, not UI/UX layer
- `CVF_Skill Specification/` folder at root replaced by `EXTENSIONS/CVF_v1.2.2_SKILL_GOVERNANCE_ENGINE/`
- Dynamic skills never auto-approved (probation required) — consistent with CVF safety-over-speed principle

---

## [2026-03-05] — v1.8/v1.9/v2.0 Governance Specs Integrated + Extension Rules

### Added

- **CVF v1.8 Safety Hardening** spec — `EXTENSIONS/CVF_v1.8_SAFETY_HARDENING/`
  - 7-phase execution state machine (INTENT→COMMIT), strictly enforced
  - Deterministic Mutation Sandbox + Mandatory Rollback Manager
  - Governance Brain: Risk formula, Mutation Budget, Escalation Tiers (L0–L3)
  - Behavior Drift Monitor + Stability Index (self-regulating autonomy)
  - TypeScript implementation treeview (future code target)
- **CVF v1.9 Deterministic Reproducibility** spec — `EXTENSIONS/CVF_v1.9_DETERMINISTIC_REPRODUCIBILITY/`
  - ExecutionRecord (9-field immutable record per execution)
  - Context Freezer (hash-locks context before ANALYSIS phase)
  - Replay Engine (audit-only replay of any past execution)
  - Forensic audit trail extending v1.7.1 requestId+traceHash
- **CVF v2.0 Non-Coder Safety Runtime** spec — `EXTENSIONS/CVF_v2.0_NONCODER_SAFETY_RUNTIME/`
  - Mode Abstraction Layer: SAFE / BALANCED / CREATIVE (authoritative definition)
  - Intent Interpreter (human language → kernel policy mapping)
  - Builds on v1.7.2 Dashboard + v1.7.3 Adapter Hub
- **ADR-010** — Kernel Integration Strategy (v1.7.1 vs v1.8) + version placement decisions
- **`governance/compat/risk_level_mapping.md`** — Canonical R0–R3 ↔ numeric score mapping
- **CVF Extension Rules (R1/R2/R3)** — Mandatory governance for all future CVF additions
  - R1: Existing structure is always standard
  - R2: Additions must be compatible and additive
  - R3: Naming must follow CVF conventions
- **Architecture Check Guard** — `governance/toolkit/05_OPERATION/CVF_ARCHITECTURE_CHECK_GUARD.md`
- **CVF_CORE_KNOWLEDGE_BASE.md** — Permanent governance reference at `docs/`

### Changed

- `docs/CVF_CORE_KNOWLEDGE_BASE.md` — Added v1.8/v1.9/v2.0 to Section II (Layer 2.5) and Section III (version table). Added Section XIV (CVF Extension Rules).
- `README.md` — Added Architecture Check Rule + CVF Extension Rules in governance section
- `docs/CVF_ARCHITECTURE_DECISIONS.md` — Added ADR-010

### Architecture decisions

- v1.8 is a refinement of v1.7.1 (not replacement) — same Layer 2.5, starts from v1.7.1 codebase
- v1.9 is purely additive on top of v1.8 (no v1.8 components changed)
- v2.0 extends v1.7.2 + v1.7.3 at Layer 4/5 (does not bypass kernel)
- All v1.8→v2.0 content at Spec level — code implementation is future scope

---

## [2026-02-28] — v1.7.3 Runtime Adapter Hub + Web UI Integration

### Added

- **CVF v1.7.3 Runtime Adapter Hub** — Extracted from CVF_Hypervisor Mode into `EXTENSIONS/CVF_v1.7.3_RUNTIME_ADAPTER_HUB/`
  - 5 contract interfaces (LLM, Runtime, Tool, Memory, Policy)
  - 4 runtime adapters (OpenClaw, PicoClaw, ZeroClaw, Nano)
  - Explainability layer with Vietnamese/English i18n
  - NLP policy parser with priority-based conflict resolution
  - 4 risk model JSON configs
  - 41 unit tests passing
- **Web UI Integration** — Ported v1.7.3 modules into `cvf-web/src/lib/`:
  - `explainability.ts` — NL action explanations
  - `natural-policy-parser.ts` — NLP → structured rules
  - `runtime-adapters.ts` — Adapter registry for UI
  - `risk-models.ts` + `build-risk-models.js` — Automated CI sync script generating TS from canonical JSON hub config
  - 4 new sections on Safety Dashboard: Runtime Adapters, Action Explainability, NLP Policy Editor, Risk Matrix
- **CI job** `runtime-adapter-hub-tests` for v1.7.3 (vitest + typecheck)
- **ADR-005** — Architectural decision record for Hypervisor Mode extraction
- **BUG-010 → BUG-014** — 5 new entries in `BUG_HISTORY.md`

### Fixed

- **BUG-010** — Safety page test regression: ambiguous `/send/i` selector (added `aria-label="Submit OpenClaw"`)
- **BUG-011** — CI workflow missing v1.7.3 path filter
- **BUG-012** — v1.7.3 typecheck failure (added `@types/node` + DOM lib)
- **BUG-013** — Risk model drift risk (fixed by implementing `build-risk-models.js` to auto-generate TS definitions during build)
- **BUG-014** — README quality snapshot outdated (updated to 2026-02-28)
- **BUG-015** — 24 lint errors and build typecheck crashes across Web UI (resolved `no-explicit-any`, `set-state-in-effect`, introduced `OpenClawResultData`)

### Changed

- `README.md` — Updated version to 1.7.3, quality snapshot, architecture diagram
- `VERSIONING.md` — Added v1.7.3 to version table
- `VERSION_COMPARISON.md` — Added v1.7.3 comparison

### Removed

- `CVF_Hypervisor Mode/` folder — Deleted after extracting unique value (added to `.gitignore`)

---

## [2026-02-17] — Reference Implementation Restructuring

### Changed

- **CVF Toolkit** → moved to `EXTENSIONS/CVF_TOOLKIT_REFERENCE/` as controlled extension
- **cvf-starter-template** → moved to `EXTENSIONS/CVF_STARTER_TEMPLATE_REFERENCE/` as controlled extension
- **Architecture Separation Diagram** → moved to `EXTENSIONS/ARCHITECTURE_SEPARATION_DIAGRAM.md`, fully rewritten to reflect actual system structure
- Both READMEs rewritten to clearly state **reference implementation** status (not production runtime)
- Root README updated — architecture section now mentions reference implementations

### Fixed (CVF Toolkit Reference)

- **Type deduplication** — All modules now import from `interfaces.ts` instead of re-declaring types locally (~30 duplicate type definitions removed)
- **RiskLevel** — Added `R0` to align with CVF v1.2 spec (R0–R4)
- **OperatorRole** — Added `VIEWER` role
- **AuditEventType** — Added 4 missing event types from audit.logger
- **Provider interface mismatch** — `provider.interface.ts` now imports from `interfaces.ts` (was incompatible 2-param vs 1-param)
- **skill.registry.get() bug** — Fixed `!skill.active` → `skill.active === false` (skills without explicit `active: true` were inaccessible)
- **tsconfig.json** — Added `00_CANONICAL_REFERENCE` and `06_VERSIONING_AND_FREEZE` to `include`
- **5 test files fixed** — async/await for governance.guard, correct API calls in phase.controller, accurate assertions
- **dependency.map.md** — Updated to reflect actual import relationships
- **cvf.config.ts** — Added R0 entries to all risk mappings

### Fixed (CVF Starter Template Reference)

- **26 dead code files annotated** — `@reference-only` marker added to unused modules
- **Phase type mismatch** — Mapping comment added between ExecutionState and ExecutionPhase
- **Provider cost tracking** — TODO comments for hardcoded `costUSD: 0`
- **Risk escalation** — Warning comment about overly aggressive HIGH risk blocking
- Added `.gitignore` and `.dockerignore`

---

## [2026-02-16] — Independent Assessment Fixes & Coverage Push

### Added

- **Security headers** in `next.config.ts` — 7 headers (HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, X-XSS-Protection, X-DNS-Prefetch-Control)
- **CVF_SKILL_LIBRARY/README.md** — Redirect to canonical skill library location
- **44 new tests** across 7 test files (i18n, Settings, ResultViewer, SkillLibrary, useAgentChat, AgentChatHeader, AgentChatMessageBubble, AnalyticsDashboard, auth/login)
- **Independent Assessment Report** (`docs/CVF_INDEPENDENT_ASSESSMENT_2026-02-16.md`)

### Changed

- **Test coverage** — 1068 tests passing (71 files), up from 1024 tests (70 files)
- **Coverage metrics** — 95.57% Stmts | 79.40% Branch | 94.52% Funcs | 96.17% Lines
- **Skill count** — Corrected from 114 → 131 across 15 documentation files
- **README.md** — Updated badges, fixed broken URLs (Discord, support email)
- **ResultViewer.tsx** — Removed dead code (`QualityBadge`, `QualityBreakdown`)
- **useAgentChat.test.ts** — Refactored checkBudget mock (replaced dynamic imports with static mock pattern)

### Fixed

- Broken Discord URL → placeholder "Coming soon"
- Broken support email → placeholder "Coming soon"
- Incorrect skill count (114 → 131) in 15 files

---

## [2026-02-08] — Quality Calibration & Governance Overhaul

### Added

- **Independent Expert Review** (`docs/CVF_INDEPENDENT_EXPERT_REVIEW_2026-02-08.md`) — 8.5/10 calibrated score
- **Combined Assessment Roadmap** (`docs/CVF_COMBINED_ASSESSMENT_ROADMAP_2026-02-08.md`) — 15 findings, 4 sprints
- **Scoring Methodology** (`docs/CVF_SCORING_METHODOLOGY.md`) — Self vs Independent rating process
- **CVF Lite** (`CVF_LITE.md`) — 5-minute quick start guide
- **CVF Positioning** (`docs/reference/CVF_POSITIONING.md`) — Clear identity definition (3-layer architecture)
- **Quality Dimensions Spec** (`specs/QUALITY_DIMENSIONS.md`) — Separates Spec/UAT/Satisfaction scoring
- **UAT Status Spec** (`specs/UAT_STATUS_SPEC.md`) — 4-state badge system (NOT_RUN/NEEDS_UAT/VALIDATED/FAILED)
- **Deduplication Policy** (`specs/SKILL_DEDUPLICATION_POLICY.md`) — Similarity thresholds and process
- **Data Lineage Spec** (`specs/DATA_LINEAGE.md`) — Origin tracking (CURATED/IMPORTED/ADAPTED)
- **Version Lock Spec** (`specs/ARTIFACT_VERSION_LOCK.md`) — Skill-governance sync system
- `check_version_sync.py` — Version lock checker + fixer (124 files synced)
- `inject_spec_scores.py` — Spec score block injector for `.gov.md` files
- `inject_lineage.py` — Data lineage tag injector for `.gov.md` files

### Changed

- **`report_spec_metrics.py`** — Complete rewrite with calibrated v2 scoring (content depth, concrete examples, input constraints, output schema, placeholder penalty). Scores dropped from 92-100 → 84-94 range.
- **`score_uat.py`** — Added badge field to `ScoreResult`, badge summary in reports
- **README.md** — Assessment updated to 8.5/10 (calibrated), added 3-tier architecture diagram, skill count corrected to 124
- **124 `.gov.md` files** — Injected `## Spec Score` blocks with per-section breakdown
- **124 `.gov.md` files** — Injected `## Version Lock` blocks (all SYNCED)
- **124 `.gov.md` files** — Injected Origin/Origin Source lineage tags in Governance table

### Status

- Sprint 1 (Trust Calibration): ✅ COMPLETED
- Sprint 2 (Data Integrity): ✅ COMPLETED
- Sprint 3 (Validation + Adoption): 🟡 Partially complete (CVF Lite, Positioning, Version Consolidation done; Pilot remains)
- Sprint 4 (Ecosystem): ⏸️ DEFERRED

---

## [2026-02-07] — Quality Pass 2 + Platform Updates

### Added

- Domain Refinement (Quality Pass 2) completed for CVF v1.5.2 Skill Library (12 domains, 131 skills)
- Real-world examples across Security/Compliance, AI/ML, Legal, Product & UX, Marketing, and other domains
- Shared skill validation tools under `tools/skill-validation`
- Playwright E2E tests for CVF v1.6 Agent Platform (Simple / With Rules / CVF Full flows)
- v1.5 UX Platform smoke/unit tests (analytics, store, TemplateCard)
- Telemetry policy + schema docs for v1.6 (`docs/telemetry/*`)
- Mobile web audit + spec docs for v1.6 (`docs/mobile/*`)

### Changed

- Skill metadata and Version History normalized across v1.5.2 library
- Related Skills and Next Step flows aligned per domain
- Roadmaps updated to reflect domain refinement completion
- Root README updated with accurate counts and links
- v1.6 roadmap updated to mark Domain Refinement complete (v1.5.2)
- v1.5 UX Platform set to **FROZEN** (maintenance-only); new improvements focus on v1.6 while v1.5.2 Skill Library continues
- v1.6 analytics upgraded with skill/domain tracking + export (CSV/JSON) + retention/opt-out
- v1.6 mobile UX pass: full-screen modals on mobile, sticky chat input, safe-area padding, responsive Skill Library + Decision Log
- v1.6 test suite expanded to 176 tests (23 files) with 85%+ branch coverage

### Fixed

- Placeholder examples replaced with concrete scenarios
- Inconsistent domain counts in README
- Validation warnings eliminated (131 skills pass `validate_skills.py`)

---
