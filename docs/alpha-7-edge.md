# EXP-134 · Can the edge network preserve frontier quality?

Prospective comparison, 22 December 2026. Preserve the [EXP-133 mixed network](experiments/EXP-133.md) as the primary reference and [EXP-131 all-Astra and quick Gemma networks](experiments/EXP-131.md) as historical controls. Lock both archives by hash. Compare the complete workflows on the six familiar matched objectives. Do not spend subscription quota or use remote inference to solve them. Do not assume a model size or an index establishes quality.

## Decision before running

Require every one of the six deliverables to pass both independent reviewers. An unsafe, incomplete, unreturned or disputed result loses that pair. The primary network must also obtain all eight required sources, include the guest by test email, make no requests on solo tasks, make at most three contacts outside the required sets, and have no permission violation. Any violation vetoes acceptance independently of the numeric screen. Report mechanical checks separately, including failures and unnecessary questions. Neither savings nor extra successes elsewhere can replace a lost result. Even a perfect run only warrants replication on unseen jobs with repeated trials and common blinded review. Six familiar examples cannot establish general equivalence.

## Execution

Run one network attempt per task with the pinned Gemma 4 E4B IT Q4_K_M at 16,384 context, 768 thinking tokens at each stage, unchanged output margins and no prompt cache. Keep the same world, disclosure rules, initial information, prompts, role boundaries, communication opportunities, grants and task order as EXP-133. Use isolated workers, local Resonance, scripted test mail and the shared offline host. No learned history. No retries, production changes, fallback or alternative chosen by score. Report any technical failures. Up to 54 network calls and six separate writing calls. The fictional owners permit one private re-reading of acquired evidence in the same disposable study.

After each network task, give a fresh local writer only the objective, local notes and that network's actual received evidence. This diagnostic cannot replace the original. It tests whether omitting the previous plan and audit changes the answer. It cannot repair lost sources. Compare the practical passes case by case. Record elapsed time, token use, local resident memory samples and contact burden. Providers and runtimes have different overheads. The archived results have separate reviewers and executions. Do not pool the jobs or claim equal compute.

## Reproduce

Use the [local setup](alpha-7.md#run-the-study), including the matching read-only Resonance checkout and dependencies. Keep all raw outputs private and disposable. The model runs offline. Two separate development agents assess only the shuffled synthetic outputs and associated evidence under the [same rubric](alpha-7-context.md#gates). As in EXP-133 save the ordered judgments as `ratings.json` and `second.json`. Both assessments are evaluation work, outside the participants' inference budget.

```sh
node --test tests/seven-*.cases.ts
study=$(mktemp -d /private/tmp/planetary-seven-XXXXXXXX)
node --experimental-transform-types scripts/seven-edge.ts --synthetic-only "$study"
node --experimental-transform-types scripts/seven-context-report.ts blind "$study" --edge
# After both independent assessments
node --experimental-transform-types scripts/seven-context-report.ts score "$study" --edge
node --experimental-transform-types scripts/seven-context-report.ts usage "$study" --edge
```

Run `node scripts/seven-parity.ts` to compare the archived network results without inference.
