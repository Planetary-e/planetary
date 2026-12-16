# 025 · One verified visit across independent Resonance endpoints

14 December 2026 · Accepted for synthetic local trials

## Context

[Decision 023](023-resonance-handoff.md) tested a pair in one process. Keeping a proof alive while reopening both stores could hide failures after a process dies. A relay acknowledgement cannot establish that the receiver committed the task. An ordinary channel close can also flush a queued disclosure.

## Decision

Use the [session adapter](../../src/resonance-session.mjs) in isolated workspaces. Resonance carries discovery, reviewed invitation, encrypted control proofs, approved summary, connection request, decision, task, finding and closure. Withdraw the single-use public listings separately after establishing the relationship. Planetary retains the enrollment, authorization, workflow state and local evaluation. This experiment runs one relationship and one visit per owner workspace. The operator scripts distinct owner choices.

- Require a pinned hybrid relay, hybrid channel, explicit invitation review and independent certificate enrollment. Record the selected channel and local enrollment once. Credentials, private goals, raw descriptions, learning history and personal memory have no place in the protocol.
- Recheck local enrollment and channel state on each exchange. Use fresh single-use challenges on each restart. Limit application frames to the earlier proof deadline and any existing offer deadline. A previously deposited message keeps its own expiry. Verify both sides before enabling task actions. Neither a proof nor a connection grants release, evaluation or sharing.
- Commit a received transition and its opaque message receipt together. Release the transport copy after commit. On restart discard a committed copy without repeating the transition. A still-live uncommitted task needs fresh authentication and an explicit receive action.
- Persist a terminal state before network closure. If a call is in progress, block further release locally and report a pending close. After restart synchronize only the selected relationship in receive-only mode. Resolve queued application content through cancellation before flushing a close. Unknown dispatch outcomes require reconciliation. Never automatically repeat a task.
- Issue new visit offers for 58 minutes. Keep the receiver's one-hour ceiling, exact matching and exclusive deadline. The [clock rehearsal](../experiments/EXP-013.md) covers the time of application issuance. Keep clocks aligned for TLS, short-lived proofs and relay operations.

## Alternatives and consequences

Sharing native and Resonance workspace state would allow an old approval to cross routes. Automatically trying another transport could expose a new address or repeat a disclosure. Keep the browser on its existing route and isolate the experiment. Two independent databases leave a crash window. The receipt handles that window for the local SQLite transition only. A shorter offer reduces available time by two minutes. There is no late acceptance period.

## Review

[Decision 026](026-browser-channel.md) adds an opt-in browser route with owner-controlled decisions and delivery checks.

[EXP-020](../experiments/EXP-020.md) tests both operating system assignments. Before changing the default, replace scripted actions with visible owner controls, show pending and ambiguous outcomes, reconcile remote revocation before further use, handle longer outages and test the independent human mailbox. Require a separate choice for direct address disclosure. Retire duplicated delivery code only after those checks pass on the proposed route.
