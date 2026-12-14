# Reproducible evaluation

The public [development cases](fixtures/cases.json) are entirely synthetic. They test the [P-001](../docs/P-001.md) local contract without a model, live network or blind evaluation set.

Each entry represents a request to node B. Keep `private_marker` on that node. Only the `report` field may carry work content out after valid approval. Times use simulated seconds. The `attempts` field counts attempts for the same task. Remove the test oracle, `expected`, before invoking the code under evaluation.

For [EXP-001](../docs/experiments/EXP-001.md), keep held-out cases outside the agent's context. For each attempt, record an ephemeral identifier, condition, method and model versions, success, duration, human minutes, cost, incidents and failure reason. Mark unknown values as missing. Include failures in the denominator and report case counts per condition. Score human-assisted and autonomous runs separately.

[EXP-004](../docs/experiments/EXP-004.md) uses the [frozen discovery set](fixtures/discovery-holdout.json). Expected indexes are zero-based. Only the evaluation driver sees them. Run `node --test tests/relevance.test.ts` for offline replay or follow the [desktop instructions](../docs/resonance-integration.md#run-semantic-discovery-offline) for a fresh paired comparison. Now that this set has been inspected, reserve different cases for future tuning decisions.

[EXP-005](../docs/experiments/EXP-005.md) uses three frozen English banks of 48 offers and 100 requests each. Each expected index refers only to the same bank. The matcher sees plain text without the answer key. See the [reproduction commands](../docs/resonance-integration.md#evaluate-natural-language-suggestions). The banks are now regression data.

[EXP-006](../docs/experiments/EXP-006.md) uses three new synthetic banks with 64 offers and 200 requests each. A request has an initial sentence, a scripted reply and a list of acceptable offer indexes in that bank. The initial decision sees only the opening. The scorer supplies a reply only when prompted. Judgments stay outside the matcher. Repeated openings intentionally have disjoint outcomes. The [loader](../scripts/dialogue-corpus.mjs) checks the frozen hashes and normalized overlap with earlier sets. Use these as regression data after the first evaluation.

[EXP-007](../docs/experiments/EXP-007.md) compares a local language model with EXP-006 on three independently authored banks. Each contains 80 synthetic offers and 300 requests, including 50 pairs with identical opening text and disjoint judgments. Labels refer to zero-based offer positions within the bank. The [manifest](../scripts/reason-corpus.mjs) fixes all three hashes. `npm test` checks the corpus and scoring without requiring the Apple model. Use the [optional commands](../docs/resonance-integration.md#evaluate-a-local-language-model) for actual inference.
