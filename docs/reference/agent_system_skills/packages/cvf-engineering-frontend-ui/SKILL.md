# CVF ASSF Package: Engineering Frontend UI

Memory class: FULL_RECORD

Status: ACTIVE

docType: assf_package

Batch ID: AGSK-R3; ASCP-P4-P6

skillId: cvf-engineering-frontend-ui

## Purpose

Guide web UI work with checks for responsive layout, keyboard focus, touch targets, empty search results and page titles.

Use when a governed CVF task matches the `frontend-ui-engineering` package pattern after explicit package selection and receipt-backed production execution. Do not use as autonomous runtime authority, provider routing authority, public-sync proof, merge approval, commit permission, or permission to bypass active CVF work-order gates.

### CVF Web UI Checklist

- **UX-V**: When a list scrolls, verify the focused item remains fully visible.
  - On Save, Cancel and Escape, verify the actual focus target and the next Tab stop. If the opener was disabled or removed, use a visible, enabled continuation point. Focus on the document body fails this check. After Escape, a delayed cleanup must not steal focus back.
- **UX-P**: On mobile, give result rows and primary actions touch targets of at least 44 by 44 CSS pixels.
- **UX-E**: When a filter hides all rows, offer to clear it and restore keyboard focus. Try the [local search example](examples/empty-state/index.html) with a query that matches nothing, then press Tab and Enter. An empty collection needs its own next step.
  - Open a source row below the fold. Verify that focus reaches the named region and the intended row is visible. Switch pages or clear the selection. Verify stale details disappear and the keyboard can continue in the current view, including when an older request finishes late.
- **UX-R**: **Retry after a lost response.** In an isolated test, drop the response after the server records a submission. Until confirmed, show that the outcome is unknown. Use the retry control on the same screen with unchanged inputs. If retry is unsafe, block it until the result is reconciled. Compare counts of submissions, business audit entries and stored files before and after. Expect no duplicate business effects, even if the app logs each attempt separately. Test both a recorded rejection and a success. Replaying a server ID directly misses a UI that creates a new ID. Change the file or parameters to check that a new intent is distinct. An expired session must not silently resubmit.
- **UX-A**: Title each page with what the user wants to do in their own terms.

### Excel export

Test the application's XLSX export with small synthetic records. Keep codes like
`00123`, formula-like text and URLs literal. Keep negative quantities numeric.
Only the application supplies formulas. Unlock the cells staff need to edit
and protect the sheet. Verify application permissions separately.

From the directory containing this SKILL.md, run
`python -I -B scripts/check_xlsx_cells.py --help` for an example. Prepare
`spec.json` independently from the source, including expected rows in column
order. Run `python -I -B scripts/check_xlsx_cells.py spec.json saved.xlsx`.
Exit 0 means the requested checks passed, 1 reports mismatches by count,
and 2 means the input could not be checked. Confirm a deliberately wrong
export fails. Without expected rows, exact values and row counts are unchecked.

Verify date display and formula results in the receiving application. The
checker compares formula expressions. A correct expression can still have a
stale or missing cached result. Recalculate a copy and compare the result
with an independent calculation before using it in a report.

For two versions of the same workbook, make one pass validation and the other fail.
At the download button, check that the version and status are visible even after
horizontal scrolling. If both are downloadable, compare the suggested names and
save both in an empty test folder using create-only writes. Match each file to
its intended content and verify the originals are unchanged. A name collision
fails the check. Report link text, suggested names and actual saves separately.
Distinct names alone do not prove overwrite protection.

## Scope / Applies-To

| Field | Value |
|---|---|
| Package root | `docs/reference/agent_system_skills/packages/cvf-engineering-frontend-ui/` |
| Owner surface | ASSF package proposal evidence under AGSK-R3 and production scale-up evidence under ASCP-P4-P6 |
| Applies to | ACTIVE receipt-backed production package execution through CVF adapters after explicit request |
| Does not apply to | automatic invocation, full MCP server behavior, provider router mutation, public-sync, merge execution, commit authority, filesystem/browser authority, or downstream action authority |

## Invocation Boundary

| Field | Value |
|---|---|
| Allowed task classes | frontend-implementation, ui-review, visual-verification |
| Allowed roles | dispatcher, worker, reviewer |
| Allowed phases | INTAKE, DISPATCH_AUTHORING, WORKER_EXECUTION, REVIEWER_CLOSURE |
| Allowed surfaces | docs/reference/agent_system_skills/packages/cvf-engineering-frontend-ui/, registry entries, truth packets, review artifacts |
| Risk ceiling | R1 |
| Authority ceiling | bounded advisory package guidance; loading never authorizes commit, merge, provider routing, public, production action, filesystem, browser, or external actions |

## Inputs And Outputs

| Field | Value |
|---|---|
| Inputs | operator request or governed task context; source mirror file `.private_reference/source_mirrors/addyosmani__agent-skills/skills/frontend-ui-engineering/SKILL.md`; active CVF authority and allowed-scope boundaries |
| Outputs | bounded package guidance after explicit production executor request; risk trigger notes; recommended CVF owner-surface routing; receipt-backed source-truth trace for package use |
| Acceptance evidence | AGSK-R3 worker return; AGSK-R5 eligibility audit; SCPL-T2 selection profile coverage; ASCP-P4-P6 production scale-up completion; generated index checks; representative live proof |
| Trigger patterns | frontend ui, component design, layout implementation, user interface, production UI |

## Risk And Authority

| Field | Value |
|---|---|
| Risk class | R1 |
| Authority ceiling | bounded advisory package guidance only |
| Side effects | none from metadata or package-body loading; actions require separate governed authorization |
| Rollback | restore this package root and registry entry to pre-ASCP-P4-P6 PROPOSED state; remove matching truth packet; regenerate generated indexes |
| Safe stop | stop if ACTIVE source checks, receipt checks, provider diagnostics, or governed work-order authority are missing |
| Policy bindings | ASCP-P4-P6 permits explicit receipt-backed production execution only; no automatic invocation or action authority |

## Progressive Disclosure

| Stage | Accessible fields |
|---|---|
| Metadata selection | skillId, name, domain, purpose, triggerPatterns, riskCeiling, sourceArtifacts |
| Production dry-run | package body may be read only with explicit receipt-backed loader request |
| Production live proof | provider output may be consumed only as proof evidence with usage, policy, use-proof, and production execution receipts |

## Evidence And UAT

| Field | Value |
|---|---|
| Required evidence | AGSK-R3 worker return; AGSK-R5 runtime eligibility audit; SCPL-T2 selection guidance; ASCP-P4-P6 completion review; anatomy checker PASS; certified metadata admission checker PASS; truth packet checker PASS |
| UAT binding | PASSED for explicit receipt-backed production package execution |
| Validation hooks | ASSF anatomy checker; certified metadata admission checker; truth packet checker; package productionization pipeline checker; generated-index drift checker |
| Review evidence | docs/reviews/CVF_ASCP_P4_P6_REMAINING_PACKAGE_PRODUCTION_SCALE_UP_COMPLETION_2026-06-30.md |

## External Disposition

| Field | Value |
|---|---|
| External CLI/MCP disposition | IMPLEMENTED: bounded CLI/MCP envelope delegates to CVF production package executor |
| Adapter contract | docs/reference/agent_system_skills/CVF_ASSF_PRODUCTION_PACKAGE_SCALE_UP_STANDARD.md |
| Adapter evidence | docs/reviews/CVF_ASCP_P4_P6_REMAINING_PACKAGE_PRODUCTION_SCALE_UP_COMPLETION_2026-06-30.md |
| External mutation boundary | external CLI/MCP wrapper may return receipt-backed package execution envelopes only; no external mutation, daemon behavior, public API, provider routing, public-sync, commit, or merge authority is permitted |

## Agent Operation Trace Block

| Field | Evidence |
|---|---|
| Actor | Codex reviewer/closer |
| Provider or surface | local workspace plus representative Alibaba DashScope-compatible live model proof |
| Session or invocation | ASCP-P4-P6 package production scale-up, 2026-06-30 |
| Working directory | repository root |
| Command or tool surface | mechanical package source rewrite, generated indexes, dry-run smoke, live provider proof, governance gates |
| Target paths | `docs/reference/agent_system_skills/packages/cvf-engineering-frontend-ui/` |
| Allowed scope source | `docs/work_orders/CVF_AGENT_WORK_ORDER_ASCP_P4_P6_REMAINING_PACKAGE_PRODUCTION_SCALE_UP_2026-06-30.md` |
| Before status evidence | package root existed in PROPOSED state before ASCP-P4-P6 |
| After status evidence | package root exists in ACTIVE state with receipt-backed production execution boundary |
| Diff evidence | `git diff --name-status` before material commit |
| Approval boundary | ASCP-P4-P6 remaining-package production scale-up only |
| Claim boundary | ACTIVE package-root production evidence only; no automatic invocation or action authority |
| Agent type | reviewer/closer |
| Invocation ID | `ascp-p4-p6-package-cvf-engineering-frontend-ui-2026-06-30` |
| Expected manifest | `SKILL.md`; `skill.source.json`; `README.md`; registry entry; truth packet |
| Actual changed set | `SKILL.md`; `skill.source.json`; `README.md`; registry entry; truth packet |
| Manifest delta | MATCH |
| Deletion or rename disposition | N/A with reason: no deletion or rename |

## Epistemic Process Block

### Expected Result / Prediction

An ACTIVE ASSF package root should preserve useful upstream workflow discipline while keeping CVF authority, lifecycle, and runtime boundaries explicit.

### Evidence Comparison

The package cites the pinned upstream source mirror, AGSK-R3 package-root creation, AGSK-R5 eligibility audit, SCPL-T2 selection guidance, and ASCP-P4-P6 production scale-up evidence. The package is ACTIVE for explicit receipt-backed production execution only and does not claim automatic invocation, provider routing, public export, or action authority.

### Contradiction Or Gap Disposition

ASCP-P4-P6 resolves the prior UAT, certification, internal-disposition, truth-packet, and adapter-evidence gaps for this package. Full MCP server behavior, provider registry mutation, public export, and downstream action authority remain separate future work.

### Claim Update

The package claim is updated to CVF-owned ACTIVE production package evidence with receipt-backed execution only.

## Claim Boundary

This package root is an ACTIVE CVF adaptation sourced from the upstream `frontend-ui-engineering` skill at pinned commit `aba7c4e9695c363e65cb59effe926c7f1d1abe3d`. It may be opened only through CVF receipt-backed production package adapters under active governed work-order authority. It does not execute actions autonomously, trigger merges, mutate provider routing, publish public artifacts, or claim automatic invocation.

## Public Export Disposition

DEFERRED_PRIVATE_ONLY

Reason: this package root cites private source mirror, private provenance registry surfaces, and production package proof evidence. Public-safe publication requires separate redaction and public-sync authorization.
