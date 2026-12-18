# 056 · Consolidate the local collaboration experience

18 December 2026 · Local prototype · [Alpha guide and evidence map](../alpha.md) · [Verification](../experiments/EXP-068.md)

## Context

The previous team view exposed one-to-many search, review and synthesis. It bypassed Alex’s private assistant and the detailed work view used in pair collaboration. The team launcher omitted the test mailbox. Starting a second demo to use those capabilities fragmented the goal and its evidence. Combining private databases would have enlarged the scope of access and confused a project with an individual relationship.

## Decision

**Planetary Alpha 1** is the primary synthetic product trial. Reuse the team board, personal assistant, collaboration view and existing human-only thread. Keep the launcher for pair workflows and the deterministic visit regression. All access links stay in an owner-readable file outside the repositories. Existing team workspaces retain their data and peer pins. The alpha changes local contributor UI port offsets to reserve the existing mailbox ports. Use the newly generated launcher after restarting.

* The coordinator explicitly chooses a local relationship workspace. Notes and capabilities stay in their original notebook. A person can copy the current message into an empty goal field and review it. That action does not save, publish, request or authorize inference.
* The board creates a local objective only for selected workspaces. Saving without searching opens the detailed view. An idle workspace may host a test email thread. The mailbox receives no task text before its owner accepts and the sender explicitly sends. Sam has no team identity, matching or model service. The browser does not include mailbox previews in group synthesis. The server independently checks eligible contributions.
* Reuse the original scoped collaboration and lesson controls for an individual response. Authorization, revision, owner, task and expiry checks remain server responsibilities. Selecting or opening a contribution cannot grant model use. Asking a follow-up removes eligibility for group synthesis under the existing policy.
* **Objective review v1** is a local presentation process. It groups live work by identical objective and success criterion. It counts contributions, assessments, refusals and mail threads separately. Mixed goals suppress the group assessment. An explicit self-report is tied to the current workspace revisions in the browser. Navigating away, refreshing, losing a workspace or changing work clears it. No report is sent or saved. It has no authority to accept evidence, change a lesson or mark an external task complete.

## Indicators and review

Use the existing Collaboration and offer review group. Measure completion of scripted privacy and collaboration checks, correct output on bounded tasks, intervention points, unintended contacts, stale drafts, exposure of synthetic markers and elapsed time. The owner-reported success rate, effort and contribution from new contacts in real use remain unmeasured. The field outcome is defined in the [roadmap](../../ROADMAP.md).

The experimental memory writer, general semantic verifier, automatic learning policies and provider delegation are outside this release. The evidence map identifies the scope of each historical experiment. Bring a capability into the product when paired tests show useful outcomes with acceptable losses and the owner retains control. A research win alone cannot authorize release of personal data.
