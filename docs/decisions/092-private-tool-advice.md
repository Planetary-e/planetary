# 092 · Check a calculator suggestion and compare a proposal privately

20 December 2026 · Alpha 3 integration · [EXP-112](../experiments/EXP-112.md)

## Why

[EXP-111](../experiments/EXP-111.md) found a useful second pass on new calculator requests, with 34/48 complete scenarios versus 24/48 directly. The revised procedure reached 36/48 but lost two earlier successes and continued after a correction. The manual picker and [explicit guide](091-clarification-procedures.md) remain available by default.

## Decision

**Calculator advice v1** is optional in the standalone owner process. One explicit submission authorizes at most two local Gemma calls within 60 seconds. A new workspace revision consumes approval before inference starts. A first proposal for a specific calculator triggers a separate fit check by the same model. A question or decline needs one call. The trusted application validates the route, blocks unexpected outputs, rechecks expiry and aborts on cancellation. Failure leaves manual selection available. The owner must open the guide, confirm applicability, enter numbers and submit separately. Advice cannot open a form, extract arguments, run tools, edit projects or contact anyone.

**Private procedure comparison v1** requires a separate opt-in for each request. The server evaluates the frozen [EXP-111 revision](../../benchmarks/dialogue-procedure-v2.json) against the checked opening decision using the same [interpreter](../../src/tools/dialogue-policy.ts) as the experiment. No new inference or prompt. No generated reply interpretation. The owner answers through explicit controls. A proposal failure skips comparison. Only the normal checked label reaches the guide. Automatic adoption, even after a perfect run, remains unavailable.

The owner may separately give the preferred first step before inference. With no rating, count only the run and disagreement. With a rating, compare both predictions against that choice. Count gains, losses and incorrect non-stop predictions, including new ones. These are owner preferences, potentially biased or repeated, and cannot prove correctness or permission. With very few ratings even totals may reveal how a procedure behaved. Keep them private.

## Retention and withdrawal

One local owner process holds aggregate counts and one previous snapshot in memory. Erase after one hour from the first observation, on observed clock reversal before the start, owner reset, explicit erasure or process exit. Stop accepting comparisons at 12 retained observations. Undo restores one snapshot. Undoing the first observation clears the comparison. A new comparison requires fresh approval. The next request defaults to ordinary advice. Cancellation, revision changes or erasure during a pending check suppress late results. Neither trial state nor input text belongs in project storage, owner exports, model history or peer traffic.

## Alternatives and follow-up

Sharing the pinned runtime and exact job builders prevents drift between experiment and product. Reusing an always-on worker might reduce cold starts but extends the lifetime of model state. This preview closes each worker after a request. Measure agreement, corrections, rejected requests, latency including startup, tokens and extra model calls. Compare the total effort of asking for advice with picking directly before recommending it by default. Keep the text, operator and account boundaries unchanged unless independently approved.
