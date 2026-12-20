# 085 · Prepare a joint choice from repeated owner requirements

20 December 2026 · Alpha 3 local preview · [EXP-104](../experiments/EXP-104.md)

## Decision

**Harness Evolution v8** learns a private preparation procedure across projects. An owner can collect the requirements shared by different options, review those requirements against several new options in one edit, add a new local constraint and see which options can proceed to a shared decision. The owner can also select an earlier list once without learning. Both paths use [existing evidence checks](078-evidence-review.md) and the existing [connected brief](074-connected-brief.md).

We tested two ways of limiting exposure in [v7](084-prospective-reviews.md). Both prevented all qualifications on our stable cohorts. Keep v7 available under its original separate authorization. V8 needs no exploratory question orders or extra ratings. It is a deterministic procedure over owner-authored words. It cannot infer whether a requirement is still complete, important or true.

## Lifecycle

1. An optional standalone grant covers future private lists across projects for at most 24 hours. Count only new owner-entered lists with at least two conditions in one save, on distinct options. Keep references to three lists. After the first two, take the exact intersection in the first list's order. Require at least two shared conditions and independent recurrence of all of them on a third list. The third may contain other conditions. Hide the proposed wording until that check passes.
2. On recurrence, display the proposed words and source options. Alternatively, with learning off or stopped, the owner can explicitly choose a current unexpired list for one use. Selecting does not create a grant. Neither mode preselects options or copies answers.
3. The owner chooses unchecked options within the project limits and may add one project-specific requirement. All answers start uncertain. Require separate answers for each option and an explicit save. The [owner edit](../../src/first-owner.ts) recomputes eligibility, checks every target, label, requirement and answer, then applies all or none. It reopens a prior decision and invalidates a saved group outcome for this project. A held or already reviewed option requires individual review.
4. Only verified options without blockers appear in the [shortlist](../../src/project-brief.ts). A private yes cannot substitute for a contributor's confirmation. The owner must separately review all shared labels and authorize subsequent steps. No procedure grants contact, invokes inference, votes, approves spending or changes an outcome.
5. The [learner](../../src/preparation.ts) never counts its own batch as training. A conflicting later manual list, owner refusal or four uses stop the rule. Revising a source project, replacing a source or correcting, extending or forgetting a source list removes the rule. The earliest participating deadline or evidence expiry can shorten its term. Deletion leaves independently reviewed destination checks in place. Each can be corrected or forgotten under Review conditions. Forgetting holds that option.

## Boundaries and alternatives

The encrypted owner record uses format 11 when a rule exists and reads older records. Added metadata contains local project and slot positions, times, a use count and stop state. No copied source claims or answers enter the rule. Standalone owner downloads omit the rule but include private project checks. Connected views omit the learning state. Peers and email participants can see only the reviewed projection through the existing sharing path. The organizer's own private workspace still displays project evidence. The shortlist itself can reveal constraints through omissions.

Copying a suitable list once is simpler for occasional use. A manual review remains preferable when conditions differ or multiple requirements have changed. The new feature can reduce repeated wording while adding option selections and judgments. Compare repeated clauses, factual statuses, project saves, grants, reviews, missed requirements and time for each participant. Reconsider automatic suggestions if real owners overlook exceptions, encounter few eligible lists, or find copying easier.
