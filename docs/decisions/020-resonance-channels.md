# 020 · Evaluate Resonance as the peer transport

Accepted for an isolated experiment · 14 December 2026

[Decision 023](023-resonance-handoff.md) records the updated experimental handoff.

## Context

The earlier discovery boundary in [014](014-mutual-connection.md) and [018](018-post-quantum-identity.md) left Planetary responsible for a second communication stack. Resonance now exports hybrid pairwise channels, encrypted mailboxes, direct transport and recovery. [EXP-014](../experiments/EXP-014.md) carried a synthetic visit task and result through its Node API. The same trial found differences in consent, lifetime, cancellation and retention.

## Alternatives

Expanding the existing private-route implementation would duplicate upstream delivery work. Switching all clients to v2 immediately would allow queued operations to outlive owner decisions. Encoding every task as an ordinary chat message would expose a second persistent history. A separately tested adapter lets both teams decide which guarantees belong in the transport.

## Decision

Evaluate the exported Resonance API as the preferred candidate for delivery behind Planetary's [collaboration interface](../../src/transport.ts). Keep the existing transport as the working reference. Only the synthetic test may carry task data over Resonance. No automatic route change, permission migration, direct address disclosure or access to personal profiles is authorized.

Planetary retains owner decisions, purpose, audience, deadlines, exact task and result validation, cancellation, learning, local records and independent human mailbox consent. A match, an authenticated channel, a relay deposit and a task approval represent four different facts. A receiving agent must check its own grant before acting. Stop future dispatch locally when the owner cancels, even offline. Never extend a deadline to compensate for a clock difference.

## Consequences and review

Track [the six integration questions](../experiments/EXP-014.md#joint-review) against observable outcomes. A supported upstream policy, an application adapter or a revised design can each satisfy a requirement. Keep unresolved behavior visible even if upstream closes an issue as out of scope.

Before replacing the reference, prove independent peer verification and device key protection, selective consent, bounded retention, and terminal cancellation across restart and route changes. Re-run the workflow, isolation, recovery, mailbox and network tests with separate processes and both operating systems. Require explicit permission before exposing addresses through ICE. Keep failure visible when the selected route lacks an essential guarantee.
