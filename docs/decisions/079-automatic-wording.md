# 079 · Automate private wording trials

19 December 2026 · Alpha 3 local preview

## Context

[Harness Evolution v1](071-harness-evolution.md) selects an order for existing notes. [Method induction v1](073-first-owner.md) generates a first-step procedure from a fixed fictional history. Neither learns from new corrections to [Evidence review v1](078-evidence-review.md). In [EXP-097](../experiments/EXP-097.md), 13 of 24 harder updates needed a rewrite. A universal grammar can misunderstand a person's private shorthand.

## Decision

**Harness Evolution v2** is a bounded, event-driven process for the standalone first-owner workspace. Its one capability is to propose the wording of a previously blank requirement. It can neither classify the evidence as true or false nor change the ranking, task, recipient, model, tools or permission rules. Saving a reviewed fact remains an owner action.

One explicit grant permits automatic trials and activation across that owner's projects for up to 24 hours. Off by default. No scheduler, background inference, paid service or model training. Each save advances at most one pattern. The product never trains on an email, message, group decision or model response.

1. For a single unrecognized clause, the browser isolates one subject between ordinary words from a finite vocabulary. Replace it with a slot. The original stays in the tab. The owner sees and edits the required fact and chooses its actual status. The server receives the existing reviewed check plus the generic pattern, whether the subject aligned and whether wording was offered. The owner client is trusted to report the alignment. The server checks authorization, current revision, limits, allowed vocabulary, source and supported ending. It never evaluates arbitrary code.
2. Form a candidate by joining the learned input pattern to an allowed ending from the correction. Two matching subjects with different names are needed. Freeze the wording and compare it with two subsequent distinct subjects without filling the field. The baseline here is a blank, so require two exact wording gains and no disagreement. Inspection remains available throughout. The original parser always wins on already understood clauses.
3. On success, automatically prefill only the positive requirement with status **Uncertain**. The person still verifies it. A saved disagreement stops suggestions immediately. Accepted suggestions never earn training credit. After an automatic stop, at most one replacement may be learned from four fresh, unaided subjects. A second disagreement stops that pattern. Restoring manually stops trials for the retained pattern. Turning off deletes all patterns. Fresh permission starts from scratch.
4. Keep at most four patterns with at most two generations each in the encrypted portfolio (format v5, reads v1–v4). The record includes version, grant, wording operations, phase evidence and references to existing checks. No extra copy of a name or raw update. Before use, verify the grant, original references and deadlines. A status answer that leaves the wording intact cannot extend its original lifetime. Correcting a source, forgetting it, replacing its offer, changing the project scope or reaching expiry invalidates dependent patterns. Purge on expiry or next open. An owner export includes approved checks and excludes the learning record.
5. The shared workspace cannot train or receive rules. The production model projection is unchanged. An offline Gemma comparison is available only in the synthetic study.

## Alternatives and review

The simple alternative of reusing the latest correction filled more fields in [EXP-098](../experiments/EXP-098.md) but made an additional wrong suggestion. No owner preference between errors and blanks is established. Use manual entry when precision matters. Hold activation to wording only and leave automation optional. Revisit after measuring wrong drafts, avoided rewrites, individual correction time, opt-out and the consequences of changing usage. Distinct subjects are a weak independence test. A pattern can be wrong even after four agreements.
