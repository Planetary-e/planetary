# 057 · Test a dense community before recruiting residents

18 December 2026 · Simulation only · [Study](../experiments/EXP-069.md) · [Run instructions](../../benchmarks/README.md#community-simulation)

## Decision

**Community simulation v1** is an evaluation process for Alpha 1. Its responsibility is to measure whether a synthetic resident reaches a goal when demand competes for local volunteers. It cannot change anyone’s settings, list a real offer, contact a resident or approve any production action. No change to a ranking threshold or a participant grant follows from a result.

Separate three layers of evidence.

1. Exercise real collaboration in isolated browser workspaces, including a real local relay and the test mailbox.
2. Measure signed discovery using the existing offline Resonance integration and opening questions using the existing Qwen path. Retain similarity scores and decision flags for the invented language bank. Reuse these values as fixed experimental inputs.
3. Simulate the neighborhood clock, interruptions, capacity and outcomes. Use Planetary’s actual task state transitions, projections, authorization and expiry checks for the agent route. Assume an established transport for each attempted encounter. The scaled model uses simulated human responses and separate direct mail grants. It cannot measure encrypted relay throughput, human judgment, anonymity or individual model quality.

The previous three-route demonstration remains the browser control. Running thousands of copies on the same laptop would primarily measure local contention. A static retrieval benchmark omits demand, delays and overbooking. This design makes those interactions observable while keeping the distinction between an implemented product and a proposed wider discovery pool.

## Measures and review

Keep every generated request in the denominator. Report timely completion, first-contact contribution, attempted contacts per completion, interruptions, concentration, withdrawals and paired changes. An intervention can move work between residents, so examine district-level changes and effects on regular requests during a surge. Use the existing paired comparator. Results stay aggregate. A new run writes separately from frozen inputs.

Revisit after testing voluntary offer pauses with the actual relay, including stale results and later reactivation. A private attention budget must not become a public schedule. A human pilot still needs separate authorization, informed participation and a plan for handling withdrawals.
