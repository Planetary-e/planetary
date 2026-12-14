# 019 · Linux TPM 2.0 key protection for loopback trials

Accepted for local rehearsal · 14 December 2026

## Context

[Decision 018](018-post-quantum-identity.md) introduced channel-bound signatures and an Apple Secure Enclave provider. A second operating system should interoperate without identity translation, disclosing device details to peers or reducing the local signing requirements for a private route.

## Decision

Independent Linux nodes use the [TPM provider](../../src/tpm.ts) by default. Generate an independent random AES-256 key for each relationship and seal it to a TPM 2.0 storage parent. Encrypt both the ML-DSA-65 and P-256 private keys together with AES-GCM. Authenticate the versioned domain, role and sealed blob. Verify both recovered keys against the existing pinned certificate format. Generate certificates using a pipe with no plaintext key file.

The [Linux helper](../../scripts/tpm.py) uses the system Python TPM bindings, the kernel resource manager at `/dev/tpmrm0`, a transient ECC owner primary and a non-duplicable child. A salted HMAC session protects the sensitive command or response parameter. Release only this operation's transient resources. No persistent handle, owner credential or hierarchy change is required. An incompatible owner configuration stops setup.

Signing occurs in Node after unlock. The local account, executable code and process memory remain trusted. Restrict this profile to loopback. Keep the existing private-route requirement for Secure Enclave signing. Keep all device claims out of discovery and peer messages. The user may select the separate software test profile explicitly. Existing hardware policies persist across ordinary loss, rotation and recovery.

## Alternatives

A plaintext fallback would silently weaken key custody. Remote signing would introduce another authority and network dependency. Treating TPM sealing as equivalent to hardware signing would misstate which processes can use a key. The emulator belongs exclusively in isolated tests.

## Consequences and review

The proof exchange and consent gates remain unchanged. The TPM offers no check per signature, user-presence check, measured-boot policy or remote attestation. Once unlocked, a running process can sign even if the device becomes unavailable. [EXP-011](../experiments/EXP-011.md) uses an emulator. Review on a physical Linux device before claiming hardware validation. Reconsider private-route eligibility only with evidence for an appropriate hardware signing provider and an independent policy review.
