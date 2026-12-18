# Decision 048 · Executable drafts

16 December 2026 · Local prototype · [EXP-056](../experiments/EXP-056.md)

## Context

[EXP-055](../experiments/EXP-055.md) found that fluent restatements could pass automated grading. A request to include a rule can sound like an instruction while leaving the rule itself undefined. Team synthesis previously made a single call with a 28-word instruction. The personal loop could accept a draft on the model's assurance alone.

## Decision

**Doer v2** drafts a ready-to-use artifact or a method that a person can execute. For open-ended plans and joint answers, use the existing detailed schema with a 75-word instruction. Ask for explicit operations, choices, calculations and a check of the outcome. A proposed rule is a design choice. Facts, permissions and claims of completed work still require evidence. Preserve the specialized contribution and owner-judgment paths, explicit options and the short labeled-choice path. Measure usable first drafts, restatements, violations and token cost.

**Reviewer v2** checks whether the response supplies the missing work. A [local check](../../src/execution.ts) catches certain copies, instructions to write an artifact and vague references to rules. The check is conservative, language dependent and fallible. It can require reconsideration. It cannot certify correctness. The model separately checks whether the proposal itself delivers the result. Measure restatements sent back, valid drafts retained, clarification requests and the paired benefit or harm of revision.

- In the [personal loop](../../src/deliberation.ts) a positive model judgment cannot clear a detected restatement. Preserve the bounded draft count, repeated-draft stop and escalation to the owner. Never apply the restatement check to a contributor faithfully reporting a record.
- In [team synthesis](../../src/team.ts), keep the direct path for explicit A/B/C choices. A single token, a possible withdrawal or a stopped draft bypasses additional work. Other drafts receive a fixed correction for an obvious restatement or a semantic review of just the proposal against the original inputs. Ask the owner if evidence is missing. On a revision, send back just the proposal and one bounded correction as untrusted data alongside the approved inputs. Allow one rewrite. Flag a persistent detected restatement for the owner. A revised answer receives no further model review.
- Recheck the live records, original deadline and permissions before every additional call and before returning. Nothing is sent to participants, executed, stored as memory or granted new authority. The output remains a private draft. The Reviewer cannot override any participant's withdrawal or decide for the owner. Detecting cancellation language in model inputs is separate from enforcement of signed decisions.

## Alternatives and consequences

A longer word allowance alone cannot identify omissions. Unlimited rewrites risk drift, extra cost and running past a grant. The chosen design uses at most three calls for a team request under the same deadline. Cache policy and model weights remain unchanged. Difficult work may time out. Valid short instructions can resemble the input, and a fluent but empty paraphrase may evade both checks. A local warning is not a permission barrier.

Revisit if review causes frequent regressions, if the cost of a correction outweighs first-draft gains or if independent human reviewers disagree on actionability. Test additional languages and longer multi-turn tasks separately.
