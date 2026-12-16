# Decision 038 · Ask for one private priority

16 December 2026 · Local prototype · Extends [owner consultation](034-owner-consultation.md) and [constraint verification](037-constraint-routing.md)

## Context

[EXP-045](../experiments/EXP-045.md) found that simply reviewing fewer drafts left many feasible tasks unsolved. For some requests the owner alone knows how to rank two preferences. A request to rewrite the whole plan also transfers the reasoning work. A guess can score well by accident.

## Decision

Offer a separate, optional action in the requester's [local planning and joint review](../../web/collaboration.tsx). Require one to three current selected notes. Exclude learned methods, relationship records, free-form corrections, iterative review and labelled comparisons from this operation. Existing manual work, agentless participation and detailed review remain available.

The [local assessment](../../src/judgment.ts) uses the objective, selected notes and, for joint work, the approved observation and any approved follow-up answer. It excludes the contributor's suggested solution. Qwen can proceed, pause, or propose a tradeoff. Each displayed phrase must be a whole extract of at most six words and 52 characters, in the same sentence of the same selected note. Reject missing, nested or identical alternatives. The interface supplies the question, both choices, the cited note and a skip action. No arbitrary model-authored question or free-text answer is required.

Skipping clears the question in the tab. Selecting a phrase initiates a new local operation. Rebuild the question from current evidence and match both phrases, note index and selected side. Use the resulting priority only for that draft. Keep it separate from the contributor's evidence. It cannot grant access, alter consent, save a lasting preference or authorize a message, decision or external action. A user can still decide to include private details in something they write themselves.

Joint review checks the updated and original constraints and checks for missing facts before drafting. An independent pass sees only the priority and original approved source. Its quote must occur there verbatim. Missing or invented quotes pause drafting. The joint drafter receives the quote as a model-selected extract alongside the full source, unverified suggestion, original requirements and private ranking. A matching quotation establishes provenance only. It can still support the wrong method. The solo path has no contributor or peer check.

The [workspace](../../src/workspace.ts) reserves up to five ordinary reads for an initial joint operation and seven for a selected priority. Allow one relay window for a reservation outside the command queue. Allow 60 seconds for the six quick-mode calls after selection. The original collaboration and notebook deadlines and token limits still apply. Local cancellation remains available. Check the peer before inference and between calls, and revalidate the state before returning. If a check fails, discard the result. Resonance carries the normal approved collaboration traffic. The question and choice stay on the owner's machine.

## Alternatives and review

The generic missing-fact prompt, a longer private correction and manual review solve different problems. A direct ranking is useful when the missing information is personal and binary. The narrow extract rule can miss implicit preferences, multi-sentence choices or tradeoffs involving more than two alternatives. The classifier can also mistake a hard rule for a preference. Qwen may infer an incorrect plan after a correct choice. Keep this opt-in and review [EXP-046](../experiments/EXP-046.md) before extending it. Reconsider the approach if a method can improve supported completions while asking fewer unnecessary questions and preserving all controls on independent cases.
