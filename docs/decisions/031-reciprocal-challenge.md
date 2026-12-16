# 031 · Challenge assumptions before drafting together

15 December 2026 · Accepted for the local prototype

## Context

[EXP-031](../experiments/EXP-031.md) found that changing the order in which the same model considered two inputs did little to prevent violations. A superficially useful suggestion may depend on an unavailable resource, a forbidden step or a missing fact. The two owners have different information about these constraints.

## Decision

Offer a reciprocal check through the [existing collaboration](028-general-collaboration.md), [one optional clarification](029-follow-up.md) and [offline Qwen worker](030-offline-qwen.md). Keep direct synthesis and human-only participation available. This changes the reasoning procedure and interface. The model weights, transport and permissions stay the same.

Alex can include a tentative approach in the exact request. When model permission is present, Lee can select one to three active notes and ask the model to challenge the assumption behind that approach. On a follow-up Lee sees only the permitted current question and the selected records. Lee can inspect a proposed objection and its cited private note, decline, type a different response or copy just the objection to an empty editor. Copying neither supplies a source nor enables model permission. An objection may paraphrase sensitive information. Check every word before submitting it.

With separate permission on the contribution and any additional answer, Alex can test the response against the objective, success criterion and one to three selected notes. The [challenge procedure](../../src/challenge.ts) lets Lee test the initial tactic and Alex test the best remaining option separately. Alex’s model must distinguish the required goal from a discarded tactic and explain compatibility before classifying. Lessons and labelled choices stay outside this operation. The panel displays all selected records and marks the one cited by index. The program validates the index. Relevance and the truth of the interpretation still require judgment.

The contributor receives no joint plan from this operation. For the requester, a conflict, uncertain finding, missing citation or declined follow-up stops synthesis. The interface withholds any suggested workaround in a blocked critique. Only a supported finding can start the separate planning request. The second request sees the original inputs and the fallible challenge. It must consider both owners’ restrictions. A negative feasibility decision suppresses any proposed plan. A positive decision yields an advisory sequence and check for the owner. The panel first displays original records and a warning that Qwen has missed explicit prohibitions. The owner can discard the result or inspect the already generated suggestion. Opening the plan does not authorize an action. The application refreshes withdrawal status between stages and before returning a result. Changed evidence, loss of eligibility, timeouts and invalid responses stop the operation. No automatic retry or fallback occurs.

## Alternatives and consequences

Sharing whole notebooks would bypass owner control. Automatic debate would create additional disclosures and relay traffic. The current design fits the normal request, answer and optional follow-up. There is no new message type or quota exception. The two checks can be requested independently. The requester cannot verify that a peer actually ran a model. Each owner controls the exact wording and model use of their own disclosures. The reviewer can stop, challenge, or make a manual decision. Other reasoning modes remain separate choices.

## Review

[Decision 032](032-constraint-verification.md) adds an independent check before requester review and synthesis.

See [EXP-032](../experiments/EXP-032.md) for paired results. Revisit broader use after an independent assessment of missed vetoes, incorrect holds, disclosure risk and the effect of human edits.
