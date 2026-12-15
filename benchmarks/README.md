# Reproducible evaluation

The public [development cases](fixtures/cases.json) are entirely synthetic. They test the [P-001](../docs/P-001.md) local contract without a model, live network or blind evaluation set.

Each entry represents a request to node B. Keep `private_marker` on that node. Only the `report` field may carry work content out after valid approval. Times use simulated seconds. The `attempts` field counts attempts for the same task. Remove the test oracle, `expected`, before invoking the code under evaluation.

For [EXP-001](../docs/experiments/EXP-001.md), keep held-out cases outside the agent's context. For each attempt, record an ephemeral identifier, condition, method and model versions, success, duration, human minutes, cost, incidents and failure reason. Mark unknown values as missing. Include failures in the denominator and report case counts per condition. Score human-assisted and autonomous runs separately.

[EXP-004](../docs/experiments/EXP-004.md) uses the [frozen discovery set](fixtures/discovery-holdout.json). Expected indexes are zero-based. Only the evaluation driver sees them. Run `node --test tests/relevance.test.ts` for offline replay or follow the [desktop instructions](../docs/resonance-integration.md#run-semantic-discovery-offline) for a fresh paired comparison. Now that this set has been inspected, reserve different cases for future tuning decisions.

[EXP-005](../docs/experiments/EXP-005.md) uses three frozen English banks of 48 offers and 100 requests each. Each expected index refers only to the same bank. The matcher sees plain text without the answer key. See the [reproduction commands](../docs/resonance-integration.md#evaluate-natural-language-suggestions). The banks are now regression data.

[EXP-006](../docs/experiments/EXP-006.md) uses three new synthetic banks with 64 offers and 200 requests each. A request has an initial sentence, a scripted reply and a list of acceptable offer indexes in that bank. The initial decision sees only the opening. The scorer supplies a reply only when prompted. Judgments stay outside the matcher. Repeated openings intentionally have disjoint outcomes. The [loader](../scripts/dialogue-corpus.mjs) checks the frozen hashes and normalized overlap with earlier sets. Use these as regression data after the first evaluation.

[EXP-007](../docs/experiments/EXP-007.md) compares a local language model with EXP-006 on three independently authored banks. Each contains 80 synthetic offers and 300 requests, including 50 pairs with identical opening text and disjoint judgments. Labels refer to zero-based offer positions within the bank. The [manifest](../scripts/reason-corpus.mjs) fixes all three hashes. `npm test` checks the corpus and scoring without requiring the Apple model. Use the [optional commands](../docs/resonance-integration.md#evaluate-a-local-language-model) for actual inference.

[EXP-008](../docs/experiments/EXP-008.md) contains 960 additional synthetic requests across three banks of 80 offers each. Each bank has 270 unique openings, including 50 that appear twice with disjoint outcomes. The [manifest](../scripts/before-corpus.mjs) pins all three. The model sees only the opening. The scorer compares approved search wording with or without the scripted reply. Full evaluation assumes the same reply to any follow-up and approval without editing. Run [the rehearsal](../docs/resonance-integration.md#review-a-search-before-retrieval) to exercise actual editing or cancellation.

[EXP-009](../docs/experiments/EXP-009.md) adds three [hash-checked banks](../scripts/rank-corpus.mjs) with 96 offers and 400 requests each. A request has free-text opening and reply fields and zero or more acceptable indexes local to the bank. Compare both rankers over the same signed hits and scripted responses. The [commands](../docs/resonance-integration.md#compare-local-ranking) also reproduce the development comparison with the previous 960 requests. Reserve fresh cases for future evaluations.

## Transfer between objectives

The [decision study](../scripts/transfer.ts) uses synthetic inputs and the same Apple worker as the [general browser flow](../docs/local-network.md#collaborate-on-an-open-objective). Use the pinned project dependencies and an equipped Mac. Each arm gets at most two tool-free sessions per decision, 192 output tokens and 25 seconds each, up to 3,600 UTF-8 bytes of data per session. A solo agent can revise using both inputs. Independent agents supply sets. A cooperating pair has one contribution of up to 480 bytes. Each condition has the same total evidence available. Exact prompts, history and actual costs differ. The scoring harness never passes the answer key to the model. The isolated reasoning runs exclude network and human time.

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
