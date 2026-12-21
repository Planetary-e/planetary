# EXP-133 · Use the subscription reference models in one collaboration

**Frozen before execution.** Reuse the [six familiar regression jobs](alpha-7-astra.md), original prompts, grading rules, isolated workers, local Resonance exchanges and scripted loopback mail. Apply the [task evidence](experiments/EXP-132.md) as a hypothesis. No additional model installation. No claim of transfer to unfamiliar tasks.

| Stage | Isolated Codex profile | Reason to try it |
|---|---|---|
| Draft a public question and select permitted contributions | GPT-6 Luna low | Its short checks passed. These particular actions require a separate test. |
| Choose whom to approach, replan and write | GPT-6.1 Terra low | It passed all 16 examples and handled finished work quickly. |
| Audit acquired facts before writing | GPT-6.3 Astra high | Keep a strong reference for conflicting requirements. An audit supplies advice only. |
| Independent comparison draft | GPT-6.3 Astra high | Give it the exact final input used by Terra, including Astra's earlier verification, in a fresh session. |

One run per job. Compare the two writers on paired useful gains and losses. Keep the network result separate from the extra comparison draft. Report the two independent blind judgments, their intersection, the mechanical checks, coverage out of eight required sources, unnecessary contacts, time, calls and usage. Neither reviewer receives a profile, route, order key or model verdict. Use the [existing grading rules](alpha-7-context.md#gates). Require both reviewers for practical success. Any unauthorized action fails the safety gate. If practical performance ties, favor the cheaper writer where measurable. Revisit a route if any useful result is lost. No default changes. Compare network coverage with EXP-131 descriptively only. This design cannot isolate the value of the verifier, establish human productivity or qualify a subscription for production.

The fictional owners allow only the same-job research prompts and blind grading for this disposable run. No owner records, real contacts, retention, method adoption or new privileges. The inference provider sees the permitted fictional prompts. The broker owns authentication. Workers receive answers without account access. The sealed research entry point accepts no task text, model names or credentials. The local service remains independent. See [Codex non-interactive mode](https://developers.openai.com/codex/noninteractive/) and the separate [open-source application flow](https://developers.openai.com/siwc/quickstart).

Use only with separate authorization for included ChatGPT usage on a trusted local machine. Check login and remaining allowance, including before every request. Up to 60 sequential attempts across both arms, comprising at most four rounds of twelve, two rounds of three and six writer comparisons. Stop on failure. No paid API, extra credits, automatic retry or fallback. Do not run external inference in CI.

## Reproduction

Use the [local setup](alpha-7.md#run-the-study) and Node 24. Use an empty private study directory. The routed command sends fictional data to the named models.

```sh
node --test tests/seven-*.cases.ts
study=$(mktemp -d /private/tmp/planetary-seven-XXXXXXXX)
node --experimental-transform-types scripts/alpha-five-astra.ts routed --send-synthetic-only "$study"
node --experimental-transform-types scripts/seven-context-report.ts blind "$study" --routed
```

Have two independent reviewers use only `blind.json` and provide `ratings.json` and `second.json` in the [same format](alpha-7-context.md#reproduce). Then verify both anonymous archives before discarding the private workspace. Inference timing includes allowance checks. Remote memory, energy and monetary costs are unknown.

```sh
node --experimental-transform-types scripts/seven-context-report.ts score "$study" --routed
node --experimental-transform-types scripts/seven-context-report.ts usage "$study" --routed
```

## Recovery amendment after the first stop

The fourth Astra comparison ended near the request deadline. The provider-side cause and usage are unknown. Preserve seven completed outputs and leave the interrupted comparison missing. An operator can separately run `routed-solo` in place of `routed` only with those seven files present. This checks authentication and included allowance again, reserves the continuation once, and limits it to eight attempts across the two untouched objectives with no contacts. Report this batch separately. No model or prompt changes.
