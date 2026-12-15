# Reproducible evaluation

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
