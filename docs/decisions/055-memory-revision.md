# 055 · Check memory revisions and source attribution locally

18 December 2026 · Local evaluation tool · [Experiment](../experiments/EXP-067.md) · [Run instructions](../../benchmarks/README.md#memory-revision-evaluation)

## Context

[EXP-066](../experiments/EXP-066.md) found losses at both ends of a private memory lookup. A writer could identify a dispute but reference the wrong source. A reader given the right evidence often omitted a citation or confidently picked a side. Spending more on the model, showing it the entire history or requiring the owner to structure every correction would each change the interaction. Test the smallest interventions on a shared extraction first.

## Decision

**Memory revision v1** is an experimental process within [Conversation memory evaluation v1](054-conversation-memory.md). Its responsibility is to propose relationships between records and check the origin of answers. It has no authority to alter a real notebook, publish a fact, contact anyone, resolve a dispute or make an exception effective. All operations are local to one fictional owner. It has no UI entry point.

1. Reuse the same writer output for the original and revised timelines. Use a short English and Spanish cue list, an explicit day when recognized, word overlap with existing labels, effective predecessors and mentions of earlier values. Mark a recognizable conditional exception for owner review. Preserve the original. Do not select a replacement on a tie. Replacement proposals still need the same specific scripted authorization as the original experiment. Neither the answer key nor those approvals are inputs to the proposal.
2. Keep the two dates and search budget from Decision 054. Pass the relation and a local handle to the reader. A handle refers to a position in this authorized evidence list only. Map it back to the original source for scoring. Event numbers are stable within the simulated owner history. A production adapter would need the notebook's immutable record identifiers.
3. Independently compare a proposed answer to a unique extracted value and to its original message. A linked answer needs the named value in the second message and both original sources. Require some subject or attribute wording shared with the question. Rebuild the citation when possible. Ask on failed checks, held claims or a retrieved dispute over the leading result. Missing model output remains a failure. Exact source text alone cannot establish that the assistant understood the question.
4. Measure exact extraction, citation and answer success, losses from withholding, unsupported or miscited answers, deletion markers and processing cost. Score before and after the local check. Separately repeat the unmodified writer with a larger thinking allowance. Do not expose or retain model scratch text.

## Consequences and review

The owner can still decline a correction or delete a source. The simulated reviewer never grants permission to use another owner's evidence. A hold with no identified target can interrupt unrelated answers. The experiment cannot establish how helpful a question is, how a person would resolve it, or how reliable the heuristics are on longer histories. Keep the previous baselines. Reconsider deployment after independent tests of overlapping subjects, exception scope, partial erasure and the cost of unnecessary questions. See [the implementation](../../scripts/memory/revision/revision.ts).
