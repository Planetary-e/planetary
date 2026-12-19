# 075 · Remember one group choice with separate permission

19 December 2026 · Local synthetic preview

## Context

With [Connected brief v1](074-connected-brief.md), an organizer can resume their private plan, yet lose a different group recommendation when the session ends. Asking everyone again has a cost. A vote, a receipt request and permission to keep an offline copy serve different purposes.

## Decision

**Outcome memory v1** lets the organizer inspect or forget one short-lived recommendation per project. It has no authority to adopt a plan, send a message, infer a preference, train a method, change a relationship or grant further access. Keep the 30-second display as the default. Preserve ordinary test email and avoid requiring inference or an account.

1. Lee may explicitly allow a copy when supporting an unchanged shortlist. The checkbox starts clear. Sam may separately append the exact permission sentence to the original email answer. Both see the duration and offline limitation. Choosing a result receipt is independent. A new alternative needs a fresh review.
2. Confirmation binds the original task, chosen option, email identifier and an in-process digest of both approvals. A restart loses this authority. Consent to copy ends at most 24 hours after confirmation. The project deadline and any earlier active reserve expiry further limit retention. The time limit is a preview policy chosen for a next-day return. It is unvalidated with people.
3. Alex must review the exact choice and cutoff and explicitly choose to save during the temporary display. Recheck the live channel, sole original email, eligibility, revision, task, option and deadlines in the organizer queue. Fail closed on changes, missing permission or expiry during verification. A successful save consumes the opportunity even if the owner subsequently forgets the copy.
4. Save only the project index, original option position and save and expiry times in the existing encrypted row. Resolve the name against the owner's own data. Keep this side record outside the portable portfolio, exports, brief, reasoning inputs and ranking. At most one copy can be replaced per project. Old portfolios require no migration. Use a different authenticated format while copies exist so an older reader cannot export unknown fields. The final deletion restores the original format. Changing the project goal, limits or offers clears its copy. Changing or forgetting the common reserve clears all copies. Erasing changes clears them too.
5. The organizer may delete the copy, including after stopping communication. Expired entries are removed while running or when next opened. A clock earlier than the save time invalidates a record on read. This depends on the local clock, database and software key. It offers no secure erasure or protection against restoring an older backup. Same-origin browser tabs can signal invalidation without sending any choice.

## Consequences and alternatives

Saving is a separate release. The system can detect only withdrawals received before its checks. It cannot guarantee atomic agreement across disconnected devices, revoke offline copies already made or prevent someone recording the screen. If remote recall is necessary, leave the result temporary. Keeping an entire conversation would disclose more and would require different permissions. A manually maintained checklist remains simpler for many single decisions.

Measure correct recovery after restart, unauthorized saves, discrepancies after deletion or expiry, effects on the private decision, extra actions and elapsed time in [EXP-094](../experiments/EXP-094.md). Revisit the duration and wording if participants misunderstand the distinction between ending contact and forgetting a copy. Measure whether resuming without asking again helps before expanding retention or using results for learning.
