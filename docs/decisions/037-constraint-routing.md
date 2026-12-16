# Decision 037 · Review the goal, the method and missing evidence separately

16 December 2026 · Local prototype · Revises [Decision 032](032-constraint-verification.md)

## Context

The reviewed pair in [EXP-039](../experiments/EXP-039.md) held eleven of eighteen feasible tasks. A contributor can suggest a bad method even when their evidence supports a good one. An owner may supply the missing observation without intending to change anyone's permissions.

## Decision

Keep consent, expiry and cancellation checks in the workspace. An observed withdrawal closes access independently of any inference. A written restriction in free text still requires interpretation. A finding never changes consent, authorizes action or edits an objective.

The [local verifier](../../src/verification.ts) and [interface](../../web/collaboration.tsx) share the same [routing rules](../../src/constraint-step.ts).

| Finding | What happens next |
|---|---|
| Goal appears prohibited or impossible | Withhold the draft. The owner reviews the restriction and can close the collaboration. |
| Method fails and evidence supports an alternative | Show both citations and ask the drafter to check the alternative against every restriction. |
| Method fails without a supported alternative | Keep the goal open. Invite a private observation or an optional owner-written question. |
| Missing fact or citation | Withhold the draft and invite clarification. |
| Sufficient evidence | Offer a draft for human review. |

A second local pass checks for an explicitly unresolved fact before a draft can start. It receives the records without the first assessment. Each pass uses quick decoding. For a first assessment the second pass looks for an explicit gap in the goal and numbered evidence. With an approved answer or extra private context it reviews the full record, including the original restrictions and any new facts. The isolated answer prompt failed acknowledgement controls and is confined to the experiment scripts. An authorized follow-up identifies the record containing the answer and its source. When extra private context would let work proceed, recheck the original records without that context. A goal veto or absent citation on that check prevents drafting. This limits the risk of a new fact obscuring a written veto. The check cannot guarantee correct interpretation of prose.

Only the joint drafter receives the contributor's suggestion alongside their separately approved evidence. Read both directly from the workspace. Keep private corrections local. The owner can focus a private input or write a follow-up. Neither action populates the message, records a verdict, changes a grant or sends anything. A declined follow-up ends that request.

## Alternatives and consequences

A keyword filter would conflate a hypothetical instruction to stop with an actual cancellation. Automatically retrying after a refusal would undermine owner control. Instead each inference checks the current evidence and the workspace refreshes withdrawal state between passes. Reserve five ordinary relay reads for joint review. Additional loop rounds still use ordinary capacity. Permissions and deadlines remain unchanged.

## Review

[EXP-043](../experiments/EXP-043.md) shows a mixed result. Evaluate new cases with independent grading, especially misleading peer suggestions, ambiguous restrictions, real owner corrections and whether the draft satisfies every required step. Keep human decisions explicit.
