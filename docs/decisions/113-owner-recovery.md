# 113 · A current recovery record for a one-time owner move

22 December 2026 · Local synthetic preview · [EXP-136](../experiments/EXP-136.md)

[Decision 114](114-recovery-continuity.md) supersedes this version for new backups. The original decision follows.

## Why a file alone is insufficient

An offline file cannot observe a later correction, withdrawal or deletion. Even a valid, encrypted file can be stale. [Decision 112](112-sovereign-core.md) requires current permission at use. Keeping a sequence number only in a file or in the database being replaced would let both roll back together.

## Decision

**Owner recovery v1** moves the current fictional objectives workspace to a clean node under the same owner's control. It needs three things together.

1. An encrypted `.planetary` file.
2. A random recovery code shown once in the private browser session.
3. The current record in a separate private folder under the owner's control.

The [recovery register](../../src/owner-recovery.ts) holds a random secret, issue time and exact file digest in a private SQLite file per issuance. HKDF-SHA-256 combines the secret and code for AES-256-GCM. The archive header identifies its format and record, both bound to authentication. The browser never supplies a recovery directory. Neither the file nor the code is a provider credential.

The [first-owner store](../../src/first-store.ts) binds its active file to that record in encrypted format 24. Older builds cannot edit a protected workspace. The original process holds an exclusive lock while the record is active. The owner must close it before moving. A protected source with a missing or spent record fails closed. Losing the record while a backup is active can therefore lock the owner out of the source too.

Only one backup per workspace can be current. An explicit revocation, any saved objective workspace change including a companion edit, or an expiry cleanup here invalidates it. The store uses a transaction over the workspace and attached record with SQLite rollback journals. A successful move consumes the record and writes the new encrypted state in the same transaction. The original launcher cannot resume its old workspace. A failed destination write leaves the record usable. Empty retired records contain no live recovery secret.

## Scope of a move

The owner approves the move, including continuation of private checks already enabled. Project text, manual tasks and progress, outcomes, selected notes with their source, scope and deadlines, contact preferences, commitment status and private checklist and verification learning remain under their existing limits. Omitted notes go through normal deletion on a copy, including heading removal. Manually copied wording may still exist in tasks.

The destination prunes expired records, retains withdrawals and starts with inference disabled. It receives no original vault key, identity or peer keys, devices, open sessions, provider grants, email, peer messages, private role reviews, model conversations, AI drafts, experimental reader studies or Alpha 3 portfolio. The existing private summary is readable plaintext with no restore authority. This operation does not move a peer identity. Re-enrollment requires independent consent.

## Limits and review

The trust boundary includes the host, filesystem, clock, launcher and one current recovery folder. Keep the folder private, available and independent of workspace snapshots. Never clone it, synchronize it to competing writers or roll it back with a backup. A copied earlier record and a copied code and file could defeat revocation. A compromised host, deletion of all copies, restoration of arbitrary disk images, power-loss behavior and physical-device migration remain outside the evidence.

This deliberately trades backup longevity for a simple revocation boundary. Measure correct current recoveries, rejected stale recoveries, loss of permitted data and cost in replacement backups. Before personal use, evaluate an independently protected recovery record, interruption during a physical move and recovery from loss of the folder itself. No inference provider or central service holds recovery authority.
