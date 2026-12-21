# 102 · Preserve an optional heading alongside a project fact

Alpha 5 synthetic preview · 21 December 2026 · [Owner guide](../alpha-5.md#keep-the-heading-with-a-project-fact) · [Experiment](../experiments/EXP-123.md)

## Why keep a heading?

A passage such as “We filled 72 bottles” can refer to an entirely different batch than the one the owner has in mind. The [previous comparison](../experiments/EXP-122.md) favored including owner topics. We want to know whether preserving more of the original document's scope helps when the filing topic is insufficient.

## Decision

**Project update v3** lets an owner preserve a short original heading when saving a confirmed fact for one objective. The owner can copy it explicitly or split the first line from a pasted update. Preview the two fields before saving. There is no import, background extraction, model generation or independent verification that the heading actually accompanied this text. A copied heading may mislead. The existing attributed statement workflow keeps its separate evidence rules.

The encrypted workspace holds a map keyed by the note ID. Keeping the map apart from ordinary records avoids silently adding names, dates or document structure to existing prompts, project reports, ranking, learning or collaboration. The owner's private view and explicit summary export include the map. A separate current-project projection filters out ineligible facts and headings referring to unavailable contributors. Forgetting the heading preserves the note. Correction creates a new note identity. Removing a note, rolling its clock before creation, reaching the current-use deadline or reaching retention removes the old association. A dispute blocks use while the record remains inspectable. Workspaces containing headings require format 21. Older workspaces are supported.

**Memory lookup v3** can include the displayed project topics and headings in one explicitly approved lookup. The server verifies the project, freshness, scope, exact record IDs, order and projected texts. Keep source labels, general notes and automatic trial behavior out of this mode. One local call uses the owner's existing reader and budget. A heading cannot supply an answer span or authorize action. The owner can read these fields manually with no model.

Distinct passages can share a heading. When the heading option is selected and this occurs in the preview, the interface asks the owner to compare those passages. This warning was added after the insurance disagreement in EXP-123. It cannot determine which passage is accurate, and does not change model scores. It misses disagreements between different headings.

## Alternatives and follow-up

A single longer passage is simpler but would also expose the heading anywhere the passage is authorized. The original owner topic remains the lower-disclosure alternative. A synthetic indexing check measures whether the heading changes retrieval separately from the answer comparison. It does not activate indexing. Leave the [Memory Evolver](101-memory-context.md) unchanged until a method can improve grounded answers without sacrificing clarification on ambiguous evidence.

Track exact answer and citation, disagreement handling, failure to abstain, first rank, coverage, disclosed bytes, cost and reversibility. Never credit an answer solely for citing the intended record.
