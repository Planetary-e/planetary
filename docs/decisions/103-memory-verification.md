# 103 · Require agreement before showing an excerpt on request

Alpha 5 synthetic preview · 21 December 2026 · [Owner guide](../alpha-5.md#look-up-a-fact-in-memory) · [Evaluation](../experiments/EXP-124.md)

## Context

A copied amount with a correct citation might be a price quote when the owner asked about a payment. [Heading capture](102-memory-capture.md) helped identify records while losing a correct abstention. More retrieval alone cannot establish support.

## Decision

**Memory lookup v4** adds an experimental option for a second local reading. The same assigned memory engine starts a separate worker only after the first response passes the ordinary citation and literal checks. Both receive the identical owner-approved question and numbered evidence. The second prompt asks the reader to look for counterevidence and reconstruct the answer. It has no access to the first response. The two prompts share weights and can repeat a mistake.

The application releases the excerpt only if the second response passes the same checks and matches the exact text and ordered citations. A mismatch or invalid reconstruction yields a temporary hold. Runtime failure, cancellation and expiry fail the operation. Neither worker can change the evidence, select a provider, endorse a claim, affect permissions or contact anyone. The first reader's existing rule for withdrawing an unsafe topic method still applies. Disagreement alone supplies no training label and cannot retire or activate a method.

Both calls share the original two-minute operation limit. Only completed operations commit usage to the workspace. A failed operation may consume local compute without advancing the counter. Each new lookup starts with verification off. The check applies to memory lookups only. Project plans, exports and accepted deliverables receive no implied certification.

## Alternatives and review

The single reading stays the default. Showing the candidate to a judge risks anchoring, and a looser string comparison can silently discard a unit, restriction or negation. A second reading can suppress correct wording variants and increases latency. Keep the records available for direct inspection. The owner can re-run a normal lookup separately.

Astra is a paired research reference on pinned synthetic cases only. An owner never needs a subscription to use this feature. A better result with an external reader cannot authorize sending personal evidence to it.

Revisit after a fresh comparison with a one-pass counterevidence prompt and independently graded support for the exact proposition, including same-source errors. Track unsafe releases, false holds, correct clarifications, valid excerpts and added calls. Exact agreement is an observable consistency property. It cannot certify truth or distinguish independently verified facts from reports.
