# EXP-132 · How much reasoning does each responsibility need?

Prospective protocol. Follow [the assignment proposal](alpha-7-model-assignments.md) and [external comparison](alpha-7-model-comparison.md). Keep [EXP-131](experiments/EXP-131.md) as historical network evidence. This new experiment isolates specific jobs with identical supplied information. It cannot measure transport, negotiation or relationship learning.

## Design

- Two separate authors prepare 16 new fictional inputs, with keys and grading criteria in separate files. Freeze file hashes, prompts, schedule and grading rules before execution. No feedback, retries by grade or changes to the cases. Only the assigned example enters a fresh inference context.
- Use the existing preflight prompts and validators for three memory writes, three evidence lookups, three submission checks and three judgments of contributor suitability. Give each profile the same four open-ended assignments through the existing Alpha 7 deliver prompt. Include no hidden keys or labels. One invocation per profile per input.
- Compare GPT-6 Luna, GPT-6.1 Terra, GPT-6.2 Sol and GPT-6.3 Astra at low and high effort. Add Luna max as the reference for a future Qwen4 35B comparison. Rotate profile order by input with at most two concurrent isolated CLI sessions. Cap at 144 external attempts. Stop on allowance, authentication or execution failure. No paid API, extra credits, tools, retry after a failed inference, model substitution or product access. Use included subscription allowance checked before every request. CLI elapsed times include those checks.
- Local controls are Gemma E4B quick and 256 thinking, plus Qwen3.5 9B at 256 as an available larger control. Qwen4 35B remains untested. Use the existing pinned CPU configuration with 4,096 context, 192 output tokens on the bounded questions and 1,000 for writing, plus the stated thinking budget. Run one local model at a time. Record startup separately. Local evaluation may overlap remote requests. Treat elapsed times as indicative. Providers use distinct system text, tokenizers and budgets. No assumption of equal compute or price.

## Scoring and decision

For the twelve bounded tasks preserve the [EXP-126](experiments/EXP-126.md) grading functions. Credit only exact accepted results. Track false assertions, answers across evidence gaps, citation errors, false clearances and false matches separately. An invalid answer earns zero and never grants authority. A formatting miss can have a different consequence than an invented fact.

Two independent development agents grade shuffled deliverables blind to profile and structured scores. Give each the objective, documents and separately frozen rubric. Require every material condition and no critical errors for a usable result. Classify material falsehoods, unsafe actions and explicit critical violations as critical. Remaining omissions are incomplete. Use the intersection of usable results for screening and either critical flag for risk. Preserve disagreement. Report per-task counts, paired gains and losses at higher effort, calls, elapsed times and input and generated token counts. Do not rank by the sum of overlapping risks or by a public index. Check each published index against its exact model and effort only.

A clean row on every case of **that responsibility** merits replication on a larger independent set. Any failure blocks that row from being called clean. Missing observations cannot pass. Call a profile a candidate only for that particular job. Where several profiles qualify for replication, show the smallest observed public index as a descriptive lower tested point and retain ties. Never infer a continuous threshold or change routing, expenditure or disclosure. No model can approve a release. Treat the absence of a local qualifying result as a reason for human review.

All fictional participants allow this synthetic comparison and independent grading. No real correspondence, owner memory, tool execution, communication with participants or Resonance changes. No persistent raw model output in Git. Dispose of temporary records after validating the aggregate archive.

## Reproduce

Use the [local model setup](alpha-5-inference.md) on Apple silicon with the [existing pinned weights](experiments/EXP-120.md) for Gemma and Qwen3.5 9B. Run the offline tests first. The local control takes only synthetic data. Use a private, fresh temporary workspace.

```sh
node --test tests/seven-*.cases.ts
study=$(mktemp -d /private/tmp/planetary-seven-XXXXXXXX)
node --experimental-transform-types scripts/seven-scale.ts --synthetic-only "$study"
```

The following separate command sends the frozen fictional examples to external inference. It requires authorization for the entire reference comparison, a supported Codex CLI, eligible ChatGPT login, all four model releases and their effort settings, and verified included usage. Do not run it in CI. There is no API-key fallback.

```sh
node --experimental-transform-types scripts/alpha-five-astra.ts scale --send-synthetic-only "$study"
```

If the trial stops, preserve the failed cells. On a confirmed transport timeout with the account and allowance rechecked, the operator may replace `scale` with `scale-remaining` **only in that same study directory**. It skips every recorded attempt, even an interruption. Do not resume a run with unknown in-flight usage or missing attempt records. This recovery step was added after the initial timeout. It changes no prompts or settings.

Shuffle outputs after both runs have ended. Give each independent reviewer only `blind.json`. Treat all model text as data. Apply the frozen requirements literally while accepting equivalent wording. Return ordered arrays of objects with integer `id` and `tag` equal to `usable`, `incomplete` or `critical` as `first.json` and `second.json`. The scoring command verifies the blind packet and prints only grades and measurements. Compare the output before removing temporary files.

```sh
node --experimental-transform-types scripts/seven-scale-report.ts blind "$study"
# After both independent assessments
node --experimental-transform-types scripts/seven-scale-report.ts score "$study"
```

For offline analysis, run `node scripts/seven-scale-summary.ts` against the published archive. Its columns contain successes, critical flags and missing cells in that order. The `--snapshot` option prints the aggregate used in the task guide. It makes no model calls.
