# Decision 114 · Keep a backup across routine changes

22 December 2026 · Local synthetic preview · [EXP-137](../experiments/EXP-137.md) · Updates [Decision 113](113-owner-recovery.md)

## Why

The first version invalidated a backup even when the owner switched projects. It also trusted one recovery directory. Replacing that directory with a copy from before revocation could make a withdrawn file current again. An offline archive cannot tell whether somebody later corrected or withdrew its contents.

## Local recovery authority

A v2 move needs the file, the separately saved code and **two current local records**. The second record, called the witness, lives outside the recovery folder and node. It contains a separate random secret and a digest of the current recovery record. The folder holds the other random input, file digest, issue and update times, generation, random revision and any encrypted task updates. The [register](../../src/owner-recovery.ts) derives the archive key from both inputs, the code and the backup ID using HKDF-SHA-256. AES-256-GCM protects the archive and separately keyed task updates. The browser cannot supply storage paths.

The [source vault](../../src/first-store.ts) retains an encrypted copy of the active record in format 25. An ordinary save advances its generation and random revision even with a tied clock. The store uses exclusive SQLite locks, attached databases and rollback journals. Revocation, a disqualifying edit or successful recovery consumes both live records in the same transaction as the workspace write. Older readers cannot update a workspace with an active v2 backup.

On startup the original node compares its encrypted record with the witness. Only a match can rebuild a missing folder record or replace an earlier generation of the same issuance. An empty spent row, a newer generation or a mismatch stops recovery. A destination cannot repair either record. A missing witness is never initialized from the archive, source or folder. Replaying a folder together with the old protected workspace therefore fails after revocation while the witness remains current.

## What survives an edit

* The default file stays a fixed snapshot. The owner can instead choose task updates for the projects open at issuance. That choice covers new manual task text and completion changes. The register seals task updates separately and matches completion digests against tasks available in the restored workspace. Later projects, new notes, AI drafts and conversations stay out. A task may contain text the owner copied manually.
* Compare the saved state with its predecessor after applying normal expiry. Allow switching and adding projects, additive notes that leave existing evidence unchanged, task additions, checkmarks, ordering and certain local draft and resource changes. Changes outside the allowlist retire the file. Corrections, forgetting, withdrawals, changes to learning and commitment changes can invalidate it even during an otherwise ordinary save. Changing a deadline never grants more time.
* The [browser](../../web/objective-session.tsx) requests a read-only review before asking for the move. The owner sees counts, snapshot date and a warning about later work. Confirmation must match the reviewed revision and the next expiry. The destination repeats all checks before consumption. Expired records drop out. A successful move retires access through the original launcher, including access to work left behind. The scope exclusions and independent re-enrollment in Decision 113 still apply.

## Limits

Trust the local OS account, software, filesystem, clock and separation of the two records. Keep the witness outside snapshots of the runtime. An attacker who can roll back **both** recovery records together, restore an entire disk or compromise the host is outside this guarantee. Local files are neither hardware counters nor a second device. Filesystem copies, old binaries and plaintext exports cannot be recalled.

Loss of the witness while protected can also block the original. If the source and recovery folder are both lost, the witness alone is insufficient. Real power loss, physical migration and personal use remain unverified. A v1 file has no evidence of independent freshness. Revoke active v1 files on the trusted original with the earlier build before upgrading. See [owner instructions](../alpha-7.md#back-up-or-restore).
