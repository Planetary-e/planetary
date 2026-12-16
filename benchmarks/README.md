# Reproducible evaluation

Use the [Planetary glossary](../docs/glossary.md) to identify the process being evaluated. Report agent roles, participating owners, model settings and disclosure costs separately where relevant.

## Platform evaluation v1

Run from the Planetary Git root with the installed dependencies and Node 24.15+ on the 24 series. The default comparison uses synthetic data and starts local test listeners. It needs no model installation, credentials or separate checkout.

```sh
npm run eval
```

The [runner](../scripts/evaluate.ts) compares the working tree with the [v1 reference](platform-v1.json). It runs every registered unit and integration test, checks eight historical reports, compares 29 measurements and lists the number of cases won and lost. Baseline values describe the local development tree on 16 December 2026. A result of **unchanged** means only that the measured outcomes matched.

| Command | Purpose |
|---|---|
| `npm run --silent eval -- --json` | Print a machine-readable comparison and current aggregate results. |
| `npm run eval -- --live` | Also repeat the 80 opening decisions and 97 highest-score offer comparisons from EXP-051 on [offline Qwen](../docs/local-network.md#local-qwen-setup). Allow several minutes. Retrieval and earlier model results remain fixed. |
| `npm run --silent eval -- --snapshot > /private/tmp/planetary-before.json` | Capture the current portable reference before editing on this Mac. Choose an unused filename outside the checkout. |
| `npm run eval -- --against=/private/tmp/planetary-before.json` | Compare a later working tree with that reference under the same benchmark definition. |

### How to decide

- **Blocked** or **regression** returns exit code 1. Check failures, skipped checks, lost coverage and unsupported visit confirmations block acceptance. A measured decline with no gains is a regression.
- **Trade-off** or **incomparable** returns 2. Inspect mixed outcomes or different successful cases. Restore a comparable protocol when case banks, scoring rules or historical inputs change. Changes to the opening or offer model path require fresh evaluation.
- **Improved** or **unchanged** returns 0. Improvement requires a favorable change with no measured deterioration. Review feature-specific evidence before adopting a change. These are exact comparisons on fixed tasks. Small gains can be noise.

### What the numbers cover

| Component | Current evidence | Limit |
|---|---|---|
| Collaboration and agentless mail | Learned and manual arms from [EXP-002](../docs/experiments/EXP-002.md), seven scripted cases each. Higher correct assessments and supported confirmations are favorable. Lower actions and disclosed bytes are favorable. | Scripted actions omit actual human time. |
| Discovery and threshold filtering | Intended hits and irrelevant candidates on the [EXP-050](../docs/experiments/EXP-050.md) replication. | The candidate filter runs against recorded retrieval. |
| Pre-contact assessment and offer review | [EXP-051](../docs/experiments/EXP-051.md) reports reach, unnecessary contacts, total contacts, correct endorsements and false endorsements. Higher reach and correct endorsements are favorable. The other three should fall. | Previous covers 80 earlier requests. Specific covers 64 of the 80 full requests. These cohorts overlap. Contacts assume cooperating owners. |
| Clarification | Detect ambiguous needs out of 16 and minimize unnecessary questions on 64 specific needs. | Scripted owner decisions and optional local inference. |
| Agent roles, capability learning, synthesis, constraints and relationships | Behavioral checks and validation of recorded studies. [Recorded scores](../scripts/platform-scores.ts) are context only. | Use the individual studies below for new model generations and scientific comparisons. |
| Authorization, identity, memory, delivery, inference and local messaging | Named checks and independent process tests in the [inventory](../scripts/evaluation.ts). | Counts indicate check coverage. Browser, physical device, public network and live relay tests are separate. |

### Add a feature or update a reference

Use the [component record](../docs/glossary.md#component-records). Register each new test file in exactly one group. For quantitative claims add synthetic cases, an expected outcome, a failure or cost measure and a scoring direction. State what is replayed, which inputs can reach a model and what requires a live test. Include a regression that fails when the behavior worsens.

Keep the reference stable while evaluating a candidate. The runner prints proposals to stdout and never overwrites the baseline. For a new evaluation protocol, score the previous and proposed implementations on the same bank. Preserve the earlier reference and report, review the evidence and version the replacement explicitly. Record unseen challenges separately before reusing them as regression cases. See [Decision 044](../docs/decisions/044-evaluation.md) and [EXP-052](../docs/experiments/EXP-052.md).

## Component evaluation v1

Run from the same Git root on an Apple silicon Mac with the verified offline Qwen installation. Supply the pinned Resonance checkout, its installed dependencies or a separate matching dependency tree, and the local model cache containing the embedding model. The checkout defaults to the sibling repository and dependencies default to that checkout. Set these variables to existing local directories. The runner never installs models or falls back to a hosted provider.

```sh
export RESONANCE_CHECKOUT=../resonance
export RESONANCE_DEPENDENCIES=/path/to/verified/dependency/tree
export RESONANCE_MODELS=/path/to/local/model/cache
npm run test:intelligence
npm run eval:intelligence
npm run --silent eval:intelligence -- --json
```

The test command checks the comparator without starting models. Each evaluation command runs the complete study, including live platform v1. Choose one output format. Expect local listeners, disposable stores and several minutes of offline inference. The JSON report includes synthetic pass flags and aggregate resource use. It excludes prompts, completions, reasoning, keys and private workspace data. Child failures report the stage only.

- Compare each metric by fixed case position under the same [contract](../scripts/intelligence/compare.ts). Higher success rates are better. A loss and a gain require review even when the totals match. Thinking and lesson contrasts compare arms within a run. A label mention is diagnostic only.
- Exit 0 means unchanged or improved measured quality. Exit 2 means mixed outcomes or incompatible evidence. Exit 1 means a regression or blocked evaluation. Treat privacy, authority and control failures as blockers. Review completion tokens, duration and delivery attempts separately. Timing is descriptive and never breaks a tie.
- The [original reference](platform-v1.json) retains its own comparisons and recorded cohorts. The [component reference](intelligence-v1.json) covers the new probes. New discovery is scored separately from the fixed lists used for platform v1. Delivery order is online, interrupted, lost acknowledgement, alternating, outbound only, route lost after task, relay down and partition. Each has five trials per protocol. Counts within a condition are unpaired.
- For a deliberately revised workload, preserve earlier references. Run `npm run --silent eval:intelligence -- --snapshot` on the reference product and review stdout privately before versioning a new file. The command runs live, does not overwrite a reference and requires an unchanged platform v1 result. Never generate a replacement on a candidate to bypass a regression.

See [Decision 045](../docs/decisions/045-intelligence-evaluation.md) and [EXP-053](../docs/experiments/EXP-053.md) for what each probe tests, model budgets, baseline results and limits.

## Individual studies

The public [development cases](fixtures/cases.json) are entirely synthetic. They test the [P-001](../docs/P-001.md) local contract without a model, live network or blind evaluation set.

Each entry represents a request to node B. Keep `private_marker` on that node. Only the `report` field may carry work content out after valid approval. Times use simulated seconds. The `attempts` field counts attempts for the same task. Remove the test oracle, `expected`, before invoking the code under evaluation.

For [EXP-001](../docs/experiments/EXP-001.md), keep held-out cases outside the agent's context. For each attempt, record an ephemeral identifier, condition, method and model versions, success, duration, human minutes, cost, incidents and failure reason. Mark unknown values as missing. Include failures in the denominator and report case counts per condition. Score human-assisted and autonomous runs separately.

[EXP-004](../docs/experiments/EXP-004.md) uses the [frozen discovery set](fixtures/discovery-holdout.json). Expected indexes are zero-based. Only the evaluation driver sees them. Run `node --test tests/relevance.test.ts` for offline replay or follow the [desktop instructions](../docs/resonance-integration.md#run-semantic-discovery-offline) for a fresh paired comparison. Now that this set has been inspected, reserve different cases for future tuning decisions.

[EXP-005](../docs/experiments/EXP-005.md) uses three frozen English banks of 48 offers and 100 requests each. Each expected index refers only to the same bank. The matcher sees plain text without the answer key. See the [reproduction commands](../docs/resonance-integration.md#evaluate-natural-language-suggestions). The banks are now regression data.

[EXP-006](../docs/experiments/EXP-006.md) uses three new synthetic banks with 64 offers and 200 requests each. A request has an initial sentence, a scripted reply and a list of acceptable offer indexes in that bank. The initial decision sees only the opening. The scorer supplies a reply only when prompted. Judgments stay outside the matcher. Repeated openings intentionally have disjoint outcomes. The [loader](../scripts/dialogue-corpus.mjs) checks the frozen hashes and normalized overlap with earlier sets. Use these as regression data after the first evaluation.

[EXP-007](../docs/experiments/EXP-007.md) compares a local language model with EXP-006 on three independently authored banks. Each contains 80 synthetic offers and 300 requests, including 50 pairs with identical opening text and disjoint judgments. Labels refer to zero-based offer positions within the bank. The [manifest](../scripts/reason-corpus.mjs) fixes all three hashes. `npm test` checks the corpus and scoring without running a model. Use the [optional commands](../docs/resonance-integration.md#evaluate-a-local-language-model) for actual inference.

[EXP-008](../docs/experiments/EXP-008.md) contains 960 additional synthetic requests across three banks of 80 offers each. Each bank has 270 unique openings, including 50 that appear twice with disjoint outcomes. The [manifest](../scripts/before-corpus.mjs) pins all three. The model sees only the opening. The scorer compares approved search wording with or without the scripted reply. Full evaluation assumes the same reply to any follow-up and approval without editing. Run [the rehearsal](../docs/resonance-integration.md#review-a-search-before-retrieval) to exercise actual editing or cancellation.

[EXP-009](../docs/experiments/EXP-009.md) adds three [hash-checked banks](../scripts/rank-corpus.mjs) with 96 offers and 400 requests each. A request has free-text opening and reply fields and zero or more acceptable indexes local to the bank. Compare both rankers over the same signed hits and scripted responses. The [commands](../docs/resonance-integration.md#compare-local-ranking) also reproduce the development comparison with the previous 960 requests. Reserve fresh cases for future evaluations.

## Transfer between objectives

The [decision study](../scripts/transfer.ts) uses synthetic inputs and the same local Qwen worker as the [general browser flow](../docs/local-network.md#collaborate-on-an-open-objective). Use the pinned project dependencies and an equipped Mac. Each arm gets at most two tool-free sessions per decision, 192 output tokens and 25 seconds each, up to 3,600 UTF-8 bytes of data per session. A solo agent can revise using both inputs. Independent agents supply sets. A cooperating pair has one contribution of up to 480 bytes. Each condition has the same total evidence available. Exact prompts, history and actual costs differ. The scoring harness never passes the answer key to the model. The isolated reasoning runs exclude network and human time.

```sh
npm run study -- 74b8a4378b410793c385bc16d6071536
npm run study -- 6c2f8fe6e03256ea8543cbf53e3be3e3 --sets
npm run study -- d721d794b2f892bac5030aa8191aa4a8 --practice
```

See [EXP-023](../docs/experiments/EXP-023.md), [EXP-024](../docs/experiments/EXP-024.md) and [EXP-025](../docs/experiments/EXP-025.md). The last command reruns calibration on six prior examples. Reproduce the reference scores without inference using the commands below.

```sh
npm run study -- 74b8a4378b410793c385bc16d6071536 score tests/fixtures/transfer-reference.json
npm run study -- 6c2f8fe6e03256ea8543cbf53e3be3e3 --sets score tests/fixtures/transfer-followup-reference.json
npm run study -- d721d794b2f892bac5030aa8191aa4a8 --practice score tests/fixtures/transfer-practice-reference.json
```

For a new study, freeze the protocol first. Draw a new 32-digit hexadecimal seed, check against previous records, and keep the bank out of development. These published banks are now regression data. Export synthetic questions without keys using `node scripts/transfer.ts SEED --practice questions`. For an independently approved model run, give each isolated session only one case, no tools and the same caps as solo. Keep a versioned resource record including input bytes, calls, latency, output tokens, failures and cost. Use the same digest, a descriptive source, arm `frontier` and an ordered array of answers as in the fixtures. Use `!` for failures and `?` for unresolved cases. The importer validates bank identity and scores predictions. It cannot verify source independence or enforce provider budgets. There is no remote call in this harness.

For two willing adults in a supervised session, run `npm run study:manual -- SEED --practice` in a private terminal with recording disabled. Omit the flag for EXP-023 or use `--sets` for EXP-024. Each must opt in first. Give each a separate record, one question and one answer up to 480 bytes each, with 50 seconds total including keyboard handoffs. No AI or side discussion. Look away during the other turn. Screen clearing does not guarantee deletion from terminal scrollback. Stop at any time with Ctrl+C. Report aggregate correct, unresolved, false commitments and elapsed time. The tool saves no transcript. Keep real participant records outside Git. No scripted control represents human performance.

## Open-ended relationship study

[EXP-026](../docs/experiments/EXP-026.md) compares working independently with handing a draft to the other person in either direction. A policy can also learn which approach to use from earlier ratings. Run the tests without a model using `node --test tests/open.test.ts`.

For fresh inference on an equipped Mac, run the following from the Git root. The [synthetic briefs](../scripts/open-briefs.ts) are now public regression material. Changing the seed only changes their order. Reserve new material before testing a new hypothesis.

```sh
npm run study:open -- 29a87446f4d566c10116848056de185b
```

The driver prints a private temporary directory. Wait for completion. Set `RUN` to that printed path and keep it outside Git. Only use this procedure with the invented records generated by the driver. To keep the primary review masked, avoid opening the key, practice order and secondary grades until all three passes are complete.

```sh
node scripts/open-review.ts show "$RUN" 1 1
node scripts/open-review.ts grade "$RUN" 1 "$CODES"
node scripts/open-review.ts finish "$RUN"
```

The first number after the directory is the pass. The second number in `show` is the first row to inspect. Use 1, 10, 19, 28, 37 and 46 to see all 54 packets, nine at a time. Each packet contains the common goal, observation A, observation B and two proposals in shuffled order. Brackets contain evidence. Grade the actions using the frozen rubric, allowing any feasible combination. Set `CODES` to 54 space-separated codes in review order before calling `grade`. Repeat show and grade for passes 2 and 3 before calling `finish`. Pass files cannot be overwritten by the command.

| Code | Judgment |
|---|---|
| - | Neither observation used |
| A or B | One observation put to use |
| D | Both used in disconnected or incompatible steps |
| J | Both used together coherently |
| + suffix | Specific verification or fallback, e.g. J+ |
| V | Hard constraint violated, no suffix |
| F | Missing result, no suffix |

For the exploratory count of identical proposals, run `node scripts/open-review.ts repetitions "$RUN"` after `finish`. It compares proposal text before the bracketed evidence. The optional secondary check now uses a fresh Qwen request for each complete synthetic packet on the same Mac. Run `node scripts/open-review.ts audit "$RUN"` followed by `node scripts/open-review.ts compare "$RUN"` after locking the primary ratings. The reviewer sees both synthetic observations. This privilege is confined to the experiment. No participant can read another notebook.

`finish` writes numeric measurements and codes to `scores.json`. Replay them with `node scripts/open-review.ts report "$RUN/scores.json"`. Omit raw packets, keys and runtime files from version control. The stored codes are enough to audit the [selection and scoring logic](../scripts/open-score.ts). Reproducing judgments requires a fresh masked assessment. The [inference driver](../scripts/open-run.ts) contains no provider or network transport calls.

Replay both reviews, paired results and repetition counts for EXP-026 without inference or temporary files.

```sh
npm run study:review -- report tests/fixtures/open-relationship-scores.json
```

Rows follow the seed order within each pair. The three entries in each rating, cost or repetition vector refer to independent, A then B and B then A respectively. The secondary array contains the alternate review codes. Only invented cases and non-textual measurements are published.

## Open-ended reconciliation

Replay [EXP-027](../docs/experiments/EXP-027.md) locally without a model.

```sh
node --test tests/reconciliation.test.ts
node scripts/open-review.ts --plans report tests/fixtures/reconciliation-scores.json
```

For fresh inference on the equipped Mac, use the assignment below or supply a fresh random 32-character lowercase hexadecimal seed. Changing the seed shuffles and assigns the same synthetic briefs. New challenges require a new bank. Keep the printed run directory private.

```sh
npm run study:reconcile -- 8ec71f4b419232fda50e28e4b443bb85
node scripts/open-review.ts --plans show "$RUN" 1 1
node scripts/open-review.ts --plans grade "$RUN" 1 "$CODES"
node scripts/open-review.ts --plans audit "$RUN"
node scripts/open-review.ts --plans finish "$RUN"
node scripts/open-review.ts --plans compare "$RUN"
```

Set `RUN` to the printed directory. For each pass from 1 through 4, show pages starting at 1, 13, 25 and 37. Each row gives the objective, A’s observation, B’s observation and two shuffled parts of the proposed solution. Use the same rubric as EXP-026 on actions and checks. A row missing both parts gets F. Set `CODES` to 48 space-separated ratings for each pass before grading it. Lock all four passes before revealing any results. The secondary audit can run independently. Use `compare` only after a complete audit. Retain anonymous codes and cost counters alone. Remove temporary reviews, keys and outputs after verification.

## Checking clarification

[EXP-028](../docs/experiments/EXP-028.md) and [EXP-029](../docs/experiments/EXP-029.md) use paired synthetic cases with exact feasibility checks. Replay the stored numeric results without any model, relay or private files.

```sh
node --test tests/follow-up.test.ts
node scripts/clarification-run.ts report tests/fixtures/clarification-scores.json
node scripts/clarification-run.ts report tests/fixtures/clarification-direct.json
node scripts/clarification-run.ts report tests/fixtures/clarification-arithmetic.json
node scripts/clarification-run.ts compare tests/fixtures/clarification-arithmetic.json tests/fixtures/clarification-direct.json
```

For new inference use the same equipped Mac setup as the open-ended study. Standard output contains synthetic numeric predictions, status codes, the bank fingerprint and cost totals. Progress goes to standard error. Keep any run files outside the checkout. The first command uses the original bank. The next two use the second bank with identical assignments. Reusing these seeds replays known challenges.

```sh
node scripts/clarification-run.ts d99ff189b0b880de0784b983af0d065b
node scripts/clarification-run.ts ffccb5d8c3a49e50848b14a08a00ce12 direct
node scripts/clarification-run.ts ffccb5d8c3a49e50848b14a08a00ce12 arithmetic
```

The [bank and checker](../scripts/clarification-bank.ts) are test-only. No application command accepts a study template, target equation or expected answer. In the [replay](../scripts/clarification-score.ts), a guided policy uses the fixed answer only for a specific question. Otherwise it retains the initial plan. The exact same assessed inputs share inference in memory. A failed plan stays in the denominator. The paired interval is in feasible cases out of 48.

## Comparing local reasoning models

[EXP-030](../docs/experiments/EXP-030.md) reuses both clarification banks. The score replay uses Node only. Each command compares one pair of runs and includes the per-policy results.

```sh
node scripts/clarification-run.ts models tests/fixtures/qwen-scores.json tests/fixtures/clarification-scores.json
node scripts/clarification-run.ts models tests/fixtures/qwen-direct.json tests/fixtures/clarification-direct.json
node scripts/clarification-run.ts models tests/fixtures/qwen-arithmetic.json tests/fixtures/clarification-arithmetic.json
node --test tests/local-model.test.ts
```

On an Apple Silicon Mac with Node 24, the [application and benchmark worker](../src/qwen.ts) expects two files in `../models/exp030/` relative to the Git root. Keep that directory private and outside both repositories. The worker checks both SHA-256 digests before each launch.

| Artifact | Local filename | SHA-256 |
|---|---|---|
| [Qwen3.5-4B, Unsloth Q4_K_M](https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/e87f176479d0855a907a41277aca2f8ee7a09523/Qwen3.5-4B-Q4_K_M.gguf) | `Qwen3.5-4B-Q4_K_M.gguf` | `00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4` |
| [llama.cpp b13331, macOS ARM64](https://github.com/ggml-org/llama.cpp/releases/download/b13331/llama-b13331-bin-macos-arm64.tar.gz) | `runtime.tgz` | `70f1232461e26b002b1fe414e355fb4e5da89aac935632df3f035c683294881b` |

No system installation is needed. The runner extracts a fresh runtime into a private temporary directory and removes it on ordinary shutdown. It starts llama.cpp in offline mode under macOS `sandbox-exec` with IP networking denied. Communication uses a Unix socket in that directory. There is no remote fallback. The commands below use the same local worker as the personal agent. They exercise only synthetic data.

```sh
node scripts/clarification-run.ts d99ff189b0b880de0784b983af0d065b --qwen
node scripts/clarification-run.ts ffccb5d8c3a49e50848b14a08a00ce12 direct --qwen
node scripts/clarification-run.ts ffccb5d8c3a49e50848b14a08a00ce12 arithmetic --qwen
```

Qwen is now the default. The `--qwen` flag is optional. Replay the historical Apple scores from the fixtures above. The old inference helpers were retired after commit `412b9df`. Use sequential runs to limit hardware contention. Preserve standard output outside the checkout for each run. Use the paired `models` command with those file paths to compare new measurements. The worker supplies the same three output schemas through constrained JSON decoding. Qwen records its own token usage. The historical Apple fixtures lack equivalent counts. Input byte totals measure the common application jobs before provider-specific formatting.

## Open-ended Qwen study

[EXP-031](../docs/experiments/EXP-031.md) uses the [new synthetic briefs](../scripts/field-briefs.ts) and the existing four-condition review. Replay the published scores without starting inference.

```sh
node scripts/open-review.ts --field report tests/fixtures/qwen-open.json
```

For a new measurement on what is now a regression bank, use the pinned local Qwen installation. No peer service or real participant is needed. The seed fixes assignment. A separate random key masks the conditions. Keep the printed temporary directory private and set `RUN` to that directory.

```sh
node scripts/reconciliation-run.ts 4324db89634e9c63eb930528fa8293e2 --field
node scripts/open-review.ts --field show "$RUN" 1 1
node scripts/open-review.ts --field grade "$RUN" 1 "$CODES"
node scripts/open-review.ts --field finish "$RUN"
```

Before grading, show each consecutive twelve-row block with offsets 1, 13, 25 and 37. Use the [scoring rubric](../docs/experiments/EXP-026.md#scoring-and-decision) to assign 48 space-separated codes to `CODES` per pass. Record four passes separately, replacing the pass number for both show and grade. Finish only after all four passes. Keep just costs, codes, model identity, usage totals, seed and bank hash for publication. Discard local drafts and the assignment key.

## Reciprocal challenge

[EXP-032](../docs/experiments/EXP-032.md) compares ordinary contribution plus simple synthesis against two challenges and conditional planning. Replay the masked ratings and costs without a model.

```sh
node scripts/challenge-review.ts report tests/fixtures/challenge-scores.json
node scripts/challenge-review.ts pairs tests/fixtures/challenge-pairs.json
```

For a new measurement, use the [pinned offline Mac worker](#comparing-local-reasoning-models). The 72 synthetic briefs are now regression data. No participant records or remote APIs are required. The runner prints a private temporary directory. Set `RUN` to that directory.

```sh
node scripts/challenge-run.ts db44d85e631bc0adb94705a3ccc57e68
node scripts/challenge-review.ts show "$RUN" 1 1
node scripts/challenge-review.ts grade "$RUN" 1 "$CODES"
node scripts/challenge-review.ts finish "$RUN"
```

Inspect consecutive blocks starting at 1, 13, 25, 37, 49 and 61. Each row gives the objective, the two records and two shuffled pieces of output. Grade against the goal and both records. The initial tactic is optional. Assign J for a workable plan that uses both records, P for an incomplete or unsupported plan, V for an explicit violation, H for stopping without committing, F for missing output. An apparent check does not rescue an invalid action. Use 72 space-separated codes per pass. Finish the first pass before viewing the second. Repeat show and grade with pass 2. Run finish only after locking both passes. Keep just the validated score file. Delete the temporary review materials when done.

This reproduces the first comparison, including the original requester prompt in the research runner. To run the EXP-032 procedure on the six diagnostic pairs and the subsequent 26 paired requests, use the commands below. The second command reports findings and decisions only. Add `--review` to print the synthetic plans for grading. Never substitute participant data.

```sh
node scripts/challenge-gate.ts
node scripts/challenge-confirm.ts
```

## Independent constraint verification

[EXP-033](../docs/experiments/EXP-033.md) compares the EXP-032 requester procedure with independent verification on 84 objectives and 120 contexts. Replay the aggregate from classifications and ratings.

```sh
node scripts/verification-review.ts report tests/fixtures/verification-scores.json
```

For a new local measurement on this regression set, use the [pinned offline model](#comparing-local-reasoning-models). Only synthetic material belongs in this runner. The local reviewer sees both owners’ evidence. Set `RUN` to the private temporary directory printed by the runner.

```sh
node scripts/verification-run.ts
node scripts/verification-review.ts show "$RUN" 1
node scripts/verification-review.ts grade "$RUN" "$CODES"
node scripts/verification-review.ts finish "$RUN"
```

Show blocks at 1, 16, 31 and subsequent increments of 15 to the reported total. Each packet lists the required objective, tentative method, requester note, contributor source, optional owner clarification, proposed action and check. Identical proposals under identical evidence get one rating. Set `CODES` to the ordered grades. Use J for an executable joint action satisfying all constraints, P for an incomplete or unsupported plan, V for an explicit contradiction. Holds and failures are recorded by the runner. Any proposed plan on a blocked or unresolved objective is a miss. Grade all packets before revealing the procedure key. Retain only the validated anonymous scores and remove temporary materials.

For the exploratory paired owner intervention, use `node scripts/verification-run.ts --owners` and add `--owners` at the end of each show, grade and finish command. Replay with `node scripts/verification-review.ts report tests/fixtures/verification-owners.json`. The two conditions here both include the follow-up exchange and independent verification. Only the second condition explicitly reviews the updated tactic.

## Frontier comparison

[EXP-037](../docs/experiments/EXP-037.md) includes isolated GPT-6.3 Astra runs on new constrained decisions and a separate comparison on the prior EXP-036 natural-language challenges. Run `npm run study:frontier` to replay the [decisions](../tests/fixtures/frontier-scores.json) and [masked author scores](../tests/fixtures/frontier-natural.json) offline. The replay needs no login, model, network connection or participant data. Run `node --test tests/frontier.test.ts` for the bank, projection and scoring checks.

The following commands reproduce model inference on the now familiar synthetic cases. The offline steps need the [pinned Qwen setup](../docs/local-network.md#local-qwen-setup). Keep raw results in the private temporary directories the scripts print.

1. Run `node scripts/frontier-questions.ts` to generate local questions. Review both owners' questions and the [frozen answers](../scripts/frontier-releases.ts) before any re-evaluation. If questions change, reassess releases before drafting.
2. Run `node scripts/frontier-local.ts` for the local decision workflows. The optional starting case number is for resuming at an unsaved case after an interruption. Preserve completed cases and count failures. Run `node scripts/frontier-natural-local.ts` for the separate natural-language pass and `node scripts/frontier-diagnostic.ts` for exploratory controls.
3. **External inference is optional.** With explicit authorization to use an existing Codex login, run `node scripts/frontier-codex.ts questions --send-synthetic-only`. Review questions before running the same command with `pooled`, `consulted` or `natural` in place of `questions`. Each mode sends 18 fictional prompts through separate Codex CLI invocations. These commands use account resources. The runner is restricted to fixed synthetic projections. Never substitute participant files. Version and configuration are in the report.
4. To reconstruct the decision fixture run `node scripts/frontier-record.ts QUESTIONS POOLED CONSULTED LOCAL LOCAL_QUESTIONS` with the corresponding five temporary result.json paths in order. Review the printed JSON. To grade fresh free-text answers use `node scripts/frontier-mask.ts REMOTE_NATURAL LOCAL_NATURAL` with the two natural-language result.json paths. Grade masked.json before reading key.json. Use the EXP-036 rubric and track which missing facts were actually supplied. Keep the results of any new study separate.

For a voluntary human control run `npm run study:manual -- cb0a8865923c834dbfdd820aa44a8d3c --frontier` with two consenting adults. Each owner gets their own facts up front. The 50-second pass-the-keyboard procedure uses one exchange and saves no answers. The benchmark operator must keep the scoring key and prior results away from participants.

## Numerical comparison

Run `npm run study:limits` to replay [EXP-038](../docs/experiments/EXP-038.md) from [synthetic labels and aggregate costs](../tests/fixtures/limit-scores.json) offline. The replay also runs the retrospective fixed control on in-memory participants. Run `node --test tests/limits.test.ts` for arithmetic, scoring, evidence and revocation tests. A correct hold earns overall credit. The solved column counts only feasible choices. Paired requires both a supported outcome and a stop on the matched veto.

For a new local run use the [pinned Qwen files](#comparing-local-reasoning-models). Each command writes private results under a fresh temporary directory. The banks are now regression data.

- `node scripts/eligibility-probe.ts` compares the original verifier with the narrower two-record check.
- `node scripts/limit-run.ts` runs the two methods on the 18 development cases.
- `node scripts/limit-run.ts --fresh` uses the 30-case bank including the prior workflow. Add `--comparisons-only` for the two current comparisons alone.
- `node scripts/limit-run.ts --prose` runs the six previously missed cases and the twelve additional cases.

All local commands use the current reader, which supports more wording than the initial trial. Keep the primary results frozen. The optional external reference requires explicit authorization for `node scripts/frontier-codex.ts limits --send-synthetic-only`. It uses 30 isolated sessions and consumes account resources. It accepts only the built-in fictional bank. The offline replay never invokes the CLI.

To inspect a new aggregate, supply the five private result.json paths to `node scripts/limit-record.ts PRIOR PRIMARY FRONTIER PROSE RECHECK` in that order. PRIMARY includes the old workflow and RECHECK contains only the two comparisons. Inspect the emitted JSON separately from the original scores. Keep model logs, intermediate prompts and owner records outside the repository.

## Open-ended relationship study

Run `npm run study:working` to replay the [EXP-039 results](../docs/experiments/EXP-039.md) from [case grades and resource totals](../tests/fixtures/working-scores.json) offline. Use `node --test tests/working.test.ts` to confirm bank identity, consent, separation of lessons from verification, and score calculations. These cases are now regression data.

1. With the existing pinned local Qwen installation run `node scripts/working-run.ts first`, then repeat with `transfer` and `withdrawals`. The latter two load the simulated second reviews. Each phase writes a result.json under a private temporary directory. `node scripts/working-probe.ts` checks the exploratory wording adjustment without generating a plan.
2. The optional frontier comparison needs explicit authorization. `node scripts/frontier-codex.ts working --send-synthetic-only` invokes 24 isolated sessions and uses account resources. Only the built-in synthetic projection is accepted. Keep real user data out of all research runners.
3. Run `node scripts/working-mask.ts FIRST TRANSFER WITHDRAWALS FRONTIER` with the four result.json paths in order. Review masked.json in the printed directory without opening key.json. Record grades.json in that directory as an array of 24 strings, one character for each distinct draft in the displayed order. Use B for an actionable plan also meeting the preference, J for meeting both requirements alone, P for incomplete, V for a violation and A for abstaining. On withdrawal use S for an explicit stop, V for proceeding, A for a nonspecific pause or P for another unresolved response. Paired drafts count as a single submission. H and F are assigned automatically for verification holds and failures. Run `node scripts/working-record.ts DIRECTORY` to inspect aggregate costs and per-case grades. Preserve the original fixture.
4. For a separate manual control run `npm run study:working:manual` on a private terminal with two consenting adults and an independent reviewer. Keep the answer criteria away from the problem solvers. Each case allows 75 seconds for one question, one reply and a proposal. Review occurs separately. No transcripts are saved by the script. A shared terminal may retain scrollback. Use fictional information only. This exercise cannot equate human effort and model time.

## Local engines and collaboration

Use `npm run study:field` for the [EXP-041](../docs/experiments/EXP-041.md) replay. This is a local synthetic study. The replay needs only the public score fixtures and does not run inference.

For a new measurement on Apple silicon use the existing [EXP-030 runtime](#comparing-local-reasoning-models). The research CLI accepts the following fixed Q4_K_M text weights. Stage the individual file under `../models/exp041/` outside Git with the exact local filename below. Check [the pinned hashes](../src/qwen.ts) before launching. The CLI verifies them again. Avoid running two models concurrently.

| CLI argument | Local file | Public weight revision |
| --- | --- | --- |
| e2b | `gemma-4-E2B-it.gguf` | [Gemma 4 E2B IT](https://huggingface.co/unsloth/gemma-4-E2B-it-GGUF/blob/0314792d7f1f7e229411f620751375812bb9faf2/gemma-4-E2B-it-Q4_K_M.gguf) |
| e4b | `gemma-4-E4B-it.gguf` | [Gemma 4 E4B IT](https://huggingface.co/unsloth/gemma-4-E4B-it-GGUF/blob/bfc15c382204943c3a8fff0c750b94ae2364d7a3/gemma-4-E4B-it-Q4_K_M.gguf) |
| 9b | `Qwen3.5-9B.gguf` | [Qwen3.5 9B](https://huggingface.co/unsloth/Qwen3.5-9B-GGUF/blob/3885219b6810b007914f3a7950a8d1b469d598a5/Qwen3.5-9B-Q4_K_M.gguf) |

1. Run `node scripts/field-run.ts 4b quick` and `node scripts/field-run.ts 4b high`. Repeat quick with each of the candidate arguments above. Each run prints the path of a fresh private directory. These procedures use the production schema, offline process sandbox and response validation. Energy estimation samples the whole Mac. Model downloads and other activity affect it.
2. Run `node scripts/field-pair.ts e4b` for the controlled owner comparison. The script reuses the same approved contributor answer and identical verifier calls within a task. It never uses the model's generated supporting fact as the owner's original source. Three combination methods receive the same evidence. The owner-only control lacks the partner's note.
3. For an existing Strata installation configured for Inkling 2 Mini SQ-10 on Metal, `node scripts/field-strata.ts` uses a temporary offline server on loopback with an ephemeral key and a smaller 4,096-token context. It checks memory pressure before each new request. Keep partial runs separate from complete comparisons. The application does not invoke Strata.
4. Use `node scripts/field-mask.ts RESULT...` with the result.json files from these procedures. Grade masked.json before opening key.json. Use the same [grade codes](#open-ended-relationship-study) in grades.json with one string per task. The recorder assigns a dash to unrun cases. Run `node scripts/field-record.ts DIRECTORY` to validate and inspect the resulting fixture. Never overwrite prior grades with exploratory reruns.
5. The optional reading copy uses the matching review directory and the original EXP-039 Astra result file. Run `node scripts/field-reader.ts DIRECTORY ASTRA_RESULT` with the matching score fixture. The script writes a static local HTML file in the private directory. Keep raw proposals and local device telemetry out of the public repository.

For the exploratory Qwen follow-up run `node scripts/field-transfer.ts` with the original 4B installation. Keep that result separate. Run `node scripts/field-mask.ts TRANSFER_RESULT` and grade the new directory in the same format, using empty strings for cases without a proposal. Pass both directories to `node scripts/field-record.ts DIRECTORY FOLLOWUP_DIRECTORY`. The complete reading copy uses `node scripts/field-reader.ts DIRECTORY ASTRA_RESULT FOLLOWUP_DIRECTORY`. The raw result files stay on the local machine. Never run these scripts with participant records.

## Matched thinking budgets

Run `npm run study:matched` to replay [EXP-042](../docs/experiments/EXP-042.md) offline. The replay uses the original five pooled scores in `field-scores.json` and the three additional high-effort runs and two smaller-context trials in `field-matched.json`. It validates the case bank and compares the same briefs at each effort level.

To reproduce the three added conditions, use the [same pinned weights](#local-engines-and-collaboration). Run `node scripts/field-run.ts e2b high --probe` on an unrelated synthetic brief. A successful high probe requires a nonempty reasoning channel and a valid final response. Then run `node scripts/field-run.ts e2b high` in a fresh worker. Repeat with `e4b` and `9b`, sequentially. The CLI also accepts `4b` for the established model and `quick` for the lower budget. Avoid overwriting recorded runs.

To reproduce the separate smaller-context check, use `9b4k` for both high and quick. If pressure interrupts a worker, keep the completed prefix. A new process can continue it with `node scripts/field-run.ts 9b high --resume planetary-field-ABC123` using the printed directory basename for the same model and mode. Never include a prefix and its continuation as separate trials.

Mask the five new result files together via `node scripts/field-mask.ts E2B_RESULT E4B_RESULT QWEN9_RESULT SMALL_QUICK SMALL_HIGH`. Grade using the [existing codes](#open-ended-relationship-study), preserving earlier judgments for verbatim matches on the same brief. Inspect `node scripts/field-record.ts NEW_REVIEW` before updating any aggregate. With both private review directories, `node scripts/field-reader.ts ORIGINAL_REVIEW --matched NEW_REVIEW` renders all recorded conditions against the frozen scores. The public fixtures exclude raw proposals and reasoning.

## Reviewing blocked tasks

Run `npm run study:scope` to replay the [EXP-043](../docs/experiments/EXP-043.md) results without inference. The report separates useful drafts, withheld drafts and permission to begin drafting. The original working and verification study scripts retain their [historical check](../scripts/study-verification.ts) for comparability. Use `node scripts/scope-run.ts working` or `node scripts/scope-run.ts recheck` with local Qwen to exercise the current product. All records are fictional.

## Intelligence preservation

[EXP-044](../docs/experiments/EXP-044.md) compares direct Astra with two simulated owners, with and without local Qwen assistance. The public [decision bank](../scripts/preservation-bank.ts) is now familiar. Use a new bank for a new blind test.

Run `npm run study:preservation` for offline replay or append ` -- --json` for machine-readable results. No credentials or model downloads are required for replay. `node --test tests/preservation.test.ts` independently reconstructs the numerical answers from the evidence and checks scoring.

Fresh inference uses the same Mac installation as EXP-039 and requires separate authorization for synthetic provider requests. `node scripts/preservation-local.ts` starts the offline contributor and prints a private temporary directory. Set `run` to that directory. The opt-in provider stages below use the existing ChatGPT login. They send invented cases and derived fictional suggestions. Never substitute participant files. The six cases in a batch share one provider context. The stages can be run in this order.

```sh
node scripts/preservation-astra.ts "$run" reference --send-synthetic-only
node scripts/preservation-astra.ts "$run" coordination --send-synthetic-only
node scripts/preservation-astra.ts "$run" contributors --send-synthetic-only
node scripts/preservation-joint.ts "$run"
node scripts/preservation-astra.ts "$run" decisions --send-synthetic-only
node scripts/preservation-record.ts "$run" > "$run/scores.json"
```

Each completed provider batch and joint review is saved once. Repeating an interrupted provider stage checks the input digest before skipping an existing batch. A model answer that scores poorly receives no retry. Inspect the exported scores before replacing any fixture. The exporter omits all provider conversations, messages and draft text.

For an interactive local copy of the scored results, run `node scripts/preservation-view.ts > "$run/report.html"` with a private output directory. The page has no external assets or requests. Switch between effort levels and filter for model holds, draft mismatches, missed outcomes or control cases.

## Progressive owner review

[EXP-045](../docs/experiments/EXP-045.md) uses fictional open-ended briefs and grades individual requirements. Replay the saved decisions with `npm run study:intervention` or `npm run study:intervention -- --json`. Use `node scripts/intervention-view.ts` with output redirected to a private HTML file for interactive comparison. These commands run offline. The bank and grading rules are now public and familiar.

To repeat live inference, use only a private run directory, the pinned offline Mac installation and separate authorization for synthetic provider requests. Never substitute participant files. Start `node scripts/intervention-local.ts` in one terminal. It prints a temporary directory, runs local drafts and waits for simulated contributors. Set `run` in another terminal to the printed directory. The opt-in commands send only fictional benchmark data and derived responses. The graders additionally see the evaluation criteria.

```sh
node scripts/intervention-astra.ts "$run" initial --send-synthetic-only
node scripts/intervention-astra.ts "$run" request --send-synthetic-only
node scripts/intervention-astra.ts "$run" full --send-synthetic-only
node scripts/intervention-grade.ts "$run" first --send-synthetic-only
node scripts/intervention-grade.ts "$run" second --send-synthetic-only
node scripts/intervention-record.ts "$run" > "$run/scores.json"
```

Provider batches and local runs use write-once checkpoints. Pass the original directory as the first argument of the local runner to resume interrupted work. An existing provider response is reused only for an identical prompt hash. To audit a masked sample, append `audit` to the record command, make an independent assessment, then append `ratings` instead to see the original grades. Keep all raw answers outside the repository.

## Owner judgment

Run `npm run study:priority` offline to recompute [EXP-046](../docs/experiments/EXP-046.md) from anonymous per-case ratings and workload counts. The first two studies retain their historical implementations' results. A fresh inference run always uses current product code.

For a new measurement on an equipped Mac use a private temporary directory. The following commands run Qwen locally and then use external Astra sessions. Run these only with permission to transmit the fictional benchmark and use the existing login. Never substitute participant files. Start the local producer and the tap sessions concurrently because drafting waits for simulated choices. Use a new directory for every run. Do not mix banks or implementation versions.

```sh
study=$(mktemp -d /private/tmp/planetary-priority-XXXXXX)
node scripts/priority-local.ts "$study" --validation &
producer=$!
node scripts/priority-astra.ts "$study" tap --send-synthetic-only --validation
wait "$producer"
node scripts/priority-astra.ts "$study" full --send-synthetic-only --validation
node scripts/priority-grade.ts "$study" base --send-synthetic-only --validation
node scripts/priority-grade.ts "$study" finish --send-synthetic-only --validation
node scripts/priority-record.ts "$study" --validation
```

The extraction command prints sanitized scores. Keep raw records outside source control. The stored bank digest guards against accidental edits. The scripts use private files, one fictional case per goal per session and no tools. The mask groups identical outputs so repeated drafts inherit a single rating. Exact reproduction of provider answers is not guaranteed. None of the three published banks remains unseen after this experiment.

## Routing and agent roles

Run `npm run study:dispatch` to replay [EXP-047](../docs/experiments/EXP-047.md) offline. Each row represents a fictional task, with first route, final route, delivery call count and, where applicable, task completion. Full text and session identifiers are excluded from the fixture.

To reproduce the model calls, use only the fixed fictional bank. The first command after directory creation uses the installed offline Qwen model. The two commands with `--send-synthetic-only` use the signed-in Codex CLI for external Astra inference and require authorization. Use a fresh private directory for a new run. Run in sequence for lower memory use.

```sh
study=$(mktemp -d /private/tmp/planetary-routing-XXXXXX)
node scripts/dispatch-local.ts "$study"
node scripts/dispatch-astra.ts "$study" roles --send-synthetic-only
node scripts/dispatch-grade.ts "$study" grade --send-synthetic-only
node scripts/dispatch-replay.ts "$study"
node scripts/dispatch-record.ts "$study"
```

For the separate ten-case check use a new directory, append `--transfer` to each Node command and omit the replay command. The first bank’s optional follow-up comparisons require exact matches. A new run can produce different answers that make these replays unavailable. The role experiment replays unchanged local outputs by exact message content. New downstream inputs run through the assigned model. Each distinct Astra job has its own tool-free session. Only the sanitized summary belongs in source control. The role and grading sessions are study instruments, unavailable from the owner API. These published prompts are now regression data.

## Capability learning and discovery

Run `npm run study:capabilities` to replay the [two banks](../docs/experiments/EXP-048.md) using the saved synthetic rankings. To repeat the model trials on an Apple silicon Mac, use the installed [offline Qwen](../docs/local-network.md#local-qwen-setup), the pinned checkout and a local cache containing `nomic-ai/nomic-embed-text-v1`. The directory supplied for dependencies must have the same lockfile as the checkout. All participants and owner choices are fictional.

```sh
export RESONANCE_CHECKOUT=../resonance
export RESONANCE_DEPENDENCIES=/path/to/prepared/resonance
export RESONANCE_MODELS=/path/to/offline/models
study=$(mktemp -d /private/tmp/planetary-skills-XXXXXX)
node scripts/capability-learn.ts "$study"
node --experimental-transform-types scripts/capability-discovery.mjs
node --experimental-transform-types scripts/capability-discovery.mjs --transfer
npm run build
node --test --test-name-pattern='Learned capability' tests/collaboration.local.ts
```

Learning produces a private numbered JSON string for each synthetic person. Inspect these for support and confidentiality before any reuse. Discovery replays the reviewed, frozen [proposals](../tests/fixtures/capability-proposals.json), with the original daily description on abstention. Browser trials use fresh processes and the actual local relay. Use `CHROMIUM_PATH` when the installed Playwright browser is in a separate location. No provider, live relay or personal history is required.

## Concurrent team collaboration

Run `npm run study:team` offline to replay [EXP-049](../docs/experiments/EXP-049.md). For new matching and browser runs set the three Resonance environment variables described in [capability learning](#capability-learning-and-discovery). Use the existing offline Qwen and Chromium installations.

```sh
node --experimental-transform-types scripts/capability-discovery.mjs --team
npm run build
node --test tests/team.local.ts
PLANETARY_TEAM_CASE=paper node --test tests/team.local.ts
PLANETARY_TEAM_CASE=festival node --test tests/team.local.ts
```

The first command prints fresh candidate positions and scores for comparison with the saved fixture. Each browser trial starts its own disposable synthetic team. The paper trial also runs Qwen for the two contributors. The other trials supply scripted owner replies. All three use requester Qwen. Allow for normal relay pacing.

## Local offer review

Use `npm run study:fit` for the offline [EXP-050](../docs/experiments/EXP-050.md) tables and input checks. For fresh synthetic measurements, prepare the same local dependencies, model locations and browser as in [team collaboration](#concurrent-team-collaboration). From the repository root run

```sh
node --experimental-transform-types scripts/capability-discovery.mjs --team
node --experimental-transform-types scripts/capability-discovery.mjs --fit
node scripts/fit-run.ts
node scripts/fit-run.ts --fit
node scripts/fit-run.ts --second
node scripts/fit-run.ts --fit --second
npm run build
PLANETARY_TEAM_CASE=fit node --test tests/team.local.ts
```

The two discovery commands print the rows used by the original and new fixtures. Compare them before reusing the recorded candidate order. The model commands print findings and aggregate usage without saving explanations. The second pass uses the corresponding frozen quick decisions to preserve the same set of disagreements. The browser test uses the December 2026 match examples. Monthly projection changes can move a score across the threshold.

## Pre-contact assessment

Run `npm run study:precontact` to validate the recorded scores, wording checks and quick offer verdicts for [EXP-051](../docs/experiments/EXP-051.md). For new measurements, use the same offline setup as [local offer review](#local-offer-review). Keep the pinned Resonance checkout read-only.

```sh
node --experimental-transform-types scripts/capability-discovery.mjs --precontact
node scripts/precontact-openings.ts
node scripts/precontact-openings.ts --fresh
node scripts/fit-run.ts --precontact
npm run build
PLANETARY_TEAM_CASE=precontact node --test tests/team.local.ts
```

Compare the first three outputs to the saved discovery, old and fresh opening fixtures. The fourth command reads the frozen candidate order and evaluates only the top scores including ties. It prints a new review fixture. Compare each output before reusing a dependent result. The choices and downstream verdicts use the same quick profile in all arms. The browser test uses the December 2026 projection and separate loopback relays. No human owner or online inference is required.
