# Decision 047 · Independent assessment of open-ended proposals

16 December 2026 · Local evaluation only · [EXP-055](../experiments/EXP-055.md)

## Context

[Synthesis grader v1](046-synthesis-grading.md) can read a recommendation among fixed options. A riddle, a teaching activity or a recovery plan may have many acceptable solutions. Counting shared words or comparing the draft with one preferred answer would penalize useful alternatives. The [existing prose audit](../../scripts/open-grading/audit.ts) checks joint action but can credit a proposal that mentions both contributions without satisfying them.

## Decision

**Open collaboration grader v1** is an evaluation process. It measures agreement with masked judgments, false awards, missed valid proposals, recognition of stops and inference cost. Its inputs are fictional objectives, two separately approved excerpts, a proposal and two evaluation criteria. It never grants permission to use data, routes a task, contacts a peer, updates memory or decides whether work proceeds.

1. Write criteria for the effects that must be achieved before generating any proposals. Keep criteria out of the [two-contributor synthesis](../../scripts/open-grading/generate.ts). Accept different approaches and wording.
2. [Mask](../../scripts/open-grading/blind.ts) both effort profiles, the model's rationale and all automated results. Shuffle presentations, rate identical texts once per panel and repeat a subset to check consistency. Resolve the mapping after recording all marks. These ratings come from a reviewer outside the generating model. Record who reviewed them and any shared authorship.
3. Run the prior audit and [three separate checks](../../scripts/open-grading/reader.ts) against the identical text. One check per requirement and a whole-proposal feasibility review must all pass for a joint award. A contradiction takes precedence. An explicit stop requires a whole-proposal refusal with no detected contradiction. The automated checks share model weights and can repeat each other's mistakes.
4. [Report](../../scripts/open-grading/report.ts) both readers against the masked judgments and separately against constructed controls. Keep cancellations out of the primary success rate. Never infer a successful stop from a missing joint award. Preserve every earlier baseline.
5. The public reference holds only version identifiers, digests, decision codes, repeat indices and token counts. A changed proposal batch requires a new masked review. Never ingest personal work or export raw drafts.

## Follow-up on stop detection

The three-pass approach failed to distinguish a cancellation in the evidence from an actual stop in the response. Preserve its scores. Measure a [reply-only check](../../scripts/open-grading/stops.ts) separately against the same masked judgments and new continuation traps. Track missed stops and false stops independently. A statement that work ended gives no proof of actual enforcement.

## Consequences

The extra checks cost three calls per proposal and rely on curated criteria. A stricter rule may reject valid approaches. Keep the results diagnostic and retain the original audit. Revisit with independent human reviewers, longer multi-turn work, multilingual tasks and separate model families. An evaluation of synthetic cancellation language cannot establish that a real revocation was enforced.
