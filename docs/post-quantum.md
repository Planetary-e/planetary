# Post-quantum migration for Planetary

Research and implementation status · 14 December 2026

**Protect long-lived information in transit first. Plan the signature migration separately.** An observer can retain encrypted traffic for later analysis. This matters before anyone can actually break today's public-key cryptography. The [European Commission's overview](https://digital-strategy.ec.europa.eu/en/policies/post-quantum-cryptography) describes this risk. The local rehearsal uses synthetic information only.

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
| Planetary peer session | [TLS transport](../src/peer-tls.ts) restricts explicitly addressed routes to TLS 1.3 and X25519MLKEM768. This combines X25519 and ML-KEM-768. Original loopback-only enrollments retain runtime group selection. | Verify interoperability across OS builds, runtimes, network paths and device classes. Require mutual agreement for any future change. |
| Authentication and recovery | Independent P-256 keys and exact SHA-256 certificate pins per pairing. Operators compare fingerprints outside Planetary. Signatures remain classical. | Evaluate provider-supported post-quantum certificate signatures and bilateral re-enrollment. Test replacement, downgrade rejection, signing latency and certificate size. Preserve separate connection and task consent. |
| Resonance discovery | The pinned adapter signs and withdraws synthetic offers locally. It never authenticates Planetary peers or transports their tasks. | Test the upstream migration in a separately reviewed revision. Verify signature validation, lease and withdrawal formats, expiry, replay rejection, matching and compatibility across versions. Never substitute discovery keys for peer keys. |
| Local storage and owner access | Unencrypted private-key files, SQLite and archives rely on a trusted account. Local HTTP and synthetic SMTP have separate credentials. | Evaluate platform key protection, encrypted backups and rollback resistance. Keep owner and mailbox services local. Peer TLS cannot protect local copies. |

[NIST FIPS 203](https://csrc.nist.gov/pubs/fips/203/final) defines ML-KEM for establishing secrets. [FIPS 204](https://csrc.nist.gov/pubs/fips/204/final) defines ML-DSA for signatures. A hybrid key exchange does not make an ECDSA identity quantum-resistant. The project makes no end-to-end post-quantum authentication or compliance claim.

The [OpenSSL 3.5 group documentation](https://docs.openssl.org/3.5/man3/SSL_CONF_cmd/) describes hybrid TLS support. [Node's TLS configuration](https://nodejs.org/api/tls.html#tlscreatesecurecontextoptions) accepts group selection through `ecdhCurve`. The rehearsal used Node 24.19.0 linked with OpenSSL 3.5.7. The separate OpenSSL command-line installation was 3.6.3. The [transport tests](../tests/auth.integration.ts) exercised mutual authentication and rejected peers restricted to classical X25519 on either side. A successful connection with default settings alone would not demonstrate that protection.
