# 081 · Learn from reported outcomes

19 December 2026 · Alpha 3 local preview

## Context

[Project guidance](080-project-guidance.md) predicts an owner's preferred starting point. The owner might prefer a familiar approach even when it repeatedly fails. Inferring completion from a click, a saved choice, silence or a positive sentence would hide that distinction.

## Decision

**Harness Evolution v4** adds a separate opt-in trial in the standalone owner workspace. Its [policy](../../src/outcome-learning.ts) can only suggest a starting view or order already available to the owner. It does not generate code, train a model, interpret free text, perform a task, select a provider, relax a requirement or grant permission. The earlier wording, first-step and preference mechanisms remain separate.

Choose one scope and declare a usual approach. One trial can contain one pending attempt and up to eight reported results. Two policies are available.

* **Change order after a miss** applies only to private clarification. Reuse the last successful order or reverse the last unsuccessful one. Start from the declared usual direction. When at least two unexpired checks are unresolved on the same material contender, show the proposed question. A manual selection on the current revision takes priority. The first yes or no binds that order in the same edit that verifies and saves the answer. Viewing a question and pausing before any answer create no attempt. The trial ends after eight reports.
* **Compare four projects** assigns the usual approach, the alternative twice and then the usual approach. Start each attempt explicitly before deciding. Choose one pair from comparison versus planning, file versus sources, first versus last question or sequential versus separate workstreams. Require four distinct project positions. Suggest the alternative only after both alternative completions and both usual failures. Offer up to four follow-ups. A reported follow-up miss immediately restores previous guidance. No change follows a tie or mixed evidence. After the last successful follow-up the suggestion lasts only to expiry or withdrawal.

The owner reports completion or falling short with the private outcome note after a valid linked decision. They can explicitly report a failed attempt before deciding. Question-order trials require an actual private answer. This records the presented procedure and the owner's attestation. It cannot verify what someone did outside the application. Correcting a result ends the trial and withdraws its recommendation. Stopping restores the earlier guidance. Deletion removes the trial without erasing independently saved checks and decisions. Skipping, pausing during an attempt, changing the underlying project during that attempt or preparing it for sharing interrupts the comparison without scoring a loss.

## Authority and storage

Only a standalone owner can grant, score, correct or delete a trial. Use existing session authentication, revision checks and the encrypted owner record. Format v7 prevents older readers from exporting unknown trial fields and retains read access to formats 1–6. Trial state includes policy, method codes, positions, times, answer counts, outcome flags and stop information. No message, answer content, contact, project description or note is copied into it. Reports are independent of later edits to the project. Delete the comparison to remove its history.

Limit use to 24 hours, shortened by participating project deadlines, live evidence and reserve expiry. Recheck on use, purge on timer or reopen. Expired authority and old revisions cannot score a result. The host can access the software key. Backups and an OS clock outside the owner's control remain limitations. The connected workspace omits trial state, uses its own original order and rejects trial commands. Shared goals, saved group results, model inputs, exports and briefs do not receive the trial.

## Alternatives and review

[EXP-100](../experiments/EXP-100.md) favored the simple switch on persistent synthetic blockers. Checking both ends won when those were the only possible positions. Retain the four-project comparison as an optional diagnostic. Neither order nor four self-reports establish causality. Keep all trials off by default. Review completion, lost successes, answers, extra reporting and reversals before considering broader automation.
