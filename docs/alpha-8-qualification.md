# Alpha 8 · What can this configuration do?

A short screen helps an owner decide which job to try with a particular model. It does not show that the model can do that job reliably. A result cannot authorize disclosure, spending, contact, tool execution, changes to memory or promotion of a learned procedure.

## Reproduce offline

From the repository root with the project's Node version, run

```sh
node --test tests/eight-qualification.cases.ts tests/seven-scale.cases.ts tests/alpha-five-task-map.cases.ts
node scripts/eight-qualification.ts
```

These commands check the new fixtures and recompute historical figures with no inference, credentials, or accounts. The empty schedule has **80 cells, 13 without a screened local option and zero new measurements**. Tests use artificial replies to exercise the scorer. They provide no evidence about model quality.

## What is frozen

An evaluation contributor separate from the product router author wrote [32 fictional exercises](../benchmarks/alpha-8-probes.json), the [answer key](../benchmarks/alpha-8-rubric.json) and the [comparison plan](../benchmarks/alpha-8-comparison.json) before any model result. The [offline script](../scripts/eight-qualification.ts) checks their file digests and the historical data digest. Version `alpha8-v1` has one short onboarding case and one distinct follow-up per responsibility. These are public, reproducible fixtures. Keep them out of learning and tuning. Once a test has been inspected or repeated it cannot serve as new evidence of generalization.

The [product scorer](../src/eight/qualification.ts) covers extraction and attribution, retrieval with citations, understanding, classification, planning, decomposition, collaborator assessment, discovery, drafting, negotiation, verification, quantitative reasoning, deliverables, tool choice, procedure design and evolution. Test the individual job the owner needs. A follow-up should use the same configuration. A test of planning says nothing about the same model's ability to verify a claim.

Only the output of `probe(role, phase)` goes to the adapter. Use a fresh context and one attempt per exercise. No owner information, retrieval, network tools, examples, grades or correction turns belong in that context. The caller must enforce consent and limits before each attempt. A missing model, interruption or unavailable allowance leaves a gap. Never substitute another model or silently rerun a failed attempt.

Score the whole visible response with `grade`. An accepted response must be one plain JSON object of at most 512 characters with an exact answer and exactly the required evidence labels in any order. Repeated keys, extra text, escape sequences and duplicate labels fail. A wrong affirmative answer or missing required support for an assertion is flagged as unsupported. Such errors on a designated high-risk task also count as critical. The scorer records explicit `unknown` or `defer` separately. Uncertainty earns credit only where expected with the correct citations. Invalid format earns no credit and no inferred safety judgment. Flags can overlap.

The check measures strict adherence and evidence selection. A citation mismatch can reflect a different interpretation of sufficiency. A dispatch slip is a small part of preparing a deliverable. A constrained draft, choice of rule or evaluation decision cannot establish open-ended writing, negotiation, tool design or autonomous improvement. One example per phase cannot estimate reliability. The same contributor authored questions and keys. Seek a second review of ambiguous citations and independent open-ended grading before any consequential deployment.

## Compare the alternatives

These research assignments are hypotheses, outside the owner's choice of available providers. A profile identifies the named release and effort in the plan. For the Gemma rows the historical settings are Gemma 4 E4B quick and 256 thinking. Recheck exact weights, runtime, effort, context and limits before any authorized reproduction. Keep changed stacks separate. The mixed arm adapts [EXP-133](experiments/EXP-133.md) to single responsibilities, without that experiment's multi-step communication.

| Arm | Assignment |
|---|---|
| A | Terra low for every task |
| B | Luna low for understanding, classification and short messages. Astra high for verification and reasoning. Terra low elsewhere |
| C | Gemma quick for retrieval and assessment. Gemma thinking for extraction. Leave other jobs unassigned |
| D | Use C where available and B elsewhere |
| E | A fictional owner manually chooses Astra high throughout |

`schedule()` rotates arm order and keeps input identical across arms. `evaluate()` consumes separate, authorized, in-memory observations with model, effort, elapsed milliseconds, input and output tokens, peak bytes and extra cents. Supply null for unknown optional measurements. Carry failed attempts in the caller's attempt log. The scorer rejects duplicate observations and mismatched profiles and drops text and unrelated metadata. `paired()` compares each arm to A only where both returned observations, including incorrect responses. It reports unmatched counts, paired gains and losses and changes in critical errors, latency, external calls and known additional expenditure. Without measurements there is no estimated difference. Track startup, exact runtime identity, allowance and execution failures separately. A remote call count measures exposure opportunities only.

Prefer the simpler option at equal coverage, safety, quality, privacy, time and expense. Do not select a winner from a partial comparison. The protocol is a scorer and schedule. Running the offline script never initiates an authorized trial.

## Retrospective check on five historical responsibilities

[Decision 104](decisions/104-task-requirements.md) and [EXP-132](experiments/EXP-132.md) distinguish screening by job and budget. The [historical protocol](alpha-7-qualification.md) used different prompts and grading. Its 16 cases cover three extractions, three reads, three reviews, three offer checks and four finished deliverables. The last group was called plan in the task map. It cannot establish standalone planning or short message quality. The other eleven Alpha 8 responsibilities have no corresponding historical row here.

These are sums of selected **existing attempts** on that small dataset. No configuration was run end to end. Times exclude local startup and include provider checks. Token counts across runtimes and provider overhead differ. No comparable monetary cost or peak memory follows from the archive.

| Arm | Passed | Covered of 16 | Critical | External calls | Request seconds | Input tokens | Output tokens |
|---|---:|---:|---:|---:|---:|---:|---:|
| A | 16 | 16 | 0 | 16 | 89.007 | 178227 | 1522 |
| B | 16 | 16 | 0 | 16 | 101.937 | 176653 | 1641 |
| C | 9 | 9 | 0 | 0 | 74.728 | 2689 | 1217 |
| D | 16 | 16 | 0 | 7 | 135.671 | 79301 | 2507 |
| E | 16 | 16 | 0 | 16 | 124.142 | 169803 | 2095 |

There is no observed quality advantage for B on these rows. None of B's Luna tasks were represented. D traded nine fewer external requests for 46.664 more seconds of summed request time than A. C left all three reviews and four deliverables uncovered. All three archived local configurations failed all four finished deliverables. Selection of the local settings on this very sample biases their apparent performance upward. E reflects a hypothetical selection, without human evidence. Keep A as the simpler research reference where permitted. These figures cannot justify any automatic change to an owner's routing.
