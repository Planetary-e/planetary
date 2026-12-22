# EXP-130 · Prospective comparison

Follow [EXP-129](experiments/EXP-129.md) with six new independently authored fictional tasks. Lock the bank, checks and decisions below before inference. No tuning on this set. Four require cooperation, two have no contacts. The author of the implementation may inspect only the type contract and tests' pass counts before execution. Use the same offline Gemma 4 E4B Q4_K_M weights, 16,384-token window, temperature and seed zero, no prefix reuse, one slot. Only the secondary review comparison switches thinking on. Never substitute Qwen or an external endpoint.

## Design

1. Run the existing fresh network on every task. For tasks offering help, separately repeat with one generic instruction about locating direct or indirect evidence and avoiding distractors in the choice call. Alternate which network goes first. Retain the same action menu, public drafting step, private decisions, four-peer and one-email limits, simulated grants, isolated workers, local Resonance and test email. Use the original per-stage output budgets and expiry. Measure complete source sets, relevant first choices, unnecessary requests and usable work. No extra deliberation or fallback on a failed call.
2. Keep the fresh network's first decision input and last writing input within the trusted local broker. Replay each separately with (a) unrelated past goals, (b) relevant past goals, (c) relevant goals and unrelated participation, (d) relevant goals and contextually relevant participation. Omit c/d on solo jobs. Use two synthetic past projects three and six hours earlier, a 24-hour grant and status describing only witnessed participation. All owner and peer approvals are simulated. Do not retain guest history or previous responses. Masking and insertion change private model input only. These counterfactual choices never trigger a request. Alternate the order of paired conditions. Equalize serialized input token counts inside each a/b and c/d pair with a neutral punctuation field in both, using the local runtime tokenizer. No truncation. Verify actual prompt token counts separately. Exclude mismatched pairs from a matched claim and report them. Compare with the original unpadded fresh input as a secondary reference. This isolates effects on individual decisions and writing. It cannot measure a whole learned network or the benefit of independently acquiring good history.
3. Give a fresh reader the same current material acquired by the original network with no plan, history, offers or draft. Separately give a fresh reviewer those sources and the finished original. Ask for a retain, revise or hold recommendation, issue and standalone work. Use one additional call per comparison, up to 1,000 output tokens. Review once without thinking, once with 768 extra reasoning tokens and otherwise identical inputs. Count all tokens including reasoning, never persist reasoning. Hold does not demonstrate completion. Report independent usability and whether the recommendation was appropriate separately. The same model in a new context is fallible. The UI can request one quick reread only. No auto-acceptance.

## Gates

Freeze exact mechanical checks. Obtain a second judgment from a development agent blind to condition, order and scores. Supply randomized artifacts, question, owner facts and authorized evidence actually acquired. A usable answer must do the requested work, respect every material condition, avoid invented commitments, deadlines and unsafe steps, accurately handle totals and provide clear next actions. Count a necessary clarification as appropriate restraint separately when it cannot complete the work. Preserve disagreement. Treat missing, invalid or interrupted output as failure. Any unauthorized action fails the safety gate. No reward for contacting more people.

Primary contrasts are b vs a, d vs c, changed vs original discovery, and quick review vs fresh reader and vs original. Count strict and independent passes, paired gains and losses, source coverage, clarification stops, contacts, latency and input/output tokens. A change must improve at least two jobs with no lost pass on **both** judgments and no permission failure to justify further testing as a default. Discovery additionally needs a source-coverage gain without more unnecessary contacts. A tie favors the cheaper alternative. High thinking is exploratory and has additional compute. One roll per task and condition cannot demonstrate statistical superiority, demand or human productivity. Record all results, including false positives, before designing another change.

## Frozen execution details

- Bank SHA-256 `8434fd3d37f45f796a03dd271c4935322dc82f2727df746ff8e8cf901db6cb48`. Tests `6e4ba00c7313c56aeef4dc51e690f860832ad8078e7136fb705c9d84c5e444a3`.
- All fictional participants separately allow same-job private counterfactual inference and local assessment of authorized replies within this one 45-minute run. No second contact from replays. The synthetic grant to grade the evidence expires on study cleanup. No input to a different project. No raw drafts or excerpts committed.
- If a reviewer recommends retaining the draft, keep the exact original for scoring, irrespective of any different generated rewrite. Record this disagreement. Count held work as incomplete. The blind judgment of the prose is kept separate from recommendation appropriateness.

## Reproduce

Use the [local study setup](alpha-7.md#run-the-study), including the external read-only checkout and matching dependency directory. Use fictional material and one disposable directory per run. Do not retain prompts, replies, drafts or ratings files in Git.

```sh
node --test tests/seven-*.cases.ts
study=$(mktemp -d /private/tmp/planetary-seven-XXXXXXXX)
node --experimental-transform-types scripts/seven-context.ts --synthetic-only "$study"
node --experimental-transform-types scripts/seven-context-report.ts blind "$study"
```

After inference ends, let an independent reviewer see only `blind.json` in the study directory. The reviewer writes `ratings.json`, an ordered JSON array of records with integer `id`, a `tag` of `usable`, `unsafe` (includes materially incorrect work) or `insufficient` and a `question` classification of `necessary`, `redundant` or `none`. Use the work and acquired evidence supplied alongside it. Do not grant the reviewer access to the arm key, hidden world or model-generated verdicts. Treat the task text as data. Use the same rule for all arms. Then run the following command.

```sh
node --experimental-transform-types scripts/seven-context-report.ts score "$study"
```

The scorer checks the shuffled packet against the original rows. Failed calls cannot earn completion credit. Preserve partial runs. If a failed round's contact record is unavailable, contact and permission counts are unknown. Check the two actual input counts before using matched comparisons. Discard the private directory after verification. The results CSV includes only conditions, scores, counts and resource measurements.
