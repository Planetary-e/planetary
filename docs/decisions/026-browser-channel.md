# 026 · Owner-controlled Resonance collaboration in the browser

15 December 2026 · Opt-in local rehearsal

## Context

[Decision 025](025-resonance-session.md) exercised independent nodes with scripted decisions. A browser owner needs time to review a finding, question a recommendation, or cancel. A cached finding can outlive permission to use it. A relay acknowledgement also cannot tell the sender whether the recipient applied the request.

## Decision

Use an explicit [launcher](../../scripts/demo.ts) with separate owner processes, private workspaces under `resonance-visit` and a pinned local relay. There is no native peer listener or fallback in this mode. Keep the existing independent mailbox process for Sam. The launcher sends no peer messages. Both agents use the reviewed checkout's public Node API.

1. Publish only a fixed synthetic need or compatible offer. Alex requests a private channel after a match. Lee reviews the exact pending invitation and may pass silently. Withdraw the single-use public listings before releasing the approved summary.
2. Bind one active relationship to the current enrollment. The [browser adapter](../../src/resonance-browser.mjs) uses a versioned application protocol with handoff retention and distinct challenge, proof and request shapes. It authenticates the signed hybrid transcript against independently enrolled ML-DSA-65 keys. A fresh correlation ID links each reply to a request. Proofs live for at most 60 seconds, only in memory. Owners may renew verification without extending a task. A later authorized operation can perform a fresh proof automatically.
3. Reuse the [collaboration interface](../../src/transport.ts) and [owner workflow](../../src/workflow.ts). A private channel, connection decision, task release, evaluation, correction, sharing decision and subsequent mailbox invitation are separate actions. Advice becomes retrievable after sharing. The organizer checks with the adviser again before further use, including dispatch. Replies from Sam remain outside peer traffic.
4. Save the original ID before a potentially ambiguous operation. Commit incoming state with its receipt before replying. On restart require fresh authentication. Check an existing task or message without sending it again. A deliberate task retry checks the slot before reusing its ID. A deliberate mailbox retry checks delivery, current permissions and the reviewed message. A queued channel operation requires explicit recovery or cancellation. Background polling is receive-only.
5. Persist stops before trying remote closure. Replace pending content with a close. Surface outstanding closure separately. Never claim to retract anything already sent.

## Alternatives and consequences

Changing routes on a live project risks sharing an approval across enrollments. Keep native TLS as the default and isolate the optional signed-index demo. The browser requests fresh responses from the adviser. This protects against acting on an old finding but requires both processes during the check. The asynchronous mailbox experiment in [EXP-020](../experiments/EXP-020.md) has different availability properties.

## Review

See [EXP-021](../experiments/EXP-021.md). Measure public relay budgets, longer outages, clock skew and multiple competing invitations before default adoption. Physical networks and real email providers need separate trials. The synthetic launcher trusts its operator and uses software-protected loopback profiles.
