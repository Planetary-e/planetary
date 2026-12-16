# 034 · Private questions for the owner before drafting

15 December 2026 · Local prototype

[Decision 035](035-owner-evidence.md) narrows the selected-note check to the notes alone and revises how owner input reaches verification.

## Context

An owner may know something that was never recorded. A peer may lack permission to see it. Asking the peer first can expose a private assumption and create a needless interruption.

## Decision

Either owner can request one [private question](../../src/consult.ts) before planning, assessing fit, contributing or combining. Use the reviewed inputs for that action or limit the model to the owner's objective and criterion or received question, plus selected notes. The narrower check requires a valid note number for a question and excludes lessons and peer answers. Display the cited note. Treat each question as untrusted text. Silence has no bearing on whether the objective is feasible.

Use the quick local budget and check current evidence and permissions again after inference. Allow the owner to skip, clear or type an observation. A separate action uses the reviewed private context under [Decision 033](033-local-deliberation.md). Joint drafting still requires the [independent check](032-constraint-verification.md). A question cannot grant consent, change the deadline, save a lesson, release an answer or start another action. Every outgoing message remains separately reviewed.

## Alternatives and consequences

Automatically pooling notes would put private records in a different trust boundary. Automatically sending a generated question could disclose an owner's intentions. Keep manual collaboration and voluntary upfront context available. Questions may waste time, repeat sensitive information or overlook a restriction. An owner may need to remove details repeated in a proposal before sharing.

## Review

[EXP-035](../experiments/EXP-035.md) found fewer unnecessary interruptions with the note check and some additional missed information. Keep both checks optional. Reconsider after measuring final outcomes, owner effort and missed vetoes with independent participants.
