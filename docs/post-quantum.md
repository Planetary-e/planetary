# Post-quantum migration for Planetary

Research and implementation status · 14 December 2026

**Every Planetary peer channel now requires hybrid key exchange and separate ML-DSA-65 identity proofs.** An observer can retain encrypted traffic for later analysis. This matters before anyone can actually break today's public-key cryptography. The [European Commission's overview](https://digital-strategy.ec.europa.eu/en/policies/post-quantum-cryptography) describes this risk. The local rehearsal uses synthetic information only.

## Recent guidance

| Organization | Recommendation and scope | Implication for Planetary |
|---|---|---|
| [NIST, final IR 8547, October 2026](https://csrc.nist.gov/pubs/ir/8547/final) | Map vulnerable algorithms to replacements. For specified high-impact US federal systems, the [updated timetable](https://www.nist.gov/news-events/news/2026/10/nist-report-provides-guidelines-transition-post-quantum-cryptography) separates 2030 key establishment from 2031 digital signatures. Hybrid deployment is an option with a resource cost. | Track key exchange and authentication independently. Benchmark connection time, memory and bandwidth on actual devices. |
| [UK NCSC, annual review, 3 November 2026](https://www.ncsc.gov.uk/collection/annual-review-2026/securing-backbone-society/moment-of-choice) | Aim to inventory dependencies and plan by 2028, migrate priority uses by 2031 and finish by 2035. | Keep an inventory with owners, upgrade tests and a way to retire old profiles. |
| [European Commission and NIS Cooperation Group, updated 25 November 2026](https://digital-strategy.ec.europa.eu/en/policies/post-quantum-cryptography) | The roadmap asks Member States to begin by the end of 2026 and move high-risk uses as early as feasible, by the end of 2030. | Prioritize externally reachable services and material that needs long-term confidentiality. |
| [Canadian Centre for Cyber Security, 5 December 2026](https://www.cyber.gc.ca/en/guidance/advances-artificial-intelligence-reinforce-need-prepare-future-cryptographic-threats) | Inventory cryptographic dependencies, engage vendors, prioritize sensitive and hard-to-replace systems and design for secure upgrades. It calls for high-priority migration by 2031 and remaining systems by 2035. | Include the Node runtime, its linked OpenSSL library, the certificate tool, discovery software and future device key stores when testing upgrades. |
| [ANSSI, post-quantum FAQ](https://cyber.gouv.fr/enjeux-technologiques/cryptographie-post-quantique/faq-pqc/) | Strongly favors combining conventional and post-quantum mechanisms during the transition, particularly for lasting confidentiality. | Use the TLS provider's integrated hybrid group. Keep application code out of algorithm composition. |

These dates describe the issuing organizations' audiences and priorities. They do not establish a deadline for this project or predict a date for a quantum attack.

## Inventory and next checks

| Boundary | Current behavior | Remaining work |
|---|---|---|
| Planetary peer session | [TLS transport](../src/peer-tls.ts) restricts every peer route to TLS 1.3 and X25519MLKEM768. This combines X25519 and ML-KEM-768. | Verify interoperability across OS builds, runtimes, network paths and device classes. Require mutual agreement for any future change. |
| Authentication and recovery | Each SHA-256 certificate pin binds the P-256 and ML-DSA-65 public keys. Both nodes prove possession on the current TLS channel. Operators compare fingerprints independently. | Evaluate provider-supported post-quantum certificate signatures and bilateral re-enrollment. Test replacement, downgrade rejection, signing latency and certificate size. Preserve separate connection and task consent. |
| Resonance discovery | The pinned adapter signs and withdraws synthetic offers locally. It never authenticates Planetary peers or transports their tasks. | Test the upstream migration in a separately reviewed revision. Verify signature validation, lease and withdrawal formats, expiry, replay rejection, matching and compatibility across versions. Never substitute discovery keys for peer keys. |
| Local storage and owner access | macOS uses Secure Enclave signing and sealed TLS keys. Linux uses TPM sealing for both keys at rest. Software fixtures, SQLite and archives rely on a trusted account. Local HTTP and synthetic SMTP have separate credentials. | Evaluate additional platform providers, encrypted backups and rollback resistance. Keep owner and mailbox services local. Peer TLS cannot protect local copies. |

[NIST FIPS 203](https://csrc.nist.gov/pubs/fips/203/final) defines ML-KEM for establishing secrets. [FIPS 204](https://csrc.nist.gov/pubs/fips/204/final) defines ML-DSA for signatures. A hybrid key exchange does not make an ECDSA identity quantum-resistant. The project makes no end-to-end post-quantum authentication or compliance claim.

The [OpenSSL 3.5 group documentation](https://docs.openssl.org/3.5/man3/SSL_CONF_cmd/) describes hybrid TLS support. [Node's TLS configuration](https://nodejs.org/api/tls.html#tlscreatesecurecontextoptions) accepts group selection through `ecdhCurve`. The rehearsal used Node 24.19.0 linked with OpenSSL 3.5.7. The separate OpenSSL command-line installation was 3.6.3. The [transport tests](../tests/auth.integration.ts) exercised mutual authentication and rejected peers restricted to classical X25519 on either side. A successful connection with default settings alone would not demonstrate that protection.

## Key custody

The [macOS provider](../scripts/enclave.swift) uses [Apple CryptoKit](https://developer.apple.com/documentation/cryptokit/enhancing-your-app-s-privacy-and-security-with-quantum-secure-workflows) on compatible Apple silicon Macs. The provider compiles the bundled helper with the installed Swift compiler in a private temporary directory. Trust in that compiler, the OS, OpenSSL and the local account is required. Helper requests and responses use local pipes.

- The Secure Enclave ML-DSA-65 signing key is represented by a device-bound handle. Node sends only a protocol digest and the sealed record to the signing operation. It never receives the raw private signing key.
- A separate Secure Enclave ML-KEM-768 key protects the TLS private key at rest. The helper uses HKDF-SHA-256 and AES-256-GCM with authenticated context including the signing public key. The private file contains device handles, encapsulation and ciphertext. P-256 key material exists in process memory during generation and TLS use.
- [Device-only access after first unlock](https://developer.apple.com/documentation/security/ksecattraccessibleafterfirstunlockthisdeviceonly) permits unattended operations after the first unlock following a restart, including while the screen is locked. There is no biometric check per request. A process with account access may be able to use these keys on the original Mac. Stop the node and unpin if access is in doubt.
- The combined demo and explicitly requested software fixtures persist both private keys in plaintext in an owner-only file. Use synthetic data only. Private routes require Secure Enclave signing locally. The protocol carries no device claim or attestation.

The [channel protocol](decisions/018-post-quantum-identity.md) adds post-quantum proof of possession above the classical X.509 layer. Its custom composition needs independent review. The [local experiment](experiments/EXP-010.md) covers restart, loss and corruption. Neither identity protection nor TLS encrypts the application database, launcher or archives.

## Linux TPM 2.0

Independent Linux nodes default to [TPM sealing](decisions/019-linux-tpm.md). The [system helper](../scripts/tpm.py) uses [TPM2-PyTSS ESAPI](https://tpm2-pytss.readthedocs.io/en/latest/esys.html) for the transient parent, salted authorization session, object creation and unsealing. Only the random 32-byte wrapping key goes into the [TPM sealing object](https://tpm2-tools.readthedocs.io/en/latest/man/tpm2_create.1/). The encrypted private keys remain in the owner-only runtime.

Both private keys enter Node memory when opened. A process with the encrypted record and adequate TPM access on that system can potentially retrieve them. Screen locking or losing TPM access after startup cannot revoke an already unlocked process. Stop the node and revoke trust at both ends if compromise is suspected. A TPM reset or a different device can make a saved key unusable. Unpin and rotate if the file remains, or recover after observed file loss. Recheck both public fingerprints before re-enrollment and renew consent. Never clear a TPM or change system ownership to run this experiment.
