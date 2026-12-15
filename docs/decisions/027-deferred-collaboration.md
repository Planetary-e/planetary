# 027 · Deferred collaboration with one enrolled peer

15 December 2026 · Opt-in local rehearsal

## Context and alternatives

[Decision 026](026-browser-channel.md) requires overlapping connectivity for each authenticated request and response. Its short proofs expire during a long absence and frequent polling exceeds the standard shared loopback budget. Extending an old proof would give it authority beyond the original exchange. Reissuing an offer or selecting a different peer would need new owner decisions.

## Decision

Use an [isolated browser mode](../local-network.md#collaborate-across-disconnections) and the existing hybrid Resonance mailbox. Planetary retains the human workflow. A single offer, connection and request can span different periods of availability. Only the original two enrolled workspaces can resume the relationship.

- Preserve channel review and listing withdrawal. Alex signs a fresh random challenge. Lee verifies it before returning the approved summary. Every application message carries a separate ML-DSA-65 proof over the protocol version, hybrid consent transcript, acceptance ID, sender role, transport sequence, deadline and complete projected body including the challenge. Verify against the enrolled key at handoff. This authenticates the particular message without asserting that the sender is online.
- An offer permits an invitation. Only a signed acceptance of the original connection allows the organizer to queue the reviewed request. Lee decides whether to evaluate, decline or release a finding. The [adapter](../../src/resonance-deferred.mjs) commits one intent and sequence with the owner's workflow snapshot. Reconstruct only allowed fields. A relay acknowledgement records deposit. An incoming application transition and its receipt commit together before removing the handoff. Consult the original transport slot after a crash. Never assign a fresh slot to an already committed disclosure.
- Synchronize the selected mailbox in receive-only mode before dispatch. Apply closures first. Check the original enrollment and channel, task, owner state and earliest applicable deadline. Cancel, disconnect and revoke invalidate the local queue. A pending transport disclosure is replaced with closure before another send. Revoking a finding ends this single-use collaboration. Pausing holds peer traffic including withdrawal until resumed. Expiry continues. A disconnected peer may still possess copies.
- A finding can be received asynchronously. Preparing or sending a message based on it still needs a fresh signed reply to a random challenge, bound to the task and finding digest, within 12 seconds and the original permission. A cached reply cannot authorize a later action. Never schedule an external effect for automatic replay. Preserve Sam's separate consent and exact message review.
- Use default relay settings. Reserve at most five writes and fifteen reads per owner in a rolling 61-second interval. Include fetches, acknowledgements and failed attempts. Persist reservations before using the client. A 5.5-second background poll slows to ten seconds on failure and waits for available budget. No shared counter, additional IP address or bypass route is required.

## Consequences and review

The separation costs latency and unused capacity when a peer is away. An unavailable or rate-limited peer can delay a live check beyond its deadline. The owner must try that action again. A closure cannot recall delivered copies or outrun every concurrent dispatch. The test operator controls the device, synthetic software keys and relay. See [EXP-022](../experiments/EXP-022.md) and the [threat model](../threat-model.md#experimental-resonance-handoff). Revisit the fixed partition before sharing an address among more owners, and evaluate mismatched clocks, competing offers and independent devices before default adoption.
