# 101 · Test topic context against actual answers

Alpha 5 synthetic preview · 21 December 2026 · [EXP-122](../experiments/EXP-122.md) · [Try it](../alpha-5.md#test-topic-hints)

## Motivation

[EXP-121](../experiments/EXP-121.md) found that improving first place could leave answers unchanged. A source label sometimes helped identify a short passage, but that label may be confidential. The owner already maintains project topics. A topic can tell us what a passage concerns without exposing the source field. It can also be sensitive, misleading or obsolete.

## Decision

**Memory lookup v2** keeps the original passage intact. The owner can preview all eligible note topics on one project lookup. The server verifies the exact IDs and projected texts again. Added topics are filing hints. The citation checker only accepts text found inside the passage or the original attributed quote. This cannot establish that the speaker, time or object is right. When the evidence is thin the owner can inspect other current project matches locally, outside the four-record inference preview. This extra list uses word overlap and can still miss a paraphrase.

**Memory Evolver v2** offers one optional topic trial as an alternative to [learning order](100-memory-evolution.md). The trigger is an owner correction identifying a note where a question term occurs in the topic and is absent from the passage. Two examples set a threshold equal to the smaller such count, capped at three. The frozen method adds qualifying topics and can replace the last record with one omitted project note whose count exceeds every selected count. No new facts or permissions are learned. This is a fitted rule with a fixed set of features. Gemma supplies answers during tests. It does not author the rule.

For each subsequent owner-selected check, show both lists and ask for an exact short answer from one chosen record. Validate both previews before spending either call. The same chosen local reader gets two separate requests under a common two-minute action deadline. One gets plain records and one gets the proposed representation. The answer key and target ID stay outside both prompts. Require the exact phrase and the one correct reference. Distinct question vocabularies and target texts help prevent repeats but cannot ensure independent meaning. Two improvements without a miss unlock explicit approval. A tie earns no improvement. One candidate miss stops the trial, including an abstention on a supplied answer. No substitutions, automatic retries or background jobs.

Even after approval each use needs a fresh preview and opt-in. Unsupported output or a reported mistake withdraws the method. An ordinary request or unchanged projection cannot affect the trial. A plausible wrong citation may escape until reported. Production questions without a supplied answer do not provide ground truth.

## Ownership and limits

A trial is private to one project and one reader profile. A profile identifies the local model, reasoning effort, token ceiling and reader version. Changing it retires the trial. The trial excludes general notes and cannot add source labels. Internal claim keys never serve as topics. A topic may itself repeat a name, so read every preview. Topic and source label options are mutually exclusive. Existing subject and evidence checks still apply.

Store only the method parameters, version, times, dependency IDs, scores, duplicate checks and local key in the existing encrypted workspace. Keep no extra copy of an example, answer or question. Reuse the seven-day outer limit and earlier source deadlines. Scope loss, dispute, expiry, deletion, clock reversal or project closure invalidates dependent learning. The summary export excludes the key and duplicate checks. While a trial exists the workspace requires format 20 so older binaries fail closed. No migration of factual notes is needed.

## Evidence required

Count strict answers, abstentions, wrong answers, invalid responses, intended evidence coverage, exposed topic fields, calls, tokens and latency separately. Compare the learned projection to ordinary lookup and the simpler choice of all displayed topics. [EXP-122](../experiments/EXP-122.md) records the first attempt including the failed adoption check. Leave the feature experimental. No case for unattended learning, a new database or an external provider follows from this test.
