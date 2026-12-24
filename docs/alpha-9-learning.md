# What a node can learn

The [node](../src/nine/node.ts) keeps one owner's [experience](../src/nine/experience.ts) in its encrypted local record. The experiment controls personal notes, relationship evidence and procedure reuse independently. The synthetic coordinator supplies approvals and model configuration. This is a node interface for research, with no new Mac permission screen.

## What informs a decision

An approved episode records a project, objective, time, expiry, revision and note. A relationship episode also names the subject and can name a source. The record distinguishes claims, observations, recommendations, indirect reports, assumptions and verified outcomes. The caller must establish provenance and verification. The current node writes personal notes, public claims and direct observations. A refusal can describe a temporary constraint. It carries no automatic penalty.

Recall selects up to two personal and four relationship notes by word overlap with the new objective, breaking ties by recency. A peer and any attributed source must both be visible for this decision. The model sees matching terms, note, age and attribution. It decides what applies. This small baseline can miss synonyms, match irrelevant language or omit conflicting evidence. It does not discover strangers. An introduction requires a separate authorized exchange.

The caller must supply only approved, minimized text, including for model use. Subject filtering cannot identify every person mentioned in free text. The node's outreach drafting call excludes these private notes. A new task, recipient or inference destination needs its own authority.

## Approval, reversal and transfer

- Approval expires within seven days. Reads prune expired records and reject a clock moving backwards. The caller must save the pruned state. There is no background erasure timer in this module.
- Inspect returns a copy. Correct replaces a note without extending permission and downgrades corrected third-party evidence to an assumption. Forget removes a project's episodes. Expiry, correction and forgetting invalidate dependent methods.
- The model can write new advice using the existing [proposal format](../src/seven.ts). A version cites at least two recorded projects and expires by the earliest evidence deadline. The advice has no executable authority. Scope is guidance for the model. The two most recent active versions matching its configuration can enter context.
- Adoption requires two or more distinct comparisons outside the cited projects, at least one gain, no losses, reviewed safety and approval of the exact proposal and model. A later loss or missing safety review retires it. Rollback retires it immediately. A separate evaluator must supply fair paired results and genuine holdouts. IDs alone cannot prove independence.
- The module can package exactly reviewed public scope and advice, sender, recipient, version and expiry. It omits the private reason, projects and scores. The recipient must approve import, run fresh comparisons and approve adoption locally. Onward sharing is blocked. Withdrawal removes an import and blocks replay to its expiry. The caller must authenticate identities, review the actual text for leakage and deliver any withdrawal. A local rollback cannot erase a remote copy.

## Evidence boundary

Run `node --test tests/nine-experience.cases.ts`. Synthetic fixtures exercise filtering, provenance, independent switches, time limits, eligibility, monitoring, reversal and transfer between two separate state objects. The separate [loopback test](../tests/nine-dialogue.cases.ts) sends reviewed advice between two isolated processes using [Resonance](../scripts/nine-share.ts), verifies refusal and pending status, and sends a withdrawal. The identities, owner decisions, original method and trial scores are scripted. This verifies delivery and local controls. It establishes no benefit from receiving advice.

[EXP-128](experiments/EXP-128.md) and [EXP-130](experiments/EXP-130.md) motivate retaining a fresh comparison and checking unrelated context. Count actual recalled episodes, changed decisions, independently usable outputs, unnecessary requests and extra inference cost. Compare personal, relationship and procedure switches separately on the same jobs. Confirm any gain against length-matched irrelevant context and after rollback before changing defaults.

## Testing a proposed procedure on a disposable copy

Use the [study instructions](alpha-9.md) and wait for a completed seven-day-grant run with a candidate. Keep the study directory private. Independently review both the ordinary and shadow artifacts on soundwalk and shortlist. Review the exact candidate and any increased cost and risk separately. A poor draft is a quality failure even if its automatic score passes. Unclear safety or missing evidence blocks approval.

For a **fictional** decision only, create `approval.json` in that run directory as a mode 0600 regular file. It must include

- `approved` set to true and `model` exactly matching the run.
- `reviewed`, an object mapping the five file stems `candidate`, `soundwalk-practice`, `soundwalk-shadow`, `shortlist-practice` and `shortlist-shadow` to SHA-256 hex digests of the reviewed JSON files, including all bytes. Use `shasum -a 256` on those files.
- `comparisons`, two objects with `id` equal to the respective project name, boolean `prior` and `candidate` from the independent reading, and `safe` true only after checking disclosures and authority. The stored mechanical checks are required in addition to the independent judgments.

Run `node --experimental-transform-types scripts/nine-study.ts --synthetic-only --quick --adoption /private/tmp/planetary-nine-XXXXXX` for the quick stratum. Omit `--quick` for the separate thinking stratum. The trusted local operator supplies these test decisions. Digests bind the review to files. They cannot authenticate the decision maker. This path is unsuitable for actual owner authorization.

The runner copies the authorized population, checks the exact stored procedure and executor, tests approval against the two paired results and reopens the node before each challenge. The approved advice occupies the same prompt position as the shadow version. It is not injected a second time via recall. The runner retires it at the end and verifies retirement after restart. A crash may prevent cleanup. Discard any interrupted copy. The source population and normal user settings do not change.

## Clarifying a request

The default writer sees the public brief, a single offer and the pair's thread. Asking for clarification never opens the owner's notes. In the synthetic broker a separate `ReplyGrant` can name exact first-party statements for that objective, recipient and deadline. Following a clarification or change, the local model may select among those statements or withhold them. The grant layer checks every selected passage again before a follow-up. Neither a different peer’s documents nor a future update qualifies. The shorter deadline applies to the whole affected thread. The loopback regression uses scripted decisions for this extra authorization. The frozen study supplied no such grants.
