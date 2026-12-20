# 082 · Use private check resolution as feedback

19 December 2026 · Alpha 3 local preview

## Context

[Harness Evolution v4](081-outcome-learning.md) needed 512 explicit reports to save 24 private answers in one synthetic workload. The owner remains the authority on the broader project. There is a narrower question the software can answer from events it already validates. Did the chosen question order settle the private requirements for this option within two answers?

## Decision

**Harness Evolution v5** adds a separate, optional source of feedback for the existing question-order policy. Earlier grants retain their original scope. The owner explicitly approves automatic scoring for a maximum of eight options and 24 hours. Project deadlines, live evidence and reserve expiry can shorten the grant. It cannot change a permission, approve an option, mark a project complete, initiate contact, create a tool or call a model.

The [local policy](../../src/outcome-learning.ts) starts with the owner's chosen direction. Bind the eligible project and option on the first approved yes or no answer to the displayed question. At least two live private checks must be unresolved on that contender and a manual override takes precedence. The [owner edit](../../src/first-owner.ts) validates the answer and computes the result in the same revision.

| Evidence within the budget | Result for this option | Next eligible order |
|---|---|---|
| A confirmed no | Ruled out | Repeat |
| Every private condition confirmed | Private checks satisfied | Repeat |
| Two answers and private checks remain | Unresolved within budget | Reverse |
| Only one yes with open checks | Pending | Wait |
| Pause, interruption or a decision before resolution | No score | Stop an active attempt |
| Expiry or deletion | Remove trial | Restore previous guidance |

A pause before the first answer creates no attempt. Additional answers on the same option cannot earn another score. A replacement offer starts a new opportunity and marks the earlier observation as historical. Revising a contributing project or editing or forgetting the contributing checks clears the dependent trial. Owners may stop or delete at any time. A client cannot submit a score, change one directly or use a note, shared decision, message or connected answer as evidence. Ordinary decisions and outcome notes remain available.

The owner record uses encrypted format 8 with backward reads. The trial stores local project and option positions, method, times, answer count, result reason and replacement status. An exclusion reason can reveal a negative answer. No question text is copied. The trial is excluded from connected views, briefs, model projections and owner downloads. Deleting the trial leaves the separately authorized project checks intact. As before, someone controlling the host or a backup may have access.

## Alternatives and review

Keep the original order by default. [EXP-101](../experiments/EXP-101.md) measures exact sequence agreement with fully reported results, paired gains and losses, answers and additional reports. A fixed strategy checking both ends was stronger on the new workload. The status computation verifies consistency with recorded answers. It cannot verify the truth of an answer or infer human benefit. Retain owner judgment for objectives without an independently observable success condition.
