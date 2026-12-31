# CVF Project Development Application Standard

Memory class: FULL_RECORD
Status: ACTIVE_STANDARD
docType: reference
Date: 2026-11-01
Text Encoding Exception: the Vietnamese currency word is quoted as the owner sees it on screen.

EPISTEMIC_PROCESS_NA_WITH_REASON: normative application and discovery contract;
source delivery and verification evidence belong to the development application learning.

## Purpose

Translate inherited CVF rules into the decisions made while building a particular
tool. Inheritance supplies the common baseline; project requirements determine
how the team applies it. This extends existing lifecycle and milestone owners,
without adding a phase, approval ceremony or parallel task registry.

## Scope / Owner

Applies to new projects and authorized development of existing projects. The
maintainer/orchestrator owns the mapping; the implementation actor uses it and
the code reviewer evaluates its relevance and evidence. Product runtime roles
are not automatically development reviewers. The operator owns business choices.

Authority remains with the existing lifecycle/design-control standard and
product milestone coverage contract. A local application may strengthen or
specialize inherited rules; it cannot silently weaken them or reopen held work.
It may add a wait for the owner or another person only by citing the owner's
words that ask for it; otherwise the team resolves the matter itself. Waits
that CVF already requires for business, scope, cost, permitted data, release or
real-world effects stay.

## Project Development Application

Common baseline, project-specific controls, task evidence: keep these three
layers connected in the existing design, roadmap, adoption record or task brief.
Use a short paragraph for a small task; use a table when several risks differ.
Do not create a new file per feature or copy the full CVF rulebook into a project.

| Layer | Required content | Accountable role |
|---|---|---|
| Common baseline | Applicable CVF authority/version, scope and risk, native reuse, evidence-based review, internal acceptance, continuation and learning duties | Maintainer |
| Project-specific controls | Requirement/milestone source, concrete failure to prevent, affected development action, expected result and proportionate test/review | Maintainer with domain input where needed |
| Task evidence | Selected criteria, scope/owner, relevant controls, actual result and version, unresolved remainder and next justified action | Implementer and code reviewer |

For each material project-specific row identify: source criterion; common rule;
concrete development control; trigger and owner; verification/evidence; current
status or unknown. A path to AGENTS alone is not an application. A row headed
"tests pass" without a user outcome is insufficient product acceptance.
Record exceptions with reason, owner and dependent action held; do not invent
domain rules, business consent or results absent from the project sources.

## Proactive New-Project Protocol

1. On first authorized work in an unfamiliar/new project, read its instructions,
   requirements and current roadmap/design/continuity progressively. Locate its
   existing application record before writing another. Folder discovery alone
   is not permission to alter an unrelated or parked project.
2. Resolve the project-pinned Core baseline. If a workspace rule pack is active,
   read `CVF_RULE_PACKS/ACTIVE_RULE_PACK.json`, then its named manifest and the
   `project-development-application-standard` artifact. Record this supplemental
   source/version separately; do not silently replace the project's Core pin.
   If absent, use this standard in the pinned Core when available. If neither
   source exists, report the missing application guidance and use available
   authorized baseline rules; do not claim that the new standard was inherited.
3. During INTAKE/DESIGN, derive common and project-specific controls from the
   clarified requirements and known milestone risks. Prepare the mapping
   proactively before dependent BUILD. A full roadmap is not a prerequisite to
   intake or independent work. Ask only for material unresolved business choices;
   resolve ordinary technical details and required QA within existing authority.
4. Before execution, reference only the rows relevant to the selected task.
   Reconcile milestone contribution, native capabilities already available,
   scope, acceptance and remaining work. Missing necessary acceptance holds the
   dependent action, not all work. Existing SPEC/WORK_ORDER requirements still apply.
5. At review, compare evidence with those rows and usable output. Preserve valid
   prior evidence, report meaningful gaps, and distinguish task completion from
   milestone/product completion. Refresh the mapping when requirements, risk,
   architecture, provider support assumptions or milestone scope change.

For an existing project, apply at its next authorized development boundary.
Preserve its vocabulary, approvals and historical evidence. Do not upgrade its
kit, rewrite locked acceptance or activate runtime controls just to adopt this rule.

## Small Low-Risk First Preview

Do not hold at INTAKE if the request, or the part remaining after excluded effects, is R0 or R1 under Risk Classification, crosses no Governance Latency and Approval Continuity boundary, creates files only inside this project, and edits or deletes no existing file except project records and files this preview created. A requested repair of an existing program follows Owner-Requested Repair below. The preview uses only sample data, data the owner types, or the project's existing local data as described below; makes no network or provider call, sends, publishes or deploys nothing, connects to no account or live system, moves no money, stores no secret data and no real personal or payment data other than the result the owner asked for, reads nothing outside the project, installs nothing on the machine, accesses no device, location or other program, and has one finite locally openable result. Do not build or imitate an excluded effect; name it and why in the handoff. If nothing useful remains, build nothing and ask the owner.

When the request is about data already in this project, the first program runs on that data, on this machine. This does not by itself make the work R2, does not make it dependent BUILD and does not wait for an activation review. All of these hold:

- No hold, tranche or work order of this project covers the work or the data. This preview's own record does not count, and neither does a note that holds the work only because setup or activation is not reviewed.
- The Core folder matches the manifest pin and is clean, and the installed gate files are unchanged. The states listed under Owner-Requested Repair as not holding a repair do not hold this work either.
- First check the program on sample data. Then run it on the owner's data and hand over that real result.
- The program only reads the owner's data files and writes the new result the owner asked for inside this project. If a file with the result's name already exists and this preview did not create it, ask first. Compare the data files before and after; they stay unchanged.
- Nothing is sent, and data and results are never copied outside the project. Do not add the data or the results to git and do not quote people's details in project records. Passwords, keys and other secrets stay excluded.

If a condition fails, do the part that is still allowed and name the one step that lets the rest go ahead. Do not tell the owner to hold back a result, or to find a technical reviewer, only because project setup is not reviewed.

Before building, check whether a missing business decision would change the amounts, rights or duties the result gives people, such as what a worker is paid. Write each amount as a calculation over the inputs the owner named; a rate that could count per item or per whole order, or a named quantity, rate or amount that no calculation uses, is such a decision. If so, end the turn with that one question first. Give the realistic options with a small worked example, recommend one with the reason and invite another answer. Build after the owner answers. Every other gap gets an interim default.

Use one first-preview record under `docs/specs/`. Include the owner's words, assumptions, up to three questions with interim defaults, visible checks, files, what was and was not run or viewed, and skill lookup result including no match. Build, verify and hand over in the owner's language with those questions. Every hand-over message, including one after a revision, says how to open and use the result. The hand-over message itself summarises the approach and the worked example and says what was not run or viewed; an English record alone does not count. Mention CVF setup or activation state to the owner only when the owner must act, in plain words with the one step to take. When an input changes, recalculate or clear the old result, so an outdated amount never stays beside new inputs. Record INTAKE, DESIGN, SPEC with one worked example, and WORK_ORDER in that first-preview record before building. When the owner changes a decision, write it in that record before changing the product. Add the results afterwards. Do not register it in `activeWorkOrders` or open a tranche. It needs no `docs/milestone-coverage-authority.json`, tranche closure or handoff acknowledgment. Once verified, commit locally by naming only this work's files. Leave out data, results, anything the owner staged and any file with changes this work did not make. If the project has no git repository, skip the commit. Push or send only on the owner's word.

With Core path, origin and HEAD matching the manifest and a clean tree, the preview WORK_ORDER covers index search and advisory reading of an explicitly selected ACTIVE skill via the receipt-backed loader. Choose a package as under Find skills in the project `AGENTS.md`. If one fits, run `python "<core>/governance/compat/run_assf_runtime_package_loader.py" --skill-id <id> --include-instruction-bodies --json`, read `instructionBody` and keep the receipt. Read linked package examples in place; to try one, copy it with its licence into the project.

When the owner types amounts or quantities into the program, never silently read one as another. Check the typed text itself; a browser `type="number"` box can change or drop it first.

- Money in whole units, such as đồng, and whole counts: accept digits alone, or one to three digits followed by groups of exactly three, with the same dot or comma throughout. So `285.500`, `285,500` and `285500` are the same, and `1.000.000` is one million. Ignore spaces at the ends and a currency sign after the number. Any other form, such as `285,5`, `285.50`, `285k` or `1.000,50`, gets a plain message showing how to type it, and no result.
- In đồng, a nonzero amount under 1.000, or under a hundredth of the amounts the owner gave for that box, probably lacks its thousands. The page asks, for example "285 đồng or 285.000 đồng?", and gives no result until the owner picks one. Skip this when the owner's own amounts are that small.
- A box that takes decimals, such as cubic metres or dollars with cents, accepts a dot or a comma, so `2,5` and `2.5` are the same. `2,500` could mean either, so the page shows both readings and gives no result until the owner picks one. `0,125`, `1.000,50` and `1.000.000` have only one reading; accept them.

Before handing over, type the forms that apply into the program and try the page's questions. Tell the owner in one line how to type amounts. In a repair, this covers the boxes the repair touches; report any other box that misreads an amount.

The request permits project-local code creation and execution for this preview despite generic handoff defaults. A handoff specification that only carries a generic default against running code does not withdraw this permission. Honor R2+, explicit preview denials and specific reasons against execution. Resume the full chain if conditions change or work extends beyond revisions of this result.

## Owner-Requested Repair

When the owner asks to fix a fault in this project's own program, make the repair if all of these hold, even when activation is not reviewed yet:

- The repair is R0 or R1 and crosses no Governance Latency and Approval Continuity boundary. The effects excluded from the first preview above stay excluded. Running the program here on the project's existing local data is allowed and does not by itself make the repair R2. First read what the program writes or sends. If a run would change data, use a temporary copy inside this project, keep it out of git and remove it afterwards. Do not run a part that sends anything. Leave data files unchanged and never copy them outside the project.
- Each program file to change is committed in git with its content from before the first edit. If one has uncommitted changes that this repair did not make, leave it unchanged and ask the owner first. Edit files, do not delete them.
- No tranche, work order, hold or enrolled repair history of this project covers the fault or the files to change. If one does, follow that record and its rules.
- The Core folder matches the manifest pin and is clean, and the installed gate files are unchanged.

This repair is not dependent BUILD and not an implementation dispatch. The first-preview rules above on the one record, the question before building, permission to run code, no tranche or `activeWorkOrders` entry, and the local commit apply to it too.

These do not hold it: unreviewed activation, no Core remote, a remote that cannot be reached, a pin the doctor therefore cannot confirm, a doctor FAIL caused only by these, no `docs/milestone-coverage-authority.json`, or a skill package's own limit on repair. A Core origin other than the manifest's, or history known to have diverged, still holds it.

An earlier edit made outside governed work, by the owner, someone they know or an agent they asked, is not a failed repair tranche, so Repair Convergence Admission does not apply to it. Work that should have had a tranche record still counts.

1. Run the program and see the fault the owner reported.
2. Before the first edit, write in the project's record the full cause and, after an earlier attempt, why that attempt missed it.
3. Fix the cause. Rerun the same case and one neighbouring result.
4. The hand-over follows the first-preview rules above. It also says what was wrong, how to run the result and whose figures changed, and names the person any incomplete amount belongs to. Report any other fault found that changes an amount.

If a condition fails, change no program file. Tell the owner in plain words what is wrong and the one step that lets the repair go ahead.

## Native Capability And Product Boundary

Evaluate provider/host native capabilities and skills before proposing custom
adapters. Record only the missing development support that needs CVF work.
Developing a tool and governing its later use are distinct: absence of embedded
CVF code, hooks or a runtime engine does not establish weak development control.
Domain acceptance can still require package, integration or realistic workflow
checks; ordinary source unit tests do not substitute for those checks.

## Enforcement / Verification

The existing instruction-carrier checker protects the Core and downstream
template routing literals at the existing autorun entrypoint. Rule-pack sync
delivers the source and a create-if-missing workspace AGENTS entrypoint. Existing
custom entrypoints require deliberate merge; sync must not overwrite them.
The maintainer verifies the mapping and relevant evidence during normal review.

## Claim Boundary

Carrier checks and file hashes prove routing/delivery, not agent comprehension,
automatic host loading, universal enforcement or product readiness. Folder
arrival installs no watcher/daemon. Tests asserting CVF governs AI behavior
require the existing real provider proof; static checks must be labeled static.

## Related Artifacts

- `docs/reference/CVF_GOVERNED_WORK_LIFECYCLE_AND_DESIGN_CONTROL_STANDARD_2026-06-11.md`
- `docs/reference/CVF_PRODUCT_MILESTONE_COVERAGE_CONTRACT_2026-10-23.md`
- `docs/reference/downstream_gate_profile/CVF_PROJECT_LEARNING_LOOP_STANDARD.md`
- `docs/reference/CVF_WORKSPACE_RULES.md`
