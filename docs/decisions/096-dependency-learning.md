# 096 · Separate the need for help from a matching offer

20 December 2026 · Alpha 4 preview · [EXP-116](../experiments/EXP-116.md)

## Context

[EXP-115](../experiments/EXP-115.md) exposed two opposite errors. A volunteer directory can match a word in a private report. A person may need help from a profession absent from the directory. Reusing the match as the learner’s signal made both mistakes persistent. A separate problem was the artificial ceiling on learning. An owner might repeatedly add a check that was absent from the five reminders.

## Decision

**Dependency review v1** estimates whether completing the immediate deliverable requires another person. The first estimate uses local language cues. The owner can ask Gemma for a separate offline assessment using only the displayed objective and success criterion. The model returns solo, outside or unclear and a verbatim supporting span when available. Scope selection has no authority over contact policy. Treat evidence as a pointer, never proof. Either prediction can be corrected before starting work. A correction invalidates a prior draft. Keep an explicit solo restriction across criterion edits. An unconfirmed suggestion is separate from the owner’s decision.

The offer directory remains available independently. When help is unnecessary or uncertain, show potential matches only on request and leave them out of the report. When an owner requires independent work, suppress both offer requests and a paired connection. Requests that prohibit contact remain restricted even if a model says another person is needed. Language rules are incomplete. Every message and connection still needs explicit consent. Preserve the refusal and expiry policies.

**Harness Evolution v20** uses the dependency decision for new browser studies of check order. Do not apply a learned order or score it on an unresolved scope. Preserve the older directory-based scope for previously granted v19 studies and comparison runs. Forgetting the grant and opting in again starts fresh.

**Verification step learner v1** is an independent opt-in. A completed owner-added task must contain the exact confirmed success criterion once. Extract the words before and after that variable using a small vocabulary of verification language. Keep encoded words and private keyed equality tags in the encrypted grant. A template is a new combination of words and one slot. It is not arbitrary code, a semantic paraphraser or an independent verifier.

Two matching successes with different criteria freeze a candidate. A later project in the same scope with a different criterion must independently supply the matching check. Do not show the proposed wording in the interface before confirmation. Only an owner can then activate that version. A fresh eligible project receives a private suggestion. Adding it requires the owner to accept the exact current text. It never completes the check, runs a tool, changes a permission, contacts someone or becomes a positive training case. An omission or setback when the check applies retires it. Owner controls include undo, stop and forget. A change to the criterion or scope invalidates an accepted suggestion before completion and excludes that example. The two learning grants each expire after seven days and stop at 24 observations. The format 15 vault reads earlier workspaces. Earlier binaries cannot read the upgraded record.

**Reviewed contribution v2** lets the owner privately associate one free-text question with an open task. The peer may label its answer as support, obstacle or uncertainty. Only the question, optional answer label, response and protocol fields cross the local channel. On owner review a temporary assessment relates that reply to the task. The label cannot assert completion or authorize work. The original quotation check, independent email record and application-level withdrawal rules remain unchanged.

**Private example v1** is an explicit alternative to drafting a plan. The same optional offline Gemma worker receives the exact reviewed sources. A smaller output schema asks for the work itself and an observable trial. The trial is a suggestion, never a tool call. Direct delivery language in a proposed trial becomes a private review task. A reconsider response with contradictory tasks is suppressed. Objective grounding also checks a narrow subset of explicit integer arithmetic. It cannot certify factual accuracy. Keep the owner in control of inspecting the result and replacing or discarding it. Restore the ordinary outline when the model is unavailable.

## Alternatives and review

Always using a saved order is cheaper on stable work. A manually authored conditional preference using the same classification tied learning in the replay. Prefer that simple approach when the owner knows the rule. Opt-in learning is for discovering repetitions in ordinary work. Neither new mechanism justifies an inference subscription. Reassess ambiguity, non-English wording, evidence quality and confusion about the two learning grants with independent participants before extending scope. Retain setup costs, false transfers and omissions in future comparisons.
