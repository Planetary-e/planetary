# 010 · One optional local question

Accepted for synthetic local evaluation · 14 December 2026

## Context

A person may describe an activity without saying whether they want to learn it, hire someone or borrow equipment. Two people can use the same words and need different outcomes. A second desktop search would expose another fingerprint. Manual capability fields require participants to anticipate the distinction.

## Decision

Extend [Decision 009](009-text-suggestions.md) with an opt-in review action. Return an unverified suggestion only with a clear lead. With weak evidence abstain. In between, offer the requester a single neutral question with an explicit skip action. Let them answer in their own words. Use the approved reply only inside the trusted local evaluator, on the subset already eligible for this search. Never broaden access or send a second search automatically.

The operator supplies separate purpose and expiry checks for each participant action. The requester may decline or cancel. An offer owner may revoke eligibility at any time. A suggestion provides no permission to contact, learn, disclose or open a task. Preserve the existing browser contact checks and keep the previous text rule for comparison.

## Consequences

The [experiment](../experiments/EXP-006.md) shows that the added information can change the outcome. It also shows high prompt frequency and uneven abstention. A follow-up cannot recover candidates missing from retrieval or excluded by the initial language checks. Do not silently relax the threshold on refusal. Revisit before making this a default, with independently judged examples, a prompt budget and tests of ambiguous refusals. For separate machines, evaluate [local refinement in Resonance](https://github.com/Planetary-e/resonance/issues/49) and the [privacy boundary](../threat-model.md#local-clarification).
