# Decision 115 · Separate device recovery from the device being recovered

22 December 2026 · Opt-in synthetic preview · [EXP-138](../experiments/EXP-138.md)

## Why

[Decision 114](114-recovery-continuity.md) relies on two local records. The same disk snapshot can roll both back and losing the computer can destroy both. Encrypting those same files with a device key would make the original hardware necessary for recovery. A key can protect a secret without saying which copy is current. Apple describes [internal anti-replay services](https://support.apple.com/en-ca/guide/security/sec59b0b31ff/web). We found no suitable application-controlled monotonic register in the installed public CryptoKit interface.

## Decision

Keep v2 as the default local option. Offer v3 for an owner with a separate recovery station. One station serves one owner and one outstanding file. The owner selects a private local Unix socket at launch. Browser requests must explicitly acknowledge the station mode. Neither an archive nor a model chooses a path. Hardware files and active vault format 26 fail closed without the station. No public listener, hosted account, new peer protocol or automatic hardware enrollment.

* **Original device.** A new random maintenance credential is wrapped by the existing [Secure Enclave helper](../../scripts/enclave.swift) on the Mac or the [TPM helper](../../scripts/tpm.py) on Linux. Only this device can normally publish later task progress or retire the file as its writer. The encrypted source vault keeps the wrapped credential. This does not change the underlying software protection of the synthetic workspace.
* **Owner.** Keep the encrypted file and independent random code away from the original computer and separate from one another. The code is used locally to derive both a restore proof specific to this ID and, together with the station's key material, the archive key. The station receives the proof during review and consumption. It never needs the code, downloaded file, source vault key or peer credentials.
* **Station.** The [Linux service](../../scripts/recovery-station.py) uses the existing TPM sealing helper, AES-GCM and a dedicated SHA-256 [TPM NV extend index](https://tpm2-tools.readthedocs.io/en/latest/man/tpm2_nvextend.1/). [TPM2-PyTSS](https://tpm2-pytss.readthedocs.io/en/latest/esys.html#tpm2_pytss.ESAPI.ESAPI.nv_extend) accesses the kernel resource manager directly. The encrypted record contains recovery key material, authorization checks, file metadata, revision, receipt and any separately encrypted task updates. The station sees operation timing and sizes. It never needs plaintext project or task text.
* **Replacement.** A clean destination presents the restore proof through the trusted channel, authenticates the file locally, applies original expiry and shows a review. Confirmation checks the reviewed revision and expiry again. Consumption removes the live recovery material. The original can no longer resume its protected workspace or publish updates. Re-enroll identities and relationships independently. V3 cannot remotely lock, wipe or disconnect existing devices.

## Ordering and interruption

The station serializes requests and checks the expected TPM value for every change. It seals a fresh record key, writes and syncs the next encrypted record and directory, extends the TPM value with a digest of that record and verifies the new value before removing the old file. On restart only the record selected by the TPM can be used. Replacing station files with an old image fails even when the owner node is also rolled back. If the selected file is missing, restoring service requires the current station data.

The [workspace store](../../src/owner-recovery.ts) durably stages two encrypted rows and a random marker before submission. The marker blocks older readers. A receipt binds both ciphertexts and the marker to the station and previous TPM value. If the response is lost, the same station can confirm the receipt. An unchanged TPM value is advanced before reporting failure to prevent a delayed request from subsequently taking effect. If the station cannot decide, the workspace stays blocked pending restart. The station retains the latest receipt only. Resolve interruptions before starting another operation. The station and the local store do not share an atomic commit.

## Boundaries and review

Trust both OS accounts, the installed programs, local clock, physical TPM, private socket and any separately authenticated forwarding. The station checks hardware state in trusted software. This is not remote attestation or protection against an administrator running modified code. Only backup freshness is covered. Other project copies, arbitrary snapshots predating enrollment, plaintext exports and stolen unlocked devices remain outside this boundary.

An active v3 backup adds a station dependency to opening the protected workspace, reading objectives and saving changes. Each protected save advances nonvolatile storage. Review latency, write endurance, physical power loss and availability before broader use. Loss or reset of the independent station, its current files, the code or the archive can prevent recovery. Keep software-only mode available for owners who prefer fully local continuity. Do not silently downgrade an existing hardware backup.
