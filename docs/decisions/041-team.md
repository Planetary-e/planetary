# Decision 041 · One requester and several independently consenting contributors

16 December 2026 · Local prototype · Extends [Decision 040](040-capability-learning.md)

## Context

A requester may need evidence from several people. Existing channel authorization binds one pair, invitation, question, answer and deadline. Discovery also returns weak matches, especially for unrelated needs that share words with an offer.

## Decision

The [team launcher](../../scripts/team.ts) provisions a private synthetic requester with three named enrollments and three independent contributor processes. Each contributor has a separate owner token, runtime, notebook, signing credentials and channel store. Each relationship has its own pinned loopback Resonance relay with default quotas. Relay instances share a supervisor. Enrollment happens only on first initialization. Missing trust never silently re-enrolls a peer. The operator controls the whole Mac.

The [requester](../../web/team.tsx) can search any subset of these routes concurrently with the same or different capability descriptions. Every selected local workspace gets the objective and success criterion. Only the approved discovery fingerprint goes to each relay, with the usual publication metadata. The relay can infer topics and correlate similar requests. A match does not establish identity. The team path holds signed scores below 0.75 before channel initiation. The ordinary pair workflow retains the original behavior. A weak result can be closed and searched again with different wording. There is no automatic retry with more information.

Keep channel review, authentication, separate offer disclosure, invitation and task release per person. A contributor chooses whether to answer, whether the recipient may use local inference and separately whether the recipient may compare this answer and its supporting evidence locally with other approved replies for the task. The [signed result](../../src/collaboration.ts) carries the additional grant only when chosen. Earlier messages grant no joint use. The requester chooses again which replies to include. No participant can read another contributor’s notebook, draft or reply through this workflow.

The [local synthesis operation](../../src/team.ts) accepts only a selection of two or three distinct workspace references with current scopes, revisions, work and task identifiers. It reads the live owner stores, checks the same objective and criterion, and rejects stale, paused, unverified, declined, closed, reviewed, expired or unapproved inputs. Follow-ups are excluded. It checks each relationship for withdrawals before and after the offline model and monitors local changes during inference. A failed refresh withholds the draft. The earliest source expiry bounds the result. The prompt contains the objective, success criterion and only the selected answers and evidence. Qwen has no authority to publish, send, accept or persist a result. The requester can record an assessment in each local task. A changed selection, observed loss of a source or expiry clears the draft.

## Alternatives and limits

A common group chat would disclose replies to additional recipients. Adopting unknown peer identities from a shared relay would defeat enrollment. We keep routing and distributed search separate from the human decision to enroll someone. This test covers a known roster on one Mac. The team launcher uses software keys and local task records readable by the operator. Revocation is observable after delivery and cannot erase earlier copies. Network partitions can delay observation. See [EXP-049](../experiments/EXP-049.md) before considering the stricter threshold for other workflows.
