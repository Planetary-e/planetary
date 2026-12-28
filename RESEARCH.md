# Does Planetary help people cooperate?

**Device continuity.** Compare a [phone-owned project and a Mac-hosted project](docs/decisions/143-project-homes.md) on matched tasks. Disconnect the Mac, interrupt the viewer and change a project concurrently. Measure lost edits, duplicate execution, stale approvals, unapproved copies, recovery time and completion without another app. Report simulator actions separately from physical phone use.

**Product question.** Can people complete worthwhile work they would otherwise miss, or achieve equivalent quality with less coordination effort and acceptable demands on every participant? Start with the [shared goal comparison](docs/shared-goal.md). Count setup, supervision, reminders, rejected offers and recovery time. Record who benefited and who did extra work.

**Learning question.** On an unfamiliar challenge, which gains come from better task routing, corrected personal memory, a revised harness or experience with collaborators? Vary one factor at a time under matched conditions. Repeat after changing roles and rolling back the change. A successful introduction, a completed task and a transferable skill are three different observations.

## Testing executable knowledge

[EXP-163](docs/experiments/EXP-163.md) found one unsolicited filter in three ordinary professional conversations. It missed a withdrawal despite matching the first two new examples. Evaluate state changes and exceptions separately from initial correctness.

[EXP-161](docs/experiments/EXP-161.md) separates immediate answer quality, spontaneous offers and subsequent local execution. Four roles preserved all sixteen answers on small structured tasks at four times the call count.

[EXP-159](docs/experiments/EXP-159.md) measures actual discovery and reuse with Astra. Direct answers were more reliable. The verified filters handled new entries without inference.

[EXP-158](docs/experiments/EXP-158.md) separates discovery from executing a supplied view. Compare exact membership under changing criteria, including disabled execution and rollback with the same records.

Can a method learned through interaction reduce repeated inference and human effort while preserving quality on new work? Distinguish the effect of knowing a person from the effect of owning a tool.

- Predefine success, harmful errors, stop conditions and cost limits. Use ten varied synthetic projects for experience. Reserve an unseen eleventh challenge with new names, changed constraints and an ambiguous case. Repeat with independent sets before generalizing.
- Compare ordinary manual coordination, inference alone, inference with authorized memory and procedures, and the same setup with executable tools. Match opportunities to ask, evidence access, deadlines and budgets. Hold model and settings fixed across AI arms. Label scripts as proxies and reserve human claims for observed human work.
- Disable the tool while preserving the same memories, then separately compare fresh and experienced relationships. Verify rollback after restart. Separate gaining missing evidence from processing identical evidence. Test whether a second isolated node can use a reviewed blank method without inheriting the first node's knowledge or permissions.
- Measure correctness, attribution, exceptions, missed obligations, unwanted outreach, participant time, latency, calls, tokens, total cost, privacy failures, maintenance and retirement. Include development and validation costs when estimating how many uses justify the tool. Report failures, allowance cutoffs and incomplete comparisons.
- Check whether a guest completes the task without joining or needing help. Track repeat use only with consent. Enrollment cannot substitute for participant benefit. Prefer manual coordination when it achieves the same result more simply.

[The design note](docs/crystallization.md) describes the hypothesis. [Alpha 9 learning](docs/alpha-9-learning.md) provides a starting point for controlling experience. Existing advice trials do not establish executable learning.

## Two kinds of evaluation

**Existing benchmarks.** Select coding and reasoning tasks with reproducible evaluation. Follow each benchmark's rules. Report human-assisted results separately from autonomous runs.

**Field challenges.** Start with an evidence-backed release decision. Expand to goals spanning several weeks that require local knowledge and human action. Specify the expected outcome, verifier and resources before starting.

## Minimum comparisons

| Comparison | What it estimates |
|---|---|
| Frontier model versus personal agent using the same model | Value of node memory, methods and tools |
| Personal agent versus several autonomous agents | Value of access to complementary capabilities |
| Human team, manually coordinated AI-assisted team and team using Planetary | Contribution of AI and additional value of Planetary coordination |
| Same network with individual memory and relationships independently enabled or disabled | Gains from nodes, prior relationships or their combination |

## Method and decision

Hold back unseen cases, alternate which team starts and keep versions and budgets comparable. Use blind assessment where possible. Record failed attempts and distinguish human experience from what agents retain.

**Primary metric.** Proportion of new challenges meeting predefined criteria within budget. Report human hours, elapsed time, inference cost, errors, collaborator diversity and unauthorized disclosures alongside it.

**Proposed decision rule.** Use the first cycle to estimate variability. Set an improvement threshold before testing held-out cases. Expand if gains replicate or quality holds with less effort. An unauthorized disclosure suspends the affected route pending correction and retesting.

## Quality when switching inference

Test each proposed replacement on the same unfamiliar objectives, with the same authorized starting information, tools, communication opportunities and approval rules. Freeze success criteria and budgets first. Blind reviewers to the configuration, repeat the comparison and report paired gains and losses. Measure evidence obtained, requests, errors, human effort, elapsed time, cost and disclosure separately.

For a claim of equivalent quality, require every previously usable outcome to remain usable and every permission boundary to hold. A faster response, lower cost or a gain elsewhere cannot compensate for a lost outcome. A clean small sample warrants replication. [EXP-134](docs/experiments/EXP-134.md) shows why checklist scores alone can mislead. The [independence test](docs/decisions/112-sovereign-core.md#acceptance-test-for-independence) asks a different question about what people can still do without inference.

## Falsifiable hypotheses

1. A correction changes the method and improves performance on different cases. Investigate memorization if gains occur only on the original example.
2. A prior relationship lowers coordination costs while maintaining quality. Reconsider attribution if gains disappear after matching human minutes.
3. More frequent and ambitious challenges may accelerate skill acquisition. Compare groups with equal total time and measure initial difficulty, diversity and attrition. Frequency alone cannot establish causation.
4. A team can achieve outcomes beyond what any member achieved individually. Compare with the best simple combination of independent responses before attributing gains to interaction.

[EXP-001](docs/experiments/EXP-001.md) remains an engineering reference. [EXP-057](docs/experiments/EXP-057.md) illustrates why the distinction matters. Relationship history matched the simulated manual desk on 46 of 80 feasible cases. Actual human effort remains unknown. Distributed inference research can proceed independently.
