# 052 · Ask before replacing a related lesson

18 December 2026 · Local prototype · [EXP-064](../experiments/EXP-064.md)

## Context

[Decision 051](051-lesson-lifecycle.md) made explicit corrections safe. It relied on the person knowing which entry needed correction. A new observation can also describe an exception, a different object or another event.

## Decision

**Method and relationship learning v3** checks for possible changes on **Save private version** in the collaboration form. [Local rules](../../src/lesson-review.ts) compare the proposed wording with active lessons in the same scope. They look for changed quantities, polarity, order, review priorities and explicit substitutions. Some changed conditions trigger a question about scope. English and Spanish support is partial.

A possible match pauses the write. Planetary shows one question, the proposal and each matching version with a short explanation, assessment and expiry. Nothing is preselected. The owner can replace one version, save separately or go back to editing. An unmatched save remains independent. Manual correction stays available. A separately logged source observation is an event and retains its prior behavior.

## Authority boundary

- Compare in the owner's workspace. No model, remote classifier, contact, publication or peer disclosure receives the private comparison. Relationship access still checks the existing channel for revocation. No consent or quota changes.
- The [workspace API](../../src/work-api.ts) authenticates the proposed text, reason, assessment, scope, work revision, active IDs and offered choices with a process-local review token. It recomputes these at confirmation and checks the chosen ID. A changed or expired candidate cannot silently become an independent save. The token grants no authority outside the existing local owner action.
- Replacement uses the original assessment, scope and deadline. It creates a new encrypted version and retires only the selected entry. A new version needs fresh selection before use. A separate save has its own 24-hour lifetime. The review does not modify the owner's notes, the other participant's knowledge or agentless mail.

## Alternatives and consequences

Asking on every save adds interruptions. Automatically replacing a similar entry could erase a meaningful distinction. The local rules are inspectable and require no inference, but miss paraphrases and can confuse repeated events or numbered objects with constraints. A quiet save gives no guarantee of consistency. An owner who deliberately keeps two conflicting lessons must still choose which applies.

## Review criteria

Measure exact candidate sets, missed changes, incorrect interruptions, extra candidates and any retirement without explicit confirmation. Review again after independent testing on paraphrases, multiple languages and actual owner decisions. Time saved, fatigue and final answer quality remain unmeasured.
