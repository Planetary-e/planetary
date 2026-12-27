# 135 · When the Talker can finish

26 December 2026 · Experimental · Extends [134](134-conversation-updates.md)

## Context

A direct answer often took one call where the project agent took four. [EXP-165](../experiments/EXP-165.md) found two separate failures. Rigid phrase matching missed ordinary requests and the Judge could end a conversation without explaining the missing evidence. Shortening every turn would also suppress opportunities to discover useful software or review changes.

## Decision

Keep the standard dispatcher by default. Test a project preference on an already configured personal Mac ChatGPT route. It selects a way of answering, never a provider or a disclosure grant. No additional inference service. Exclude custom roles, scheduled work, one-off sends, guest work and public-only sharing. Store the preference with local project execution settings until the current scope expires. Recheck project and route, discard on clock rollback or project closure and support immediate restoration between requests.

Arithmetic still runs locally first. For at most 600 UTF-8 bytes containing an explicit span, allow the Talker to judge whether one text transformation suffices. It sees just the new message. Keep a local veto on recognized action, uncertainty and context cues, active record updates, repeated operations eligible for tool discovery and recent corrections of similar work. A veto requests judgment. It never gives permission. Some languages and paraphrases will evade these cues.

Accept only a short single-line text result up to 240 bytes. Reject other fields, delegation, invalid formatting and selected action claims. No specialist, execution, write or approval channel in that result. A bad response goes to judgment. A provider failure, cancellation or changed inputs stop work. The Judge can identify the missing decision on a permission handoff. The host still announces that no action was taken. The standard path remains available after either kind of handoff.

## Learning and alternatives

A local rule looks for a correction after a similar operation in the eligible conversation window. The effect disappears with that evidence or the preference. It can overgeneralize. No model training, generated policy or durable new preference. The owner can still use a direct conversation when a project record, collaboration and tools provide little value.

[EXP-166](../experiments/EXP-166.md) failed the no-loss requirement. Keep the setting limited to the injected synthetic browser rehearsal. No ordinary Mac installation or client request can enable it. Reconsider default activation only after a broader independent study covering mixed requests, misleading action claims, missed tool proposals and repeated corrections in actual product conversations. A model can still produce misleading prose even when execution is impossible.
