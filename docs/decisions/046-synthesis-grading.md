# Decision 046 · Independent semantic grading for synthesis

16 December 2026 · Local evaluation only · [EXP-054](../experiments/EXP-054.md)

## Context

The [component evaluation](045-intelligence-evaluation.md) asks for a single leading label. A reply can begin by rejecting the right option. Conversely, a correct recommendation can begin with a verb. A mention anywhere in the answer is also insufficient evidence of endorsement.

## Decision

**Synthesis grader v1** is an evaluation process. Its input is one English proposal about labeled options. It may return A, B, C, an explicit finding that no option is feasible (X), or unresolved (?). It cannot call tools, authorize work, change the proposal, release a response, contact a participant, store owner data or train the assistant. Report incorrect awards, missed valid answers and unresolved decisions alongside paired changes in task scores.

1. The [reader](../../scripts/synthesis/grader.ts) uses deterministic language rules to distinguish selections and joint claims from rejected labels, conditions, disputes and withdrawals. It has no access to the correct choice, criteria, evidence, model identity or prior decisions. A [second pass](../../scripts/synthesis/objects.ts) handles direct commands with a short object name and an unambiguous label. It runs only for an unresolved reading, rechecks exclusions and can still withhold credit. The reader makes no claim to evaluate arbitrary prose.
2. The scoring program independently calculates the intersection of the approved lists. It compares both the new reading and the original leading-label reading with that same answer. An unresolved reading counts as a miss, including on an impossible task. Label mentions stay diagnostic.
3. A separate [local observer](../../scripts/synthesis/observer.ts) sees only the proposal, once as written and once with cyclically renamed labels. Decode the second result in the original alphabet. Record disagreement. A stable A, B or C can corroborate an independent reading. The observer groups uncommitted and infeasible replies together. It cannot certify X or turn a miss into a success. It uses the same Qwen weights as the generator in a fresh process. Agreement is not independent human validation.
4. Keep both prior reference files intact. Version this workload separately. Compare the reader with labels fixed on fictional proposals, and compare the two scoring rules on identical newly generated proposals. Never reclassify a repeated case as unseen.

## Alternatives and consequences

Using the generator as the sole judge risks repeating its assumptions. Giving the grader the answer or the lists lets it solve the underlying problem without reading the proposal. Removing the earlier metric would hide failures to follow the requested format. Keeping the measures separate preserves that information.

The reader can still miss a paraphrase or overlook an implicit contradiction. Use it for diagnostics only. Review disputed results before drawing conclusions. A change to this evaluation cannot weaken an approval, cancellation or expiry check. Revisit the design with blinded independent human annotations, multilingual responses or tasks that require a graded plan instead of a single choice.
