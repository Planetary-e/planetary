# How we will tell whether the network learns

**Main question.** With the same model and comparable resources, does the network solve a new challenge better because of what its members and their relationships learned from earlier challenges?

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

## Falsifiable hypotheses

1. A correction changes the method and improves performance on different cases. Investigate memorization if gains occur only on the original example.
2. A prior relationship lowers coordination costs while maintaining quality. Reconsider attribution if gains disappear after matching human minutes.
3. More frequent and ambitious challenges may accelerate skill acquisition. Compare groups with equal total time and measure initial difficulty, diversity and attrition. Frequency alone cannot establish causation.
4. A team can achieve outcomes beyond what any member achieved individually. Compare with the best simple combination of independent responses before attributing gains to interaction.

Start with [EXP-001](docs/experiments/EXP-001.md). Distributed inference research can proceed independently.
