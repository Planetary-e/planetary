# 029 · One optional clarification within the existing task

15 December 2026 · Local prototype for synthetic data

## Context and alternatives

[Decision 028](028-general-collaboration.md) originally required a new exchange to clarify an answer. Missing evidence can make a proposal impossible to check. A new task repeats connection work. Unbounded dialogue would let a peer keep asking for disclosures. Permit one optional question after the first contribution and before a private verdict.

## Decision

Use [the existing state machine](../../src/collaboration.ts) and the existing signed deferred route. Require the current channel nonce, offer, invitation and task, plus one fresh follow-up ID. The queued projection includes only those references and either the question, an answer with a source or a null refusal. Neither step changes the deadline. Reject replays, foreign references, additional fields and out-of-order transitions. A verdict waits for a reply or refusal. Either owner can withdraw while waiting. A refusal leaves the first contribution available under its original terms.

Each sender reviews the exact text. Permission for the recipient's model starts unchecked for each new disclosure. The contributor's model sees only the permitted current question and the owner's selected context. The requester's joint analysis requires permission on both contributed answers. Only the original answer is used after a refusal, with the refusal explicit. The independent label check is limited to the first exchange. Manual decisions remain available.

[Suggested questions](../../src/question.ts) use only the shared request and model-approved contribution. The owner can ask for a numerical question if a number is missing. A suggestion must be copied or typed, reviewed and submitted separately. It cannot change evidence or invoke the transport. [Numeric review](../../src/quantities.ts) takes the objective and criterion, one selected local note and approved evidence. Given one positive whole number per side, the model can propose a relation and a position. [Local arithmetic](../../src/arithmetic.ts) computes the result for that interpretation. The owner can change either assumption in the tab. These edits are temporary. The model cannot record a verdict.

## Consequences and review

The optional question adds relay operations under the ordinary budget. A partition can delay remote revocation. A silent participant can leave a requester waiting until closure or expiry. Clear the workspace before a new task. This protocol requires both Planetary nodes to understand the new messages. No change to Resonance or the human-only email path is required.

[EXP-028](../experiments/EXP-028.md) and [EXP-029](../experiments/EXP-029.md) demonstrate limitations in recognizing missing facts and interpreting equations. Do not select or execute plans automatically. Revisit this decision after measuring owner corrections, refusal handling and outcomes across less repetitive tasks.
