# 017 · Explicit private routes and recovery after key loss

Accepted for local rehearsal · 14 December 2026

[Decision 018](018-post-quantum-identity.md) updates authentication, key storage and TLS requirements for every peer route.

## Context

The [multiple-peer design](016-multiple-peers.md) bound every participant to loopback. A physical trial requires an operator-selected route, reliable withdrawal after disconnection and a safe response to lost keys. [Recent guidance](../post-quantum.md) also distinguishes long-term confidentiality from identity authentication.

## Alternatives

A wildcard listener would expose additional interfaces. DNS and automatic route discovery would add resolution and trust dependencies. Automatic retransmission after an outage could disclose task data after a participant changes their mind. Restoring a missing private key from a file alone would let an old copy reactivate an enrollment.

## Decision

Bind a named relationship to the adviser's literal private IPv4 address and port in the existing pin record. Require a separate launch opt-in outside loopback. Allow explicit loopback for the same TLS policy in local tests. Require hybrid key establishment for every explicitly addressed route and retain the independent P-256 certificate pins. Fail closed without a classical fallback on that route. Keep the owner service, test mail and SMTP on loopback. Resonance remains limited to discovery and matching.

Preserve trust and local controls during network outages. Recheck the deadline before writing a packet after a handshake. Checkpoint the original task ID before sending and reconcile unknown delivery on explicit retry. Close locally first and retry an unacknowledged withdrawal only on the same enrollment while it is valid. A replacement relationship never receives the old closing packet.

When the private key is observed missing and the public certificate remains, record the loss locally. A restored file cannot resume the enrollment. Require explicit unpin, a fresh key, independent fingerprint verification and fresh permissions. Only the other owner can revoke a copy still trusted on their node.

## Consequences and review

The [trial procedure](../machine-trial.md) assumes stable private routing and synchronized clocks. Address changes require new enrollment. A private address alone does not establish identity or restrict all network paths. This design does not provide NAT traversal, automatic peer synchronization, remote deletion or post-quantum identity signatures. Revisit after a controlled two-device trial and review runtime support, recovery usability, network metadata, denial of service and signature migration.
