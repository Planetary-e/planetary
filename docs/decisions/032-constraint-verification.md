# 032 · Check the goal independently before joint planning

15 December 2026 · Local prototype

[Decision 035](035-owner-evidence.md) labels record sources when an owner supplies private context.

## Context

In [EXP-032](../experiments/EXP-032.md) a contributor noticed that an electric clock lacked a socket. The requester’s model proposed a wind-up clock even though the lease banned displaying any clock in that window. Both agents used the same model. A useful idea about equipment distracted attention from a restriction on the result.

## Decision

Run an [independent check](../../src/verification.ts) in the requesting owner’s workspace before comparing with the objective, reconciling in any order, or challenging the reply. The contributor still sees only the approved question and their own selections. The requester chooses the records for this operation. No new fields, capability tags, messages or model permissions are required.

The check has its own inference context. It sees the private goal and success criterion, the owner’s released question, selected local records in order, the contributor’s approved source and any authorized follow-up answer with its source. It sees neither the proposed answer nor drafts, relationship history, methods or earlier conclusions. It uses the same [offline model](030-offline-qwen.md). Independence refers to information available to the verifier. Shared model errors can still correlate.

| Finding | Effect |
|---|---|
| Objective blocked | Withhold synthesis even if there is another method. Keep the owner’s original aim unchanged. |
| Approach blocked | Require an indexed record supporting another method. Only the synthesis receives a reminder identifying the original restriction and the alternative evidence. |
| No identified conflict | Continue under the existing permissions and review rules. |
| Unresolved or missing citation | Stop. The owner can inspect the records, clarify if still available or decide manually. |

The server constructs records from original fields and validates indices. It never trusts a verdict from the client. A malformed response prevents a plan. The browser renders original evidence and cannot turn the result into a decision. A citation establishes that a record exists. It cannot prove the interpretation. A source may be a short label rather than a description, and a restriction stated only in peer prose can escape the separate check. Review the full reply yourself. A model finding cannot override a refusal or extend a deadline.

The [existing countercheck](031-reciprocal-challenge.md) can still stop a repair. In two-draft review, the private draft remains isolated from contributed data. Withdrawal checks, task revisions, source snapshots, note validity, cancellation and channel status bound this operation. No verification result is persisted or sent automatically. Independent option checks, local arithmetic, private planning, personal memory and human-only conversations do not synthesize a joint plan and keep their original inputs.

After a separately approved follow-up, Alex can explicitly select **Check revised approach**. The verifier then treats the latest question as the current tactic and retains the initial question separately. Both question and answer must permit model use. An unanswered, declined or unapproved clarification cannot enter this path. No new disclosure occurs. The original objective, success criterion, owner controls and review thresholds stay in place.

The original check reserved four relay reads. [Decision 037](037-constraint-routing.md) now reserves five for the additional evidence checks. While the operation runs, background polling leaves room for the remaining withdrawal checks. Expiry and withdrawal handling continue. The existing per-owner budget, enrollment and consent deadlines are unchanged. A competing operation can still cause the server to reject an outdated browser view.

## Alternatives and consequences

Showing the proposed remedy to the verifier risks repeating the original error. Requiring owners to encode every constraint manually adds work and rules out unstructured evidence. A separate pass preserves ordinary language and costs one additional model call when the workflow continues. Stopping early saves later calls and can also block feasible work. The extra withdrawal check uses the existing quota.

## Review

[EXP-033](../experiments/EXP-033.md) measures both sides of that tradeoff with fixed model weights. Reconsider the check after independent review of ambiguous goals, incomplete sources, multilingual restrictions and the burden of resolving false holds.
