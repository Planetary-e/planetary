# 035 · Separate missing observations from restrictions

15 December 2026 · Local prototype

## Context

In [EXP-035](../experiments/EXP-035.md) an owner supplied the selected soloist and the other owner supplied the playback speed. The verifier could not see the mapping from soloist to take in the contributor draft. It incorrectly classified the request as prohibited. An owner question also often repeated the objective instead of asking about the writer's missing observation.

## Decision

Revise the narrower check from [Decision 034](034-owner-consultation.md). The user chooses relevant records. The model sees only the numbered notes for this check, even for the contributor. The action still requires the current task and matching grants. On the contributor side ask the local model to identify an event with an omitted result before forming the question. Discard its event description. Show only a nonempty question with an in-range record number and the original note. No model can send the question or infer permission from an answer. Keep the broader check available.

When the requester adds private context, label every record in the [independent check](032-constraint-verification.md) by origin. Preserve all originals and their citation numbers. Ask Qwen to reconcile the observation with earlier missing facts while respecting every restriction. This classification remains fallible. There is no client-supplied override, permission change or automatic retry of a blocked plan. Without the private input the original verifier prompt remains unchanged.

Show the requester the evidence the check can see before they start it. Tell contributors where to put safe supporting facts and limitations. Keep their source manually authored and separately approved. The verifier still excludes the original draft and lessons. No new transport, memory or release fields.

## Alternatives and consequences

Showing the entire peer proposal to the checker would allow an invented solution to influence verification. Overwriting an earlier note could hide a refusal. A narrower view gives the user control over relevance but can ask about an unrelated omission. The 140-byte evidence field can require a concise restatement. Use an approved follow-up, manual review or a pause if the source cannot convey the necessary facts safely.

## Review

[EXP-036](../experiments/EXP-036.md) measures the changes together on synthetic tasks. Revisit after independent review of ambiguous owner questions, unsafe guesses, false rejections and the work of preparing the disclosure.
