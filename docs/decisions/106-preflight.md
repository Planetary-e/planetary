# 106 · Show the limits of a proposed assignment before inference

Alpha 5 synthetic preview · 21 December 2026 · [Owner guide](../alpha-5.md#check-a-suggestion-before-delegating) · [Evaluation](../experiments/EXP-126.md)

## Decision

Give the owner and the Evolver the same local preflight rule for four tasks.
Keep any automatic decision to withhold work or change reasoning effort in
offline replay. Continue to require separate approval for every inference
operation. Neither a warning nor a clean sample grants authority.

A historical average cannot tell the owner which suggestion will fail. A
decision also has consequences independent of how difficult a prompt is.
An ambiguous hobby note and a wrong authorization can involve similar
language and very different costs. Track the type of error as well as the
number of answers that pass.

## Implementation

- [The rule](../../src/objective/preflight.ts) examines the pending text.
  A short English vocabulary looks for consequential decisions first, then
  qualifications such as a restriction or reversal. On remaining memory
  questions it checks for a unique record leading by shared words, as in
  [Decision 105](105-reader-qualification.md). All other inputs are plain.
  The terms can miss implicit risk and overreact to innocent language.
  “Public drinking fountain” is a useful example. No absence of a cue
  establishes safety.
- [The browser](../../web/preflight.tsx) shows what to inspect on a record,
  an answer, a deliverable or an offer. The setting comes from the owner's
  memory or review choice. The four checks use the same local workers and
  approval requests as before. No provider, network path, trial,
  background call or new schema is required.
- The owner can flag a displayed result. A temporary warning applies to
  the same task, profile and cue in this project and tab. A different
  contact doing similar work may trigger the same reminder. It expresses
  doubt about the checker, never a judgment about that person. A feedback
  flag cannot change model settings, save a belief, rank people or send a
  request. Silence contributes no evidence.
- The last eligible result and each optional flag retain only a category
  and deadline in browser memory. A new result replaces the opportunity
  to flag the previous one. No raw fields or response text enter feedback.
  Undo one warning or clear all. Each times out after five minutes while
  the page is running. Workspace edits, a reader experiment, unsupported
  checks, switching projects or settings, reload, invalidation and
  navigation clear this state. Existing result and record lifetimes remain
  separate. The owner summary excludes temporary warnings.
- The ordinary lookup comparison covers three plain texts. Attributed
  records, optional labels or topics, a second reading, different record
  counts and experimental reader calls cannot teach this warning. The
  application can still display a reminder about the visible evidence.
  Input length, domain and style can differ from the study even within
  the eligible group.

## What counts as evidence

[Decision 104](104-task-requirements.md) remains the basis for the shared
task map. The model must perform the actual job under the stated budget.
Checking one offer differs from finding every eligible candidate. Writing
with an anchored quote differs from reproducing a reference quote exactly.
Preserve separate results for both. The new comparison includes Gemma 256
for review research even though that particular setting cannot be selected
for reviews in the owner app.

[Offline replay](../../scripts/alpha-five-preflight-report.ts) assumes an
owner notices every strict error on assigned work after a fixed delay.
The app never sees that answer key, never blocks work under this policy and
does not retain an inbox of old answers for later feedback. Browser tests
demonstrate the boundary. They do not measure whether reminders help people.

## Next decision

A better system should distinguish the **likelihood** of a failure from the
**consequence** of a failure. Require gains against asking the owner equally
often at random within each task. Charge for the effort of corrections,
grade missing qualifications independently and measure real feedback delays
before considering automatic assignment. A one-off result within one model
family cannot set a universal minimum capability.
