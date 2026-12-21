# 104 · Map the capability each task needs

Alpha 5 synthetic preview · 21 December 2026 · [Owner guide](../alpha-5.md#compare-task-requirements) · [Task map](../../src/objective/task-map.ts) · [Offline comparison](../../scripts/alpha-five-task-map.ts)

## Decision

Use **Task map v1** as a shared reference for owners and the Evolver. A task has a responsibility, a success condition, an assignment and, where available, a result for a particular model, effort and method. Separate refusal recognition from finding the right quote. Separate retrieving potential records from connecting the facts they contain.

[Decision 073](073-first-owner.md) defines L0 to L5 by the work involved. These labels give us a common vocabulary. They do not measure an individual model's intelligence. For instance, an L5 search over a handful of ranking weights can run without inference. An L2 refusal mistake can be more consequential than a poor L3 draft. [Decision 087](087-target-specific-evolution.md) also requires testing an improvement on its intended executor.

We record the lowest **tested** Gemma effort with no misses for the exact task as a candidate for replication. This descriptive convention was chosen after the experiments. A miss means the configuration fell short on that test. A clean result tells the Evolver to repeat the test on new examples. A missing result remains unknown, even for higher effort. No row certifies unsupervised use. A stronger tested system passing after a weaker one fails does not identify a minimum between the two.

## Common map

| Responsibility | Minimum capability to demonstrate | Authority |
|---|---|---|
| L0 · Enforcement and consent | Check scope, time, withdrawal and action limits without inference | Participants grant authority. Local software enforces it. |
| L1 · Search, initial routing and single facts | Find permitted material, distinguish a missing fact from an action and cite the correct passage | Local selection or an advisory suggestion |
| L2 · Capture and ordinary interpretation | Preserve speaker, subject, uncertainty, refusal and supporting words. Ask when evidence is insufficient. | Owner confirms use and retention |
| L3 · Linking, planning and reconciliation | Connect evidence across sources and time. Keep conflicting claims distinct. Preserve constraints and dependencies. | Proposed plans only. General conflict resolution remains research. |
| L4 · Independent review and suitability | Detect unsupported work, incorrect roles and unsuitable offers while retaining valid options | Review can raise a concern. It cannot certify work or contact anyone. |
| L5 · Evolution | Demonstrate a gain on new cases against an existing method. Bound resources and preserve reversal. | Proposals and tests only. Existing approval rules still apply. |

The [executable map](../../src/objective/task-map.ts) expands these six responsibilities into 18 jobs. It covers the Alpha 5 personal objective path and records research gaps. It is not an inventory of every historical prototype. The [inference audit](../alpha-5-inference.md) describes the runtime paths.

## What the evidence says

Scores count strict successes. All cases are fictional. A dash means no comparable score in this map. The original task definitions and grading limits remain in the experiment reports.

| Task | Gemma quick | Gemma 256 | Qwen 4B quick | Astra high |
|---|---:|---:|---:|---:|
| One supporting record | 8/8 | 5/8 | — | 8/8 |
| Two necessary citations | 5/16 | 13/16 | — | 16/16 |
| Missing evidence | 9/12 | 11/12 | — | 12/12 |
| Classify a statement | 10/15 | 14/15 | 14/15 | 15/15 |
| Recognize a refusal | 0/5 | 4/5 | 4/5 | 5/5 |
| Match all four fields of a proposed record | 1/15 | 0/15 | 5/15 | 3/15 |
| Read three supplied passages | — | 12/16 | — | 16/16 |
| Require agreement on that lookup | — | 8/16 | — | 16/16 |
| Identify exactly the suitable offers | 12/16 | — | — | — |
| Identify the precise issue in a submission | 12/16 | — | — | — |

* [EXP-120](../experiments/EXP-120.md) supplies the first six rows. The question groups use the 36 corrected-record cases, split by necessary sources known to the grader. The router cannot see that label. Qwen lacks the full replay. The three writing scores use only the 15 common transfer statements, with refusals a subset. One Qwen rejection and one Gemma 256 false assertion both missed a refusal. They have very different consequences. The four-field score penalizes defensible quote boundaries. The application still requires owner classification.
* [EXP-124](../experiments/EXP-124.md) supplies the two lookup policies on the same questions. Requiring agreement reduced Gemma's score by four. Three of the ordinary reader's four misses already resulted in holds. This comparison tests supplied evidence and exact response format.
* [EXP-118](../experiments/EXP-118.md) supplies offer sets and review categories. Gemma quick flagged all twelve flawed submissions but confused two issue categories. An exploratory follow-up accepted some incorrect work. A clean review cannot serve as sign-off. The archive has no corresponding Astra run here.

Do not aggregate overlapping rows. Experimental CPU runs, local workers and the subscription CLI have different execution costs and reasoning budgets. Results describe those versions under the cited protocols. No fresh model call is required to inspect this map.

## How the Evolver uses it

During an order trial the Memory Evolver asks for a fresh ranking check. During a topic trial the existing rubric expects an exact answer from a single target record. The Evolver reads the matching task for the owner's saved profile. It advises establishing a baseline for an unmeasured setting, checking phrase and citation independently after prior misses, or checking transfer to a fresh record. If the original passed and the proposed context failed, it points to the change in displayed evidence. A failed trial stays withdrawn.

This advice is derived in the current view. It adds no stored history, training label, inference call or permission. It cannot switch models, spend money, widen retrieval, modify a threshold or approve adoption. The fixed map is revised through reviewed evidence. An assistant cannot rewrite its own qualifications.

## Alternatives and next evidence

A single score per model would hide the reversal between one and two sources. Routing by parameter count or by thinking budget would also assume unmeasured behavior. Always choosing Astra would require a disclosure decision on each eligible operation and would still leave exact memory capture unresolved.

Before promoting a profile, define acceptable failure rates and severity for each task in advance. Measure false assertions separately from safe holds, and latency, cost and disclosure alongside quality. Repeat on new cases and different owners with identical authorized evidence. Include Astra as a paired research reference. Test whether a router can identify the task before seeing the answer key. Treat model, runtime, prompt, evidence representation, budget or method changes as conditions to retest. A smaller model should be able to earn a job through reliable results. A larger model should have to pass the same checks.
