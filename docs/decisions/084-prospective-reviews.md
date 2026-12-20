# 084 · Compare private question orders during ordinary reviews

20 December 2026 · Alpha 3 local preview · [EXP-103](../experiments/EXP-103.md)

## Decision

**Harness Evolution v7** adds an optional randomized evaluation to the [v6 procedure learner](083-procedure-evolution.md). It can vary which two unresolved requirements are asked first. That is its only new authority. The ordinary order and the passive v6 trial remain available. No existing permission enables randomization.

In [EXP-102](../experiments/EXP-102.md), asking in one direction often left other orders unevaluable. Treating every unobserved fact as true could reward the wrong method. Asking people to continue after a blocker would impose work purely for grading. Instead, compare question orders across different future reviews, retaining the original conservative checks on each observed record.

## Protocol

1. The owner separately approves variation and optionally allows subsequent automatic use. The [local schedule](../../src/prospective.ts) is drawn once before any answers and saved with the trial. A new list must start with three to six unknown checks on the current contender. Only one list may occupy an assignment. A concurrent list keeps ordinary guidance. The owner can stop or delete at any time.
2. On the first eight resolved lists, shuffle three original, three reverse and two first-and-last orders. Keep the remaining questions in ordinary order and stop on the first failure. Never request facts to complete an evaluation label. Use the same search and training audit as v6. End the trial on failure. Freeze one qualifying proposal.
3. On the next sixteen supported lists, use four shuffled blocks. Each contains one turn for each simple order and one for the candidate. Missing categories or too many unfamiliar items retain ordinary order and consume no turn. A paused or replaced unfinished list ends the trial. So does a confirmed miss where both proposed checks passed and a different requirement failed.
4. Require the unchanged [v6 audit](../../src/procedure.ts) on later feedback, including conservative comparisons against all three simple orders and the fitted unconditional rule. Separately verify the actual answer sequences against their assigned orders, including the unseen suffix after a failure. Require four of four early resolutions on candidate turns, strictly more than each other order, with no more answers in aggregate either through question two or through stopping. The observed comparison cannot override the replay. Four trials per order do not establish statistical significance.
5. The owner reviews the proposal before further use unless automatic application was explicitly selected. The active method can serve at most eight more supported lists. A verified avoidable failure withdraws it immediately. This trial ends after one version, 32 recorded reviews or 24 hours, whichever comes first. Earlier evidence or project deadlines shorten the grant. It cannot grant an extension.

## Scope and measurement

[Owner edits](../../src/first-owner.ts) validate the current question. Changing the order cannot change rank, reveal a new fact, make a decision, expand permission, choose a recipient or send a request. Corrections and deletion of tracked evidence invalidate the trial. The trial is unavailable to connected participants. Encrypted owner format 10 preserves trial schema 4 including assignments and counts. Previous records remain readable. Trial data are excluded from owner downloads and the shared project view. Stopping restores ordinary guidance while allowing inspection. Deleting the trial leaves project evidence under its own lifecycle.

Measure qualification, early resolutions, paired gains and losses, answers through stopping, distribution of added work, and losses before withdrawal. Count the cost of exploration even for owners who never qualify. An existing order can be cheaper. Keep this explicit opt-in while the frequency of eligible reviews and value for people remain unknown.
