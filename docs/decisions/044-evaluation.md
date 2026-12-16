# Decision 044 · Platform evaluation v1

16 December 2026 · Local tool · [Run and interpret the comparison](../../benchmarks/README.md#platform-evaluation-v1)

## Context

A test can establish that a workflow still completes while a change increases disclosure, interrupts more people or loses previously successful cases. Some studies replay fixed model outputs. A replay can test a changed filter but cannot establish that a different prompt improves reasoning.

## Component record

| Field | Definition |
|---|---|
| Name | Platform evaluation |
| Version | v1 |
| Responsibility | Run the registered unit and integration checks, validate recorded evidence and compare candidate behavior with an explicit reference under the same scoring rules. |
| Authority boundary | Use synthetic inputs and loopback tests. Fresh inference requires the local option. The runner has no authority to contact participants, invoke hosted models, promote a baseline, deploy or merge. |
| Performance indicator | Coverage of registered test files, rejected invalid comparisons and matched outcomes gained and lost. [EXP-052](../experiments/EXP-052.md) records the first self-check and policy comparison. |

## Decision

Keep the [inventory and comparator](../../scripts/evaluation.ts), [metric extraction](../../scripts/platform-scores.ts), [reference](../../benchmarks/platform-v1.json) and fixtures in Planetary. Code review can then inspect changes to the feature, evaluation and historical evidence together. The initial reference represents the local working tree. A source digest identifies it even when the checkout has uncommitted changes.

Use separate dimensions for results, intervention and disclosure. A lower cost cannot compensate for a failed authorization check. Surface overlapping gains and losses for human review. Pair the intended contributors reached by request index within each cohort. Never sum the overlapping cohorts or rank unrelated features by test counts.

Preserve prior reference files when adopting a new baseline. Compare both versions against the same case definitions and scoring rules before promotion. A method change needs evidence for the affected component, including fresh model calls when changing inference. Each new feature should identify a responsible component, a test group, a quality metric, a cost or failure measure, an evidence source and what the default run cannot measure.

## Alternatives and limits

A separate repository could eventually provide independent blind testing for multiple implementations. That requires an explicit release and compatibility process. The current benchmark repository is the [benchmarks directory](../../benchmarks/README.md) inside Planetary. Its published synthetic cases are regression evidence. Future generalization claims need held-out tasks. The runner does not create GitHub checks or change existing merge requirements. The machine running the evaluated checkout must trust its code.
