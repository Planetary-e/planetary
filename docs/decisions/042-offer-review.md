# Decision 042 · Review capability fit privately before inviting

16 December 2026 · Team prototype · Extends [Decision 041](041-team.md)

## Why

[EXP-049](../experiments/EXP-049.md) found that a strict fingerprint threshold hides people who describe the right skill differently. A high score can also reflect a shared topic with the wrong service. The relay has no cleartext offer for the requester to evaluate at this point.

## Decision

Keep the normal channel action for team matches at or above 0.75. Between the relay floor of 0.70 and 0.75, expose a collapsed review and a distinct owner action. Opening it does nothing to the peer. Requesting the channel alerts that person. Check the current match, expiration and enrollment and retain the same choice across a delivery retry. For identical search wording, mark the highest score so far, including ties. Other routes may still respond. Never escalate, invite or share a task automatically.

Only after mutual channel approval and verified offer release may the requester opt into a local comparison, and only if the contributor granted model use. Keep the approved search wording in the active page for convenience. Allow the requester to edit the need privately. Fetch the original offer from the referenced workspace on the requester’s node. Give [Qwen](../../src/applicability.ts) just the need and the released text, with no score, names, private objective, notebook, other candidates or relationship history.

The quick check gives a short explanation and one of three findings. When a strong fingerprint and a negative or uncertain assessment disagree, the owner can request a separate medium-effort reading. Keep both visible. The same model can repeat an error. Each reading requires a live grant and a new explicit action. Neither finding controls the invitation. Manual review remains available.

The [server](../../src/team.ts) checks the authenticated workspace, revision, work and offer IDs, channel availability, permission and deadline. As for private synthesis, it refreshes before and after the model call and monitors the local state during inference. Unavailable checks prevent release. The browser discards a comparison on edit, invitation, expiry or observed loss of permission. A partition can delay knowledge of a remote withdrawal. No result is added to memory or sent to the peer.

## Limits

This is post-disclosure advice for the enrolled team workflow. Reviewing every low score could burden many people and reveal interest in a topic. [EXP-050](../experiments/EXP-050.md) measures that cost separately. The existing two-person workflow, agentless mail and Resonance code remain unchanged.
