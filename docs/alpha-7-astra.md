# EXP-131 · Astra comparison protocol

Freeze before calling either model. Use the six published [EXP-130](experiments/EXP-130.md) jobs again, with no prompt tuning. These are familiar regression cases. A separate development agent will grade the shuffled work using the [existing rubric](alpha-7-context.md#gates) and only the objective, local facts, received evidence and draft. Report frozen scores and blind grades separately. No field or population claims.

## Comparisons

1. Run the existing fresh network twice per case. Change only the execution profile between local Gemma E4B quick and isolated Codex CLI gpt-6.3-astra high. Alternate order. Test discovery on the four jobs with available collaborators. Count required sources obtained, contacts, extra contacts, completion and first choices. Keep two solo tasks as controls.
2. On each acquired packet give each model one fresh writing call. Both get byte-identical task data and the existing delivery instruction, without plans, verification or grading fields. This separates acquisition from use of evidence. Score network vs reader on its own evidence, and reader vs reader on both packets. Never count the two packets as independent jobs.
3. On the Gemma packet separately add the two prior goals or two unrelated goals from the bank to each reader. Alternate order. Compare against fresh and unrelated within each model. Report lengths without claiming token matching across providers. This tests seeded personal context, not longitudinal memory or expertise.

Primary outcomes are paired usable gains and losses with identical evidence and network source coverage. Report missing sources, abstentions, wrong work and incomplete answers. Preserve invalid runs as failures and identify missing dependent cells. Also report elapsed time and token consumption by profile, including CLI overhead where reported. Different reasoning budgets and system instructions make this a practical profile comparison. No default changes. Improvement on at least two tasks with no loss on both grades justifies replication only.

## Boundaries

New fictional participants authorize the same one-job public requests and current evidence, separately for both networks, local and Astra processing and same-task private evaluation in this disposable run. Only synthetic case inputs are permitted. No historical run data, owner accounts as task content, product integration, real mail or saved raw work. Keep role contexts separate, one local Resonance exchange per selected peer, scripted test mail, existing grant expiry and no feedback to agents. The external service processes fictional text. Independent acquisition runs are never given the other network's results.

Maximum 78 Astra calls, sequential. Four collaborative rounds of at most 12 calls each, two solo rounds of three and 24 reader calls. Included ChatGPT subscription only with the existing pre-call allowance check, named model at high effort, no tools or fallback. Stop external requests on access or quota failure. No paid API. Timings for readers exclude acquisition. Report local startup separately. No cost equivalence from token counts.

## Reproduction and supplemental check

The comparison calls an external provider. Use the [local prerequisites](alpha-7.md#run-the-study), Node 24, a supported Codex CLI with Astra high, and separate permission for the included quota. The CLI must report a ChatGPT login and the existing allowance check must pass before every request. Do not repeat the run automatically. The local-only EXP-130 command never invokes this entry point.

```sh
node --test tests/seven-*.cases.ts
study=$(mktemp -d /private/tmp/planetary-seven-XXXXXXXX)
node --experimental-transform-types scripts/alpha-five-astra.ts seven --send-synthetic-only "$study"
node --experimental-transform-types scripts/seven-context-report.ts blind "$study" --paired
```

As a sensitivity check added after launch and before grading, have two independent reviewers use the same shuffled `blind.json`. Each sees only the synthetic blind packet. The primary produces `ratings.json`, the second produces `second.json` in the [same format](alpha-7-context.md#reproduce). Keep both. Never select a preferred reviewer by result. Run the following to produce the numerical report and verify that the source packets match. Remove the disposable study files after verification.

```sh
node --experimental-transform-types scripts/seven-context-report.ts score "$study" --paired
```

The first half of each arm name identifies the inference profile. The suffix `network` means the full agent loop, including the two tasks without any collaborators. The suffix `reader` uses Gemma's acquired evidence, `alternate` uses Astra's, and `personal` and `unrelated` use Gemma's plus the assigned examples. The `usable` column is the primary judgment. The `second` column holds the supplemental classification. Blank memory usage for Astra means unmeasured. The shared ledger reserves review and matching fields for EXP-130.
