# 018 · Channel-bound ML-DSA-65 identities and local key protection

Accepted for local rehearsal · 14 December 2026

[Decision 019](019-linux-tpm.md) adds a Linux provider for loopback rehearsals.

## Context

[Decision 015](015-node-authentication.md) pins a certificate per relationship. [Decision 017](017-private-routes.md) introduced hybrid key exchange on addressed routes. A copied P-256 key previously sufficed to impersonate a pinned node. Participants need device protection, separate identities across peers and the ability to withdraw when one device is unavailable.

## Decision

Require TLS 1.3 with X25519MLKEM768, reciprocal exact P-256 certificate pins and a fresh [ML-DSA-65 proof](../../src/channel-proof.ts) from each side on **all** peer routes. Keep one independently verified SHA-256 fingerprint per certificate. Its signed subject includes the base64url SHA-256 digest of the raw ML-DSA public key in a versioned organizational unit. It contains no local alias, user name, device identifier or hardware claim.

1. Complete full mutual TLS. Reject session resumption. Derive the 32-byte [RFC 9266 channel binding](https://www.rfc-editor.org/rfc/rfc9266.html) using the TLS exporter and empty context.
2. The organizer signs the SHA-256 digest of the protocol domain, signer role, organizer fingerprint, adviser fingerprint and binding. The first four fields are NUL-terminated. Both sides use pure ML-DSA-65 on this 32-byte message. Each proof consists of a 1,952-byte public key and 3,309-byte signature.
3. The adviser verifies the commitment and signature before replying with its own role-specific proof. The organizer verifies that reply before sending its enrollment identifier or operation. Allow one operation on that same socket. Repeat authentication for each new operation. Refuse missing, reflected, substituted and replayed proofs.
4. Keep connection acceptance, task disclosure and result sharing separate. A verified key gives no human consent. Resonance remains limited to discovery and matching.

Use the [local provider](../../src/signer.ts) and [CryptoKit helper](../../scripts/enclave.swift) for independently provisioned nodes by default. Generate distinct signing and wrapping keys per pairing. The protection marker survives ordinary key loss. Hardware failure cannot select the software provider. Explicit software fixtures can run on loopback. Private addresses require local hardware and explicit operator opt-in.

## Alternatives

Waiting for native post-quantum mutual TLS certificates would retain classical-only authentication today. A reusable signature on a static identity would allow replay. A shared device key would link otherwise independent peers. A mandatory biometric prompt for every operation would interrupt unattended receipt and withdrawal. Use device-only access after first unlock for the local rehearsal and review it with participants before wider use.

## Consequences and review

The proof exchange adds a round trip and 10,522 bytes of proof bodies per operation. The classical TLS key enters process memory. A compromised local account may invoke the signer. Each peer verifies possession, with no remote attestation. [Hardware requirements and key custody](../post-quantum.md#key-custody) apply independently on each endpoint. Existing classical identities require [explicit replacement](../local-network.md#stop-trusting-a-peer-or-replace-a-key).

Review the protocol independently before real data use. Revisit when native TLS support, a second platform provider, stronger user-presence requirements or physical-device performance evidence become available. [Local results](../experiments/EXP-010.md) cover one machine.
