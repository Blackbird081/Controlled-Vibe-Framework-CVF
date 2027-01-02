# CVF Positioning: what CVF is for and how it grows

Memory class: POINTER_RECORD

> Updated: 2027-01-02. Replaces the February 2026 positioning page. Git keeps the history.

**You know the work. The agent knows the craft. The decisions stay yours.**

CVF lets a person who does not code build professional-grade software they can rely on, with AI agents. You set the goal, scope, permissions, budget and stop conditions. You decide business trade-offs and accept the result. Agents choose technical methods within those limits, challenge assumptions with evidence, and raise risks you have not thought of. One lead agent owns delivery and verification. It may split the work, and it respects independent review.

CVF stays a governance framework. Serving people who do not code is how it is applied, not a new identity.

Tagline: *Controlled vibe coding. Safe and governable, with speed and cost in mind.*

## How people, agents and tools share the work

This principle applies to CVF Core, the workspace and every project built with CVF.

- **Tools** carry out tasks that follow a clear algorithm and produce results we can verify against data.
- **Agents** interpret the context, reason through exceptions and use judgment to decide what the evidence supports.
- **People** set the goals and limits and decide the important business trade-offs.

For example, a tool can compare order IDs to find duplicate submissions. An agent checks whether a retry or a separate purchase explains the match. The business owner decides when to hold an order for review.

When work recurs, aim to reduce effort or prevent a known error on the next comparable task while keeping the same safeguards. See the [collaboration rule](CVF_GOVERNED_WORK_LIFECYCLE_AND_DESIGN_CONTROL_STANDARD_2026-06-11.md#agent-continuation-and-action-readiness).

## Professional-grade: four questions the result must answer

1. Can a person finish the agreed job and verify the result against what they asked for?
2. After a break, can they see what is done, what is pending and what needs their decision, without rebuilding the work from memory?
3. After an interruption or a failed step, can they recover without losing confirmed work or repeating an external action?
4. Can they tell what was tested, what remains uncertain and how that affects their next decision?

The development team checks questions 1 to 3 itself, with synthetic data, on one normal case and one interrupted case. Example: stop after 11 of 15 orders are confirmed, reopen in a new session, and check which 11 are confirmed, which 4 remain, that the pending choice is still shown and that nothing is sent twice. A correct total can hide a wrong order. Question 4 is about the honesty of the handover. Technical checking is never handed to the user.

## Three layers

| Layer | Holds | Rule |
|---|---|---|
| Hard core | A short, closed list of actions an agent must never take, and the checks that protect it. The single list is being set in `CVF_WORKSPACE_RULES.md`; until then the existing binding rules apply | Applied without grading |
| Capability | Skills with substance, tools, shared domain knowledge, pinned outside sources | Kept at the nearest owner, judged by use in a real job |
| Procedure | Phases, records, receipts, form checks | Scaled to risk, kept only while it earns its place |

The layers describe how to sort work. They do not replace the current architecture.

## The lesson

It applies to building CVF and to building software with CVF.

1. **Value is what the person receives,** not the number of rules, packages or passing checks. A real run shows what worked under the conditions tested. Reuse evidence while its assumptions hold, and recheck what changed.
2. **One lead agent owns the whole job** from start to handover. Finishing pieces is not finishing the product.
3. **The hard list is short and closed.** Agents apply it and do not reason about which class a rule belongs to.
4. **The product belongs to the person.** Show early when there is a business choice worth weighing; correcting a sketch costs less than correcting a finished build. What a domain expert knows about their own users is design evidence. Personal preferences stay in the project.
5. **Procedure must earn its place.** Propose retiring a procedure when its risk is gone or covered more simply. Follow it until its owner changes it. Stronger models or fewer lines alone do not prove the risk is gone.
6. **Give each decision one authoritative home.** Keep essential instructions visible where people act, and check that every entry point leads to the same action. When two instructions conflict, look up the authoritative source and pause only the affected action.
7. **Learning ends as something an agent can use:** a decision or tool with a visible failure case. Separate defects, new requirements, domain constraints and preferences. Turn recurring defects into regression checks at the nearest responsible owner. Share only the reusable part, without one project's data.
8. **From any source take the working part,** not only the pattern. Every skill, from outside or from our own projects, passes the same screening at the level that receives it, including licence, pinned version and safe execution.
9. **Roles follow granted authority and environment,** not model names. An agent in the same workspace can be an independent reviewer. A remote research agent advises. The person gives direction, spending and external-effect decisions, not process.
10. **Treat suggestions as input. Act on clear decisions without asking again.** If a decision is missing, pause only the affected action and continue independent work. Plans stay short.
11. **CVF Core changes in CVF.** A project is a use case that tells CVF whether a change helped. It is not a step of CVF's plan.

## Where this is applied

For CVF Core and for every application built with it, ask the same question before starting and before handover: **What can the person now finish safely, and what evidence shows it?**

This page adds no rule, gate or registry. Binding rules stay in their owner files. Rewording the purpose on this page does not by itself change the CVF version; see `docs/VERSIONING.md`.
