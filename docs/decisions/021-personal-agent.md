# 021 · Personal learning with owner-reviewed notes

Accepted for the local rehearsal · 14 December 2026

[Decision 022](022-encrypted-recall.md) updates storage and adds a separately approved local model comparison.

## Context

The visit planner asks for capacity and district. Lee can revise a fixed checklist. Neither feature helps either participant revisit their own goals, distinguish a preference from a requirement or reconsider earlier answers in a later conversation.

## Decision

Give the organizer and the adviser a private conversation in each workspace. The browser uses [local rules](../../src/understanding.ts) to propose extracts from the owner's words in English and Spanish. The question actually shown supplies context for short answers. The UI distinguishes a contextual inference, a suggested extract, an owner-confirmed note and an owner correction. Confirmation records what the owner wants the agent to remember. It establishes no objective fact about a person.

Conversations stay in the tab until cleared or closed. The organizer can explicitly copy the existing project goal into the private draft. Ordinary project data, incoming messages, human replies and peer profiles are never ingested automatically. No model provider, discovery service or remote agent participates.

Only the owner can save a reviewed text and category for future private questions in that workspace. Choose one hour, one day or seven days. The local rehearsal limits each workspace to twelve notes of at most 240 characters each. Pause, resume, correct or forget individual notes. Corrections replace text without retaining the prior version or extending the deadline. The owner can correct it again. A paused note remains visible for management. A conversation can exclude all saved context.

Saved notes can change which question comes next and surface possible differences. Related topics are weak evidence. The owner decides whether earlier statements apply. No note can change a project, publish an offer, select a contact, send a message, alter a checklist or authorize an agent action. [Connection consent](014-mutual-connection.md) and [transport decisions](020-resonance-channels.md) remain independent.

## Alternatives and consequences

A shared profile would let one relationship influence another. Automatic transcript storage would retain rejected inferences and information about others. Provider-based analysis would need a separate permission boundary. We chose a limited, inspectable local implementation. A single trusted developer can still read the synthetic database. See the [threat model](../threat-model.md#private-agent-notes).

## Review

Revisit after evaluating unfamiliar conversations, conflicting preferences and incorrect attribution. Before supporting real personal data, prove device protection, retention and deletion across backups, clock handling, and safe recovery. Cross-workspace use and any delegation need explicit new decisions. See [EXP-015](../experiments/EXP-015.md).
