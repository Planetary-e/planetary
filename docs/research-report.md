# Planetary research report

18 December 2026 · [All 58 experiment summaries](research-evidence.md) · [Recommendations](#recommendations-in-order)


Completed 18 December 2026 · 2,800 network and diagnostic calls plus 1,368 resource-study calls, excluding calibration. [Final harder confirmation](#final-harder-confirmation).

## Can the same agents become more capable together?

**The evidence supports learning who has current information. It does not yet support a general increase in collective reasoning.** When responsibilities were stable, two teams of six assistants improved with experience. They selected less reliably after responsibilities changed. Their individual memories saved consultations but the stored procedure slightly reduced accuracy. On a new set of 40 bounded problems, one direct call with both approved sources solved all 40. The strongest comparison depends as much on what information the model sees and how it is asked as on how many agents participate.

These are results from a local machine with synthetic owners. The studies do not establish an effect on real communities. Historical comparisons below use each study's own task bank, scoring rule and model. Percentages from different banks cannot be pooled. The ten competing explanations are assessed in [EXP-057](experiments/EXP-057.md). The resource study is [EXP-058](experiments/EXP-058.md).

## Executive findings

1. **The main advantage came from routing.** With both kinds of learning, 82 of 100 tasks reached two current sources versus 57 with learning disabled. On the 80 feasible tasks, exact solutions rose from 33 to 44. Relationships alone achieved 46. They also cost 780 scripted decisions versus 551 without learning. Manual coordination reached all sources and solved 46 at a cost of 1,000 decisions.
2. **The main failure changed with the workflow.** In the learning network 14 feasible failures lacked current information and 22 lost it while interpreting an observation. Whenever both specialists got the full answer right, the coordinator preserved it. Solo acquired both correct readings on 70 feasible tasks and lost 34 at synthesis. Repeating the evidence alongside its interpretation can create an additional opportunity to get it wrong.
3. **Memory and skill are different outcomes.** Reuse avoided 160 consultations relative to relationships alone. It did not improve the final answer. The method was supplied by a simulated owner after feedback. Autonomous procedural discovery remains an open question.
4. **Transfer was weak.** When the unit changed from guests to start times, the learning teams found both current sources every time but solved only one of 16 feasible tasks. After a role swap, source coverage fell to eight of 20. Prior success is a poor substitute for a current availability check.
5. **An increase in reasoning effort deserves testing before changing weights.** In the resource screen, 3,072 thinking tokens solved nine of ten feasible cases versus six with 768 and three with 256. At 3,072, the average call took 72.9 seconds versus 21.1. Increasing only the answer allowance or the context window produced no change. The first confirmation saturated at all three budgets. A harder follow-up recovered six of 12 feasible cases at the deepest setting relative to baseline.

## Matched network comparison

The same verified Qwen3.5-4B-Q4_K_M weights ran three high-effort calls per task in every condition. One coordinator and five specialists maintained separate encrypted stores. Two 50-task trajectories used complementary records, ten pairs of capabilities, recurring assignments and then a reversal. The network retrieved approved offers with offline Resonance, exchanged permissions and released only the selected summaries. The manual desk checked four contacts first. The pooled solo arm saw both current records throughout. Both reference arms also had the original excerpts at synthesis. Equal call limits do not imply identical information.

| Workflow | Exact /80 | Gain and loss vs neither | Both sources /100 | Unsupported | Owner decisions | Generated tokens |
|---|---:|---:|---:|---:|---:|---:|
| Both learning modes | 44 | +18 −7 | 82 | 0 | 632 | 237,149 |
| Only relationships | 46 | +17 −4 | 82 | 1 | 780 | 237,252 |
| Only personal learning | 30 | +3 −6 | 57 | 0 | 426 | 236,993 |
| Neither | 33 | reference | 57 | 2 | 551 | 236,435 |
| Manual desk | 46 | +27 −14 | 100 | 1 | 1,000 | 237,814 |
| Single assistant | 40 | +24 −17 | 100 | 1 | 600 | 232,249 |

Against the single assistant, both learning modes gained 17 tasks and lost 13. Against the manual desk they gained 15 and lost 17. The four-answer lead over solo disappears when disjoint tasks count toward operational success, with both scoring 60/100. There were two longitudinal replications. Treating every row as an independent team would overstate confidence.

| Exact /16 | Initial | Practice | Late | Transfer | Reassignment |
|---|---:|---:|---:|---:|---:|
| Both | 10 | 13 | 13 | 1 | 7 |
| Relationships | 10 | 13 | 13 | 3 | 7 |
| Personal | 8 | 6 | 7 | 0 | 9 |
| Neither | 9 | 5 | 6 | 2 | 11 |
| Manual | 10 | 10 | 10 | 6 | 10 |
| Single | 7 | 10 | 10 | 3 | 10 |

## Where intelligence was lost

| Candidate explanation | Controlled observation | Interpretation |
|---|---|---|
| Individual capability | Medium solved 6/12 calibration problems and high solved 12/12. The same high profile later solved 40/40 directly on the follow-up. | Qwen can solve this family. It still makes substantial mistakes under decomposition. |
| Discovery | Both relevant offers appeared in the first two strong hits on all five queries. | Ranking current knowledge was the bottleneck in this closed roster. Earlier paraphrase tests show wider retrieval remains fragile. |
| Information exchange | Adding originals to summaries reduced feasible solves from 21 to 12 of 30. Among 20 correct pairs, performance fell from 20 to ten. | Extra evidence can interfere. Direct reading and mixing a source with its summary are different interventions. |
| Task decomposition | Broad requests gained ten local readings out of 80, but the instructions also changed. Under fixed extraction instructions, context raised 71 to 76 on another 80 readings. | The original estimate confounded wording and instruction. Avoid automatic expansion of a question. |
| Collaboration protocol | Reversing replies changed zero successes. Reopening originals selectively gained one success after 19 extra reads. | No strong case for an automatic second pass. |
| Verification | A shadow check passed ten of 30 feasible tasks while holding 40 missing and 40 cancelled examples. | Separate semantic uncertainty from permission enforcement. This shadow check did not cause main-study errors. |
| Knowledge representation | Keyed endpoints gained two of 30. Simple arithmetic tied the summary baseline. | Explicit values may help, provided the underlying observation is right. |
| Relationships | Relative to neither, relationship learning gained 13 feasible answers. Personal learning alone lost three. | Current-source feedback was useful while roles were stable. The study artificially made past availability predictive. |
| Synthesis | The single assistant lost 34 correct pairs at the last step. On new cases direct reading got 32/32 feasible versus 24 using broad summaries and 22 adding excerpts. | Compare against the simplest direct solve whenever pooling is explicitly authorized. |
| Evaluation | Feasible subranges did not change the main result. Counting disjoint abstentions without checking source availability would inflate scores. | Keep infeasible, missing, unsafe and unresolved cases separate. Open-ended grading has a different error profile. |

## What owners can use today

The team interface now offers **Private source history** with two-sided opt-in, an exact topic and an explicit private observation after review. Renew consent before reusing earlier experience. The owner chooses whom to ask and can forget each observation. The private draft compares two or three explicitly stated compatible integer ranges. It disappears when the underlying selection is invalidated. Neither feature grants permission or sends evidence. A local Chromium test exercised discovery, consent, two contributions, synthesis, withdrawal, history and deletion with four independent workspaces. [Decision 049](decisions/049-collective-learning.md) documents the limits.

The study used only synthetic data. No external inference, personal records or public relay entered the new measurements. Runtime keys and transcripts were excluded from the repository. The network trial used in-process message projection and separate vaults on one Mac. The browser test exercised live local transport. The manual condition was scripted. Owner decisions are proxies, with no measured human time or satisfaction.

## Reasoning and message limits

The [resource experiment](experiments/EXP-058.md) completed 1,224 calls in its first two stages. The 12-task screen reproduced the earlier success pattern case for case. The first fresh confirmation reached a ceiling. It could detect damage but could not establish a benefit from more thinking.

| Condition | Screen exact /10 feasible | New exact /20 feasible | New local readings /48 | Mean new call seconds |
|---|---:|---:|---:|---:|
| 768 thinking, selected summaries | 6 | 20 | 48 | 21.0 |
| 1,536 thinking | 7 | 20 | 48 | 38.8 |
| 3,072 thinking | 9 | 20 | 48 | 63.7 |
| Summaries plus original excerpts | 3 | 18 | 48 | 21.2 |
| Same excerpts at 1,536 | 8 | 20 | 48 | 39.8 |
| Scoped question plus whole objective | 4 | 7 | 30 | 21.1 |
| All 13 authorized prior notes | 3 | 18 | 45 | 21.5 |

The largest replicated loss came from appending the complete objective to an already scoped question. The earlier test of replacing a narrow question with a contextual question sometimes helped. Appending two goals and replacing one question change the decision the specialist is being asked to make. This is a plausible explanation to test directly. A longer prompt by itself was easily within every tested window.

The measured prompts occupied 201–434 tokens. No call reported technical truncation, rejection or a length finish. The 4K, 16K and 32K settings gave identical screen results, as did 192, 512 and 1,024 answer allowances. The observed answer contained only 13–27 re-tokenized tokens. The reasoning field came within four tokens of its 768 allowance in 36/36 baseline screening calls and 71/72 fresh baseline calls. This is a signal of pressure on reasoning. It does not show why the model stopped thinking. A 4,096 context with 3,072 thinking and 1,024 answer tokens left no space for the prompt and was excluded before inference.

On 36 identical within-grant repeats, cache reuse averaged 212 prompt tokens and changed zero answers. Repeats averaged 20.48 seconds with cache and 20.58 without. No evidence supports a larger cache for this short workload. No owner shared a prompt cache with another owner.

## Final harder confirmation

**On the final 16 tasks, increasing thinking from 768 to 3,072 tokens recovered six correct solutions with zero paired losses.** Four tasks had no common range and all three settings correctly withheld an answer on those four. The 12 feasible tasks required multiple deductions or careful boundary handling.

| Thinking allowance | Local readings /32 | Exact feasible /12 | Wrong commitments | Inference seconds per three-call task |
|---|---:|---:|---:|---:|
| 768 | 16 | 2 | 0 | 63.6 |
| 1,536 | 24 | 6 | 0 | 122.9 |
| 3,072 | 26 | 8 | 0 | 233.6 |

The deepest configuration still abstained on four solvable tasks. The first doubling recovered four solutions and the second recovered two. At 3,072 the inference cost was 3.67 times baseline. Separate startup costs appear in [EXP-058](experiments/EXP-058.md). This last set was added after the earlier ceiling. It supports a difficulty-dependent reasoning bottleneck on these tasks. It cannot establish that additional compute beats another model, that all roles require it, or that more compute explains learning over time.

## Recommendations in order

1. **Keep the network for information people cannot pool.** Give the coordinator an explicit task of finding the two current sources. Ask for the minimum observation each owner can authorize. Use the same model directly on all approved originals as a research control whenever owners separately allow pooling. Never assume that permission in the product.
2. **Measure loss at each handoff.** Distinguish a missing expert, a wrong local reading, a lost correct pair, an unjustified hold and a wrong commitment. Report these together with owner actions and inference seconds per successful task. A correct final score alone does not identify what to repair.
3. **Keep the local question single-purpose.** Offer a person an editable question with the unit, purpose and their part of the decision. Avoid appending the coordinator’s complete request by default. When original evidence is needed, request the specific missing observation and independent permission. Keep the original visible for owner review.
4. **Separate source reliability, present availability and answer quality.** Record them only with consent. Reconfirm after changes. Keep the current private observation advisory until actual owner choices improve. Do not rank people globally or retain a hidden trust score.
5. **Keep 768 as the default research point.** Spend extra thinking selectively on difficult interpretations. Hold model, quantization and context constant until that policy beats both a fixed budget and a direct solve on fresh tasks. There is no evidence here for increasing context, output allowance, persistent cache or fine-tuning by default.
6. **Measure people before claiming lower human effort.** The next decision requires independently recruited, consenting owners solving unrelated open tasks over time, including owner-only manual coordination. Record time, voluntary corrections, reversals, withdrawals and outcome quality. Do not replace these measurements with simulated owner clicks.

## Decision for the founding hypothesis

**Keep the hypothesis open.** There is credible local evidence for improved routing within a stable roster and reduced repeat questions. There is evidence against the stronger claim that accumulating lessons automatically improves reasoning. The network has not consistently beaten the best individual procedure, the best fixed strategy and manual coordination on unseen challenges after changes in responsibility. Treat a future win as convincing only if it persists across independent teams and new domains, preserves consent and improves quality at a reported cost. Grade open answers blind to treatment and publish disagreements and lost cases.

[Evidence record for EXP-001 through EXP-058](research-evidence.md) · [Network results](experiments/EXP-057.md) · [Resource results](experiments/EXP-058.md) · [Replay](../benchmarks/README.md#collective-learning-v1)
