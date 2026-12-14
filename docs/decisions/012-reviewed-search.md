# 012 · Review the exact search before retrieval

Accepted for synthetic local evaluation · 14 December 2026

## Context

The [earlier one-question policy](010-local-clarification.md) can reconsider only offers returned by the opening search. In [EXP-007](../experiments/EXP-007.md), even a better judge would have missed many suitable offers. A second search with additional details would expose another fingerprint. Asking everyone for extra information also has a cost.

## Decision

Try a [separate pre-search interaction](../../src/before-search.ts). Let a local model classify only the opening. Its choices are a direct preview or one of four optional questions covering outcome, service type, logistics and audience. Give the requester a free-text answer box. Compose the proposed search from the exact opening and answer, separated by a space. Keep the answer out of the question selector. Avoid having a model invent facts, restate constraints or remove negations during rewriting.

Require a fresh, explicit approval for each exact preview, including the direct path. Editing replaces the entire text and invalidates the previous preview. Canceling stops the flow. A requester can remove a private detail and approve the rest. The approved text alone enters search and final local ranking. Retain the owner's eligibility checks and time limits. No suggestion grants authority to fetch an original or contact anyone.

The [previous workflow](011-local-language-judge.md) stays independent. Compare these model decisions with a length rule, never asking and always asking. Neither the browser journey nor a regular search depends on a local language model.

## Consequences

There is a meaningful disclosure difference. An answer to the earlier follow-up stays local to the evaluator. Here, any detail left in the approved wording can influence the search fingerprint. On a network it may reveal intent to an observer. The rehearsal is strictly local. No request may silently fall back to sending the opening or the answer. See the [privacy assumptions](../threat-model.md#pre-search-review).

A fixed menu limits how precisely a question can address the request. Evaluate whether requesters find the question useful, notice sensitive details, edit the preview, or abandon the interaction. The [synthetic trial](../experiments/EXP-008.md) measures the search outcomes under scripted cooperation. Revisit the default only after measuring those human costs.
