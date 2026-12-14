# 015 · Independent node authentication

Accepted for the local rehearsal · 14 December 2026

[Decision 018](018-post-quantum-identity.md) updates authentication, key storage and TLS requirements for every peer route.

## Context

The [local network](007-local-network.md) used a shared bearer credential between Alex and Lee. It could not prove possession of a separate key on each node. A matching suggestion must never establish trust. The [mutual connection](014-mutual-connection.md) remains a separate decision about one offer.

## Alternatives

First-contact trust would let a substituted endpoint become the trusted peer. A shared certificate authority would require an issuer, enrollment rules and revocation service. Explicitly exchanging two public certificates is practical for testing one independent pair and requires no third party.

## Decision

Each operator creates a P-256 key and a 90-day self-signed certificate with the local [identity tool](../../src/identity.ts). The certificate uses the same reserved DNS name on all nodes and a role-specific extended key usage. Each operator checks the other certificate's SHA-256 fingerprint independently before pinning it. Only the single-operator synthetic demo provisions both peers on first use.

[Planetary transport](../../src/peer-tls.ts) opens a fresh TLS 1.3 connection for each operation. Alex initiates and Lee responds. Both sides require a trusted certificate and check the exact leaf fingerprint. Lee requests a client certificate. Alex checks the server name and pin before sending application data. Resumed sessions are rejected. See the [Node TLS API](https://nodejs.org/api/tls.html) and [HTTPS client options](https://nodejs.org/api/https.html). The owner HTTP service never handles peer tasks.

A local digest binds the [store](../../src/storage.ts) to the current enrollment. Alex includes a random enrollment ID in a TLS-protected header. Lee records it separately from the profile and retires the previous connection on seeing a new enrollment, even when Alex kept the same key. This ID can link operations within one pairing. It grants no permissions. Old profiles without a binding lose earlier approvals on first use. Neither certificates nor this ID enter matching, prompts or mail.

The [connection protocol](014-mutual-connection.md) still requires both owners to agree to one offer and the organizer to release a task. Lee separately decides whether to share a result. Sam controls an independent test mailbox. Resonance handles only publication, matching and withdrawal.

## Consequences and review

The [operator guide](../local-network.md#run-two-independent-nodes) covers offline verification, revocation and replacement. Unpinning stops future local peer operations. It cannot revoke a remote copy or announce a change to an offline peer. A new pin requires a restart. The other node may retain its previous view until a new enrollment arrives, it disconnects locally or the lease expires.

This tests one role pair on loopback. [Decision 016](016-multiple-peers.md) extends the design to multiple independent pairings. Before connecting physical machines, review key storage and recovery, bootstrap for strangers, routing, denial of service, clock skew and metadata exposure. Revisit the single-pair store and per-operation connections before supporting multiple peers. See [residual risks](../threat-model.md#node-authentication).
