# 066 · Allow one replacement before a shared recommendation

19 December 2026 · Local prototype · [Shared proposal v1](065-shared-proposals.md) · [Evaluation](../experiments/EXP-083.md)

## Context

An organizer's menu can omit the only workable alternative. In particular, a person using ordinary email should have a way to change the proposal itself. Consent to a letter says nothing about a new name. Consent to read a reply privately says nothing about forwarding it.

## Decision

Proposal negotiation v1 allows **one new alternative for the same goal**. The original process remains available without follow-up. Lee can suggest a name directly, or explicitly allow Alex to ask once about an alternative from Sam. The latter requires an initial overlap before Alex can contact Sam. Sam must explicitly allow sharing the name with Lee and one follow-up. A suggestion carries no approval.

Alex sees the proposed name and can support it unchanged. This retires the prior list. The existing authenticated clarification binds the replacement to the task and a fresh follow-up ID. Lee can refuse or approve. Only after approval can Alex send a separately previewed request to Sam. Sam must return the exact approval for this revision. Alex reviews again and confirms. Lee receives only the decision and its task and follow-up references, in the existing authenticated envelope.

The test mailbox checks the reviewed reply when accepting a follow-up. The organizer checks the thread again before release. Earlier votes, edited suggestions, extra replies, a missing grant, uncertain email delivery or expiry block progress. No retries after uncertain mail. The deadline never extends. The organizer's pending review and mail authority live in memory. Loss of that state requires stopping. A withdrawal received after the final check cannot reliably recall a decision already in flight.

## Alternatives and trade-offs

Starting over by email is simpler for people who already know one another. Keep that option. Automatic merging, parsing free-form assent and open-ended negotiation would make the scope of consent harder to inspect. A single replacement reuses existing local mail and Resonance operations with no new service, model, contact directory or durable grant. It cannot resolve a second objection or authorize real-world action.

## Grounds for review

Revisit the design if people misread suggestions as votes, cannot use the exact reply format, need to see the outcome by email or prefer to start over. Compare active effort and interruptions against ordinary email with consenting people before expanding the number of rounds.
