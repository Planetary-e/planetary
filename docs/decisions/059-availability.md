# 059 · Let contributors control their own availability

18 December 2026 · Local prototype · [EXP-073](../experiments/EXP-073.md) · [Instructions](../alpha.md#manage-availability)

## Decision

**Availability v1** belongs to the contributor's local team workspace. When enabled it counts a private channel request once on entering review, even if the person passes. Only the day, allowance and count are needed. Saving those counters and entering review use one transaction. Clearing a task preserves the counter. Off clears it. Lowering a limit cannot replenish it. A later UTC day resets use on access. This assumes a functioning local clock. The setting is voluntary and local to one workspace, with no cross-device quota service.

An owner can pause a listing before a request is presented. Stop accepting invitations locally first and withdraw the publication with its existing keys. Use the existing paced closure path on failure. Require a completed withdrawal, the original enrollment, a live offer, remaining allowance and an explicit new approval before publishing a fresh listing. Keep the deadline. Active conversations retain their independent controls. An open review occupies the only route and the listing is withdrawn on activation or passing. A stale match or request in flight can outlast withdrawal.

The alternative of distributing private load, schedules or reasons would give requesters more personal information than necessary. Publication timing can still reveal changes in availability. No new transport operation or message field is required.

## Requester

Search review can suggest refining a replacement after an explicit decline. Limit it to overlapping searches with identical wording, objective and criterion in the current tab. An ephemeral random group links them after the invited search wording is erased. Reject stale workspace, scope and deadline references. The warning uses discovery similarity, the number of current contacts and remaining time. It cannot grant an extra attempt, bypass the backup threshold or issue a request. Missing comparison data means no retry warning.

## Evidence and limits

[EXP-074](../experiments/EXP-074.md) adds an optional hold before publication, a last-invitation reminder and a wording question when one uncertain result is the only live search. A draft hold clears the form's approvals, stays within the tab and has no effect on a published offer. A published offer still requires a withdrawal. The assistant never solicits a reason for declining or changes someone's reputation.

Track timely completions, busy attempts, mismatches after consent and attempts per goal. Also watch ordinary declines, withdrawals and concentration. The combined policy passed the simulated checks. Applying the retry rule without availability reduced completions. Automatic selection, inferred availability from calendars and automatic republication stay off. The effect of voluntary use in real communities remains unmeasured.
