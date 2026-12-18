# 051 · Owner-confirmed lesson corrections

18 December 2026 · Local prototype · [EXP-063](../experiments/EXP-063.md)

## Context

In [EXP-062](../experiments/EXP-062.md), the reasoning model violated a current limit on six of six decisions when given only the obsolete revision. A newer timestamp alone cannot tell whether two pieces of advice address the same subject.

## Decision

**Method and relationship learning v2** lets the local owner identify the exact lesson being corrected. The original ID identifies the subject within that workspace. Each correction gets a new ID, a link to its predecessor and the original subject ID. The owner supplies a reason and confirms replacement. Prior records retain their own wording and rationale. Independent saves remain separate, including existing unlinked entries.

The [store](../../src/experience.ts) seals status and links with the lesson, using a fresh nonce per write. A SQLite savepoint makes insertion and retirement atomic. A correction inherits the method or peer scope, original outcome and exact deadline. Relationship use and correction require current mutual permission. Withdrawal and deletion remain available without new disclosure. Withdrawal keeps the entry for review until expiry. Forgetting removes that entry from local history. Neither restores a predecessor. Expired records are pruned on timed reads.

The local workspace checks selection before reasoning and again before returning advice. The interface checks before copying a suggestion. The local queue checks the copied draft's lesson IDs before accepting a contribution or clarification. IDs stay outside the peer command. Changes confer no authority to contact another owner, send a draft or grant model access. Ask the owner for current terms if a required revision is missing.

## Alternatives and consequences

Automatically grouping by peer, wording or time could suppress independent lessons. Keeping every revision selectable allows obsolete instructions back into a proposal. Explicit correction requires owner effort and retained history consumes space in the existing 16-entry view. Separate saves can still conflict. The check covers drafts copied through the interface. It cannot identify arbitrary pasted text or recall a previously authorized message.

## Review criteria

Track obsolete selections blocked, corrections still usable, predecessors blocked after deletion and deadlines extended. Revisit when testing ambiguous unlinked entries, simultaneous edits from different devices or feedback on the effort required to identify the right record. No automatic merging or new disclosure is authorized.
