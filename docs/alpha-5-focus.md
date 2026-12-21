# How much personal context should a follow-up use?

Prospective check after the venue regression. A different development agent supplies eight new synthetic questions and a separate rubric. Freeze the bank and runner before generating. No owner logs or external models. Compare empty, project only and all matched confirmed evidence using the actual approved follow-up command, rotating arm order with one warm, cache-disabled Gemma 4 E4B worker. Hold goal, criterion, question, 192-token ceiling, seed and temperature fixed. Use independent scopes in each arm. Score required and forbidden patterns on the displayed answer. Failed calls and held text fail. Do not change the key after scoring. Measure per-arm passes, paired gains and losses, time, input and output tokens. Distinguish narrower disclosure from factual benefit. Report retrieval misses separately.

Also replay the best of the two evidence policies on earlier cases only, breaking ties in favor of project-only. Require at least two net wins against both static policies, no additional wrong answers on insufficient evidence and a plausible way to recover the cost of obtaining both labels before any automatic adoption. Prior to such evidence leave the context choice with the owner. Never authorize broader disclosure by learning.

## Results

[Eight independent inputs](../benchmarks/alpha-five-focus.json) and [key](../benchmarks/alpha-five-focus-rubric.json) were frozen with the [runner](../scripts/alpha-five-focus.ts) at 2cfef36. The case author knew the design. This was a matched 24-call test of the actual workspace question handler. Other than its corpus each arm saw the same goal, criterion and question. There was one approved offline worker in the study, unlike the cold start per question in normal use. No real owner. The [anonymous case metrics](../benchmarks/alpha-five-focus-results.json) exclude text.

| Evidence | Primary matches | Masked review | Input / output | Warm seconds | Notes supplied |
|---|---:|---:|---:|---:|---:|
| None | 2/8 | 2/8 | 2,823 / 504 | 18.735 | 0 |
| Project | 6/8 | 4/8 | 2,974 / 457 | 17.326 | 12 |
| Broader | 4/8 | 5/8 | 3,135 / 456 | 17.241 | 24 |
| Prior wins, replay | 5/8 | 4/8 | 3,005 / 451 | 17.435 | 14 |

Load took 13.99 s. No failed calls or holds, no provider fees. The browser regression suite began during this test, so do not treat small time differences as meaningful. The adaptive replay used both earlier labels, picked broader on questions 3 and 4 and otherwise picked project. No independent validation of a trained router, no deployment case. Replaying a selected answer ignores the duplicate training calls.

The primary project arm gained five cases and lost one against empty, gained four and lost two against broader. An independent development agent then saw the complete facts and randomly permuted outputs per question, without the rubric, arm labels or primary scores. This was a post-hoc check, not an independent human study. In bank order its locked binary grades were 00010010 empty, 10110001 project and 11110010 broader. This reversed the order of the two evidence policies. The regex credited a reversed outward trail because the return leg matched. It credited a question naming both weekdays without actually choosing the free day. It disallowed mentioning an old radio host even though the answer explained that the new guest's name was missing.

Project information correctly supplied the theatre labels, ceramics directions and seed key. Broader memory recovered the archive naming convention, but imported the wrong seed symbol and scheduled the inspection during care duties. The empty arm invented tomato varieties. The agent's explicit absence of prior experience often justified abstention, even though the missing artifact still counts as a miss. Keep the two interpretations separate. More evidence can introduce plausible wrong answers. The next comparison needs blinded, constraint-level judgment specified before generation, with a larger task sample and matched user effort.

## Reproduce

Use the same [local model prerequisites](alpha-5-matrix.md). The first command generates fictional responses. Only the second command loads the scoring key. Keep raw drafts private and temporary. The masked second judgment is a recorded observation, not reproduced by this deterministic scorer.

```sh
umask 077
D=$(mktemp -d)
node scripts/alpha-five-focus.ts --live > "$D/focus.json"
node scripts/alpha-five-focus.ts --score "$D/focus.json"
```
