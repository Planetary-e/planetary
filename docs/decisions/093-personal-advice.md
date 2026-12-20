# 093 · Let an owner teach the calculator guide when to pause

20 December 2026 · Alpha 3 standalone · [EXP-113](../experiments/EXP-113.md)

## Context

The [checked suggestion and one-time comparison](092-private-tool-advice.md) can reveal a repeated preference. The comparison cannot learn from it. [EXP-111](../experiments/EXP-111.md) also recorded two losses and a continuation after a correction. That procedure remains ineligible for general adoption.

## Decision

**Harness Evolution v18** adds an optional **Personal advice learner v1** to the standalone owner interface. The owner can ask for advice without using either learning or the existing comparison. Each inference still needs a separate submission. The comparison sees the original checked suggestion, never a personalized answer. Its rating and its storage permissions are separate.

The Judge is still local Gemma. The [learner](../../src/tools/personal-advice.ts) reuses the frozen Astra-designed interpreter as a source of six Boolean signals. They describe a missing evidence phrase, uncertainty, exclusion, a mismatch with the finder, a proposed question and a proposed hold. The owner can inspect a proposed rule. Specialization uses bounded local search. No new frontier inference, remote processing, generated code, new tools or permission changes.

1. Accept feedback on a checked direct suggestion only. The owner can prefer the suggestion, a question or silence. Use an expiring receipt bound to one response, the owner grant and the current workspace revision. Consume the revision on success. A changed request cannot reuse a receipt.
2. After two matching corrections, search single signals and pairs for one calculator and one action. Prefer more corrected examples, then fewer conditions, then a stable order. Reject any rule with a changed answer the owner did not want. Freeze the candidate before testing it on later ratings. Keep displaying ordinary suggestions.
3. Require at least two further improvements, one preserved correct suggestion for that calculator and zero unwanted changes. Distinct wording is a weak proxy for distinct situations. Use the same paired scorer as the research evaluator. Freeze the confirmation counts at approval. Only the owner can approve a qualified version.
4. An approved rule can only ask the standard applicability question or withhold the original suggestion. Questions, refusals and other tools are unaffected. The owner still operates the guide, supplies values and authorizes calculation. One contradictory rating on a matching example discards the version, including during testing. The next proposal must qualify again from fresh feedback. A conflict at capacity or on duplicate wording stops learning. Silence supplies no evidence.
5. The owner can undo the latest rating and reset the rule, stop and restore ordinary advice, or delete everything immediately. Stop retains feedback for inspection until erasure or expiry. Each grant lasts at most 24 hours, with 24 retained ratings, eight proposed versions, one candidate at a time and at most eight changed responses per approved version. No automatic renewal.

## Storage and boundaries

The [encrypted owner vault](../../src/first-store.ts) separates the grant, a random per-grant secret, keyed fingerprints, calculator labels, signals, preferences, candidate and rollback information from project and library records. Fingerprints ignore numbers, punctuation and case. A repeated wording can still trigger rollback. No request text or calculator inputs enter this record. A fingerprint is private data and can reveal repetition. The local software key shares the machine with the vault.

The authenticated storage format uses v13 while a grant exists and reads older records. Old builds fail closed on a v13 record. The grant is invalid on observed time before its start, expiry or incompatible learner version. Cleanup runs on access, startup and a live timer. Deletion is logical and does not erase external backups. Invalidate the version when changing signal meanings, tool semantics or evaluation. Neither exports, connected briefs, tool packages, models nor peers receive learning records.

## Alternatives and review

The manual picker and a standing preference to always ask may be cheaper. Six signals are too coarse for general understanding. The owner can inspect recognized phrases, but one mention of a weekday cannot establish that two shifts share a date. Keep the existing manual path and explicit activation. Compare unnecessary questions, missed clarifications, reversals, owner effort and time against simpler settings before expanding the scope. There is no evidence here of autonomous discovery of objective success, ongoing background learning, or improvement across all agent roles.
