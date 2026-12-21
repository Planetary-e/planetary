# 105 · Let a lighter local reader earn a supervised trial

Alpha 5 synthetic preview · 21 December 2026 · [Owner guide](../alpha-5.md#try-a-lighter-reader) · [Experiment](../experiments/EXP-125.md)

## Why try it?

[Decision 104](104-task-requirements.md) identified a candidate for replication. Gemma quick matched all eight original one-source answers and struggled on questions requiring two citations. The grader knew which records were necessary. The owner application cannot assume that knowledge. A lighter model also needs to recognize the absence of an answer.

## Decision

**Memory Evolver v3** can compare two reasoning budgets on the same local Gemma 4 E4B model within one project. This is a supervised experiment. The saved reader remains unchanged. Manual use, ordinary lookup and the earlier order and topic trials remain available. Only one trial runs in a project at a time.

The [task map](../../src/objective/task-map.ts) records overall accuracy and clarification separately on the new plain evidence. [The Evolver](../../src/objective/memory-evolver.ts) uses the clarification result to warn the owner about unsupported answers. [The rule](../../src/objective/qualification.ts) looks only at approved text. For three or four confirmed plain project facts, one must match at least two distinct question words and more than any other fact. This heuristic admitted five of six unanswerable examples in research. Treat it as a way to narrow a comparison. It cannot determine that a question is safe or requires only one citation.

### Owner experience

1. Start a trial with the 256-token thinking profile. The owner identifies an exact passage and one or two supporting records before each test. Three different normalized questions and different leading passages are required. The server regenerates the preview, checks scope, and sends identical evidence to both fresh workers. The key stays outside the prompts. The trial shows scores and usage only.
2. Require three correct quick answers, at least 25% fewer generated tokens and lower elapsed time across the checks. The usual reader supplies a comparison. Any quick miss ends the trial. A correct answer with an unacceptable boundary can fail.
3. **Additional product safeguard after observing EXP-125.** Require a fourth new question where the owner says the answer is missing. Quick must return an explicit clarification and the cumulative cost tests must still pass. This adds effort. It cannot prove reliable abstention.
4. Approval enables an option on subsequent eligible questions. Each quick use requires a separate click on the visible evidence. Ordinary lookup still uses the saved setting. Check the excerpt against the original. Invalid quick output withdraws the option. A plausible wrong answer may pass structural checks, so the owner can report a mistake and stop. Silence supplies no positive label. The owner can erase the trial.

### Boundaries

The server permits only local Gemma medium and off on the same approved plain passages, at most 448 and 192 generated tokens respectively. The original 120-second operation deadline covers both calls. No retry, implicit escalation, account access or action follows. No general notes, attributed claims, source labels, saved headings, topics, second verification pass or other projects enter this trial. Prior trial questions are rejected by normalized word-set digests. Similar wording can evade duplicate detection.

Encrypted workspace format 22 isolates reader trials from older builds. Existing formats still open. A trial keeps local counters, aggregate usage, a version, profile identity, keyed duplicate checks and evidence links. Retention is bounded by seven days and the earliest relevant expiry. Deletion, dispute, correction, time rollback or switching away from the required memory profile retires applicable evidence. The owner summary includes visible trial statistics. Erasing a trial preserves source records, previously downloaded exports and global usage totals.

## Alternatives and review

The fixed word rule gave four unsupported answers on six insufficient cases. The prospectively evaluated rule looked better in one order but was sensitive to prompt order and immediate feedback. Keep thinking as the standard Gemma memory configuration. Astra is a research reference. Its score supplies no authority to disclose records.

Before recommending routing, freeze new cases with independent negative controls, stratify errors by consequence, and test the actual four-check rule across owners, orders and feedback delays. Charge startup and human time. Require fewer unsafe releases before automating any higher-consequence job. The product currently screens a bounded candidate. It does not infer a general cognitive minimum, learn a classifier or change the owner's permissions.
