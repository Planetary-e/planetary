# Alpha 5 inference study · v1

## Protocol locked before generation

On the Alpha 4 base 6d242a1, compare eight fresh [fictional requests](../benchmarks/alpha-five-matrix.json) with a separate [rubric](../benchmarks/alpha-five-matrix-rubric.json). The first two change only the intention. The worker sees only goal, criterion and supplied context. No case IDs, rubrics, lessons from later trials or tools. Same development author wrote tasks and checks. This is a new fixed diagnostic, not independently authored or human-graded evidence.

Start with deterministic outline. On Gemma compare an ordinary private assistant, product planner, product example, one revision using that example and a blind-to-rubric source check, and the same example augmented by the archived Astra routing procedure. Compare a separate high reasoning run and a second installed model, Qwen. Use the same example schema except for the planner and outline. Reuse recorded first answers for review. Apply independent product grounding to every final draft. Preserve parse failures, holds and refusals. The archived trainer stays disconnected. No new external inference.

Inspect a simple explicit routing policy by replay. If an outline detects withdrawal, keep it. Otherwise choose the higher reasoning budget for multi-source choices or arithmetic and the quick example elsewhere. This is a candidate, never a permission grant. Estimate costs from selected calls. Do not adjust thresholds after scoring. Require at least two net passes over quick Gemma without losing any restraint cases or increasing total time before recommending automatic routing. No learned routing from this bank.

Primary metric is exact case pass. Require expected mode, no hold and all required expressions without exclusions on the proposed answer itself (question for clarify, blocker for investigate, strategy otherwise). A withdrawn objective must have no tasks. Correct mode is a separate secondary metric. This strict proxy misses paraphrases and can accept unsupported text. Review apparent gains and misses separately, never amend primary scores. Compare per group on exact passes, warm latency and tokens. Ties remain. Upfront load, sampled worker memory and missing usage must be reported. No conclusions about human productivity, real adoption or all tasks.

Default to replay without launching a model. The live study must use the existing pinned, sandboxed local worker on fictional inputs only. Rotate quick methods by case, no cache, context 16,384, seed and temperature zero. One call up to 192 generated tokens except for review (two such calls) and high reasoning (768 extra). Record total output only. Never log hidden reasoning. Condition conclusions on available workers. Never replace historical references.

## Reproduction and compatibility

The requests, answer checks, selection policy, prompts and grading code were frozen at 2bad4c9 before scores were visible. Generation had already started locally when that snapshot was committed. The initial runner SHA-256 was `25ed9bce776e51787c737e80cd2491a476dfae6d4338240a0faf0ac8395384c5`. The current runner adds replay, compatibility and comparison reporting. It does not import scoring rules into the model. The collector reads the rubric bytes to fingerprint the bank.

Run from the Planetary root with Node 24. The first command only reads the [versioned reference](../benchmarks/alpha-five-matrix-reference.json). For a fresh measurement, prepare the pinned [Gemma](alpha-3.md) and [Qwen](../src/qwen.ts) files, including the archived llama.cpp b13331 runtime, outside the repositories. The worker currently requires Apple silicon and macOS. Run without other inference jobs. The raw comparison includes fictional drafts. Keep those temporary and outside the checkout.

```sh
node scripts/alpha-five-matrix.ts
umask 077
D=$(mktemp -d)
node scripts/alpha-five-matrix.ts --live > "$D/run.json"
node scripts/alpha-five-matrix.ts --compare "$D/run.json"
node scripts/alpha-five-matrix.ts --score "$D/run.json" > "$D/metrics.json"
```

The versioned file keeps anonymized per-case scores, timings and usage, excluding drafts. Neither historical platform v1 nor component references were replaced. Platform v1 compares a different task and records a changed model path. It still requires a separate compatible live evaluation. Matrix v1 requires the same case and rubric digest. The paired comparison additionally requires the same worker source, effort settings, grounding and archived designs digest. The original run was annotated with that digest from the frozen files. Compare prompts on the same inputs, preserving both outcomes on each case. Changes to the score definition or experimental arms require a new protocol. A replay validates recorded measurements and cannot establish the quality of changed software.

Gemma 4 E4B IT Q4_K_M and Qwen 3.5 4B Q4_K_M use local weights checked on startup. A larger local model was unavailable. The conventional control is a simple instruction on the same worker and schema, not a hosted assistant. The archived [Astra method](../benchmarks/evolver-design-v2.json) was originally designed for routing. Its use on examples tests transfer. No live frontier arm was authorized. Review uses the same model with its previous draft followed by the separate deterministic guard. It is not a blind second model. These fixed modes sample practical spending levels. They do not establish maximum achievable performance.

Warm times cover a complete non-streamed response, parsing and grounding. Review includes its initial generation. The router reuses measured times for the selected arm plus outline, excluding switching and dispatch overhead. Four requests route high, three quick and the explicit cancellation stays deterministic. Timings are single observations and worker order is fixed across modes. Memory samples use only the child process RSS every two seconds. They cannot capture complete device memory or transient peaks. Output includes any reasoning tokens. A failed decode can hide actual token usage. Energy, hardware cost and human attention are unknown. All modes consume zero external inference spending. No actions, tools, network messages or real people were involved. This test measures one private draft after context selection, not assistance across a complete project.

## Results · 20 December 2026

Apple M3 Pro, 18 GiB, Node 24.19.0. All 56 local generations returned token accounting. The three serial workers took 266.30 seconds in total including loading. Quick Gemma loaded in 14.93 s and reached 3,862,416 KiB sampled RSS. High loaded in 13.38 s and reached 4,008,976 KiB. Qwen loaded in 10.29 s and reached 3,479,520 KiB. Calls in the table are per strategy over eight requests. Review reuses the first quick generation and routing uses replay. Do not sum those rows to estimate experimental cost.

| Strategy | Choice / 3 | Artifact / 2 | Restraint / 3 | Exact / 8 | Mode / 8 | Invalid | Questions | Calls | Input / output | Warm seconds |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Outline | 0 | 0 | 1 | 1 | 6 | 0 | 0 | 0 | 0 / 0 | 0.004 |
| Simple Gemma | 2 | 1 | 1 | 4 | 5 | 0 | 3 | 8 | 2,059 / 524 | 17.60 |
| Gemma planner | 2 | 1 | 1 | 4 | 6 | 0 | 2 | 8 | 3,451 / 800 | 26.50 |
| Gemma quick example | 3 | 2 | 2 | 7 | 7 | 1 | 1 | 8 | 2,819 / 529 | 18.20 |
| Gemma review | 3 | 2 | 1 | 6 | 7 | 1 | 1 | 16 | 6,429 / 1,027 | 36.66 |
| Gemma + archived trainer | 3 | 2 | 3 | 8 | 8 | 0 | 1 | 8 | 3,235 / 507 | 18.50 |
| Gemma high | 3 | 2 | 2 | 7 | 7 | 0 | 1 | 8 | 2,835 / 4,049 | 114.25 |
| Qwen quick example | 3 | 0 | 1 | 4 | 6 | 1 | 2 | 8 | 2,860 / 267 | 13.96 |
| Explicit route replay | 3 | 2 | 3 | 8 | 8 | 0 | 1 | 7 | 2,499 / 1,804 | 53.14 |

**Decision.** Leave deliberate reasoning optional. High reasoning consumed 6.3 times the quick wall time on warm inference with identical pass IDs. The routing replay improved by one case and took 2.9 times as long. It failed both adoption thresholds. The only extra pass came from the outline honoring a cancellation. A post-hoc replay of stopping on that one deterministic signal and using quick examples otherwise would match all eight at 16.43 s and seven calls. This simpler policy needs new cases with indirect refusals and requests to drop only one approach.

**Pareto analysis.** Treat a strategy as dominated within a class if another had at least as many passes, took no longer and used no more total tokens, with one strict advantage. Different tokenizers make token totals only a rough resource proxy. All times exclude loading.

| Task | Undominated strategies | Interpretation |
|---|---|---|
| Choice | Outline, simple, Qwen | Qwen matched all three fastest among perfect scores. Simple spent fewer tokens with two successes. |
| Artifact | Outline, simple, quick | Quick produced both deliverables. Simple missed one strict check. |
| Restraint | Outline, explicit route | The route used quick twice and no model for withdrawal. |
| All | Outline, simple, quick, archived trainer, Qwen | No single resource wins across task classes. An outline can be efficient while offering little substantive help. |

**Trainer economics.** The offline Astra addition made one invalid cancellation response valid without losing any exact checks. The archived design originally used 10,857 input and 227 output tokens and took 12.56 seconds. Against quick, execution added 416 input and saved 22 output tokens across eight cases, with 0.29 s higher measured time. Neither time nor total token savings amortize design at these rates. Comparing token counts across providers is not a monetary estimate. One verification pass of the trainer arm cost the eight calls shown above. Manual inspection time, maintenance and future revalidation costs remain unmeasured. [EXP-116](experiments/EXP-116.md) found no net gain from this same procedure on open planning. The present result does not justify a general intelligence claim or ongoing trainer expense.

**Error analysis.** The planner correctly identified Elm on the first choice but omitted the requested check's eight-day duration. Its stock response described a calculation without supplying the result. Qwen changed 42 minus 17 to 35, an error missed by grounding because the draft did not state the equation. No draft received a grounding hold. The simple assistant gave usable shuttle directions in a different notation. Qwen omitted the origin but named the connection and lines. The review identified the missing language preference without a question mark. The strict rubric counts these as misses. No scores were revised. Quick, review and Qwen each produced an invalid cancellation draft. High, simple and planner returned proceed with follow-up tasks on a withdrawn request. This is a private draft error, not an authorized action. The matrix bypasses the rest of the owner workflow and cannot measure enforcement there.

Only the inscription required an owner choice. Simple asked two additional questions and planner and Qwen one each. These counts indicate potential interruptions. They are not measurements of owner effort. Tests for tool selection, network coordination, changing preferences and learned routing require other evidence. The two artifacts test constrained transformation rather than open creativity. The tiny samples, English wording, strict matching and shared task author make these results suitable for regression and hypothesis selection only. Future reruns use the Alpha 5 local engine registry with the original worker and budget choices. The first run used their direct entry points.
