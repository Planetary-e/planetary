# 108 · Show why another project needs attention

Alpha 5 synthetic preview · [Owner guide](../alpha-5.md#return-to-another-project)

## Context

The saved objective menu shows titles. The owner previously had to open
each project to see whether a contribution was still available or a
decision was pending. A single project still needs only the current brief.

## Decision

**Project switcher v1** is an owner interface. On each workspace read,
derive one reason per other open project from the same time-checked records
and role coverage used for the active plan. Use this fixed order.

1. Conflicting records.
2. Plan on hold.
3. Unfilled role following a refusal, withdrawal or lapse.
4. Commitment expiring within 24 hours.
5. Current confirmed project note reaching its validity or retention limit within 24 hours.
6. Success criterion awaiting confirmation.
7. Outcome ready for owner assessment.
8. Routine work.

Use creation order for ties. Show one direct link and put the rest under
**More projects**. The selected objective stays selected until the owner
chooses. Keep the saved menu for direct access and closed work.

The switcher adds only project IDs and reason codes to the owner's view.
Titles already appear in the menu. Details such as the source or person's
name appear in the selected project. The switcher writes no history, sends
no requests and has no inference, learning or approval authority. Existing
private exports retain their original scope. The 24-hour warning is a
snapshot on read. Actual expiry still invalidates the workspace view.

## Alternatives and review

Recency alone can bury a refusal. A background model would consume resources
and require additional decisions about access to multiple projects. Keep
the title menu as the simpler alternative. A long-standing hold may crowd
out an imminent review. Compare missed reviews and unnecessary switches
against the menu before treating this order as a personal preference.

Measure whether an owner can resume the expected project after restart
with one selection, zero extra model calls and no other project's evidence
in the active brief. Run `node --test tests/alpha-five-owner.cases.ts`
and the [mobile checks](../alpha-5.md#return-to-another-project). Synthetic
checks establish navigation and isolation. Actual time saved remains unknown.
