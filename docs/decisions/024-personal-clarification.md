# 024 · Clarify uncertain memories with the owner

14 December 2026 · Synthetic local trial

## Context

[Decision 022](022-encrypted-recall.md) introduced optional model comparisons within one private notebook. A binary relevance decision combines uncertainty and irrelevance. It can miss what someone needs or recommend a note outside its original context. Asking about everything would burden the owner.

## Decision

Keep the original comparison as the default. The owner can select **Ask me about uncertain context** before requesting a comparison. With that option enabled, compare the model's decision with local wording and context. A model suggestion involving changed scope or another person can trigger a question. Brief contextual references and references to prior situations can prompt clarification even when the model finds no match. These are fallible rules, with no calibrated probability. Ask about at most one selected note per comparison. Withhold unresolved cases. A person can also choose one note and ask for a context check directly in the tab without running a model.

The question names the note and refers to the displayed last message. The person can answer in English or Spanish, skip or revise. The interface previews its interpretation before applying it. The owner can accept it or choose explicitly to include or leave out the note. A clear answer changes how the current private question uses the note. An uncertain reply withholds it. A response stays in the tab. Neither the reply nor a model suggestion can alter durable state. A separate review lets the owner edit the wording and explicitly confirm a replacement note for future conversations. A complete first-person statement may appear as a proposed extract beside the original. Otherwise the owner writes the replacement. The existing authenticated correction keeps the original deadline, scope and pause state.

Changing the message, notebook revision, active note set or workspace invalidates local clarification state. A discarded correction or a new selection for comparison keeps the existing exclusions on that message. Return to topic rules explicitly to reset them. Disabling recall or closing the conversation discards it. Corrections, pauses and deletion remain available. No grant, publication, collaboration state, task or communication is changed.

## Alternatives and consequences

Recording the transcript or inferring a permanent exception from one answer would conflate a local decision with durable permission. Retaining separate hidden rules would make correction harder. Keeping one visible correction under the original expiration limits the ability to model complex exceptions. The browser's conservative parser can misunderstand language, miss references or ask unnecessary questions. Owners can decline or revise. Device, browser and retention limits in the [threat model](../threat-model.md#private-agent-notes) still apply.

## Review

See [EXP-018](../experiments/EXP-018.md). Reassess burden and correctness on new profiles before generalizing to larger sets of memories, longer conversations or additional languages. Evaluate durable learning separately from immediate corrections.
