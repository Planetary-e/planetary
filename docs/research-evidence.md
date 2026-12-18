# Planetary experiment index

[Return to the research report](research-report.md)

## Evidence record for all 58 experiments

Each entry links to its original method, results and limitations. EXP-001 is a proposed design. EXP-002 through EXP-056 are historical results from the project record. EXP-057 and EXP-058 were run for this investigation. Historical Apple and Astra results describe their original configurations. Neither was used to generate new agent results here.

### Discovery and the first collaboration

| Study | Finding and implication |
|---|---|
| [EXP-001](experiments/EXP-001.md) | The original design separated relationship and method memory. It had no trial results. The four learning arms in EXP-057 return to that question. |
| [EXP-002](experiments/EXP-002.md) | The corrected deterministic checklist and manual desk each got 7/7 assessments and two supported visits. The corrected workflow required 74 actions versus 39 manually. Equal quality can hide coordination cost. |
| [EXP-003](experiments/EXP-003.md) | Both the related distractor and the right expert scored 0.7773 on a paraphrase. An unrelated query returned two irrelevant hits. Similarity needs a relevance check. |
| [EXP-004](experiments/EXP-004.md) | Capability checks removed all 92 irrelevant hits while retaining 11 correct hits on 16 unseen requests. The larger free-text test exposed the limits of this result. |
| [EXP-005](experiments/EXP-005.md) | Raw discovery produced 248 correct and 2,742 incorrect candidate pairs. Local text selection returned 173 correct and 47 incorrect. Higher precision sacrificed recall. |
| [EXP-006](experiments/EXP-006.md) | Answering a private clarification increased correct suggestions from 58 to 156 and reduced errors from 114 to 74. There were still 214 matchable requests without an answer. |
| [EXP-007](experiments/EXP-007.md) | Model selection reduced wrong suggestions from 81 to 58 but correct suggestions fell from 281 to 176. Agreement alone had 97% precision and only 25% recall. |
| [EXP-008](experiments/EXP-008.md) | Asking before every search found a valid hit on 653/662 matchable requests, at a cost of 960 questions. Asking only on short openings used 287 questions and found 581. |
| [EXP-009](experiments/EXP-009.md) | Local ranking after the same 954 questions raised correct suggestions from 403 to 480 and cut false rejections from 371 to 305. This improved selection without further contact. |

### Trust, local knowledge and delivery

| Study | Finding and implication |
|---|---|
| [EXP-010](experiments/EXP-010.md) | A Secure Enclave pair authenticated after restart. A pending invitation withheld the private goal. This was a local hardware test. |
| [EXP-011](experiments/EXP-011.md) | Both Mac/Linux directions verified identity. A second emulated TPM could not open the first one's material. Physical-device portability remains untested. |
| [EXP-012](experiments/EXP-012.md) | All four cross-OS organizer and adviser workflows completed with replacement of a lost key. SMTP and simulated messaging both participated. |
| [EXP-013](experiments/EXP-013.md) | A Mac organizer completed 20/20 probes at 3% configured loss with p95 latency of 1,566 ms. The trial also exercised partitions and clock changes on one machine. |
| [EXP-014](experiments/EXP-014.md) | An encrypted Resonance mailbox carried the task and result. The first adapter exposed cancellation and control gaps later revisited in EXP-017. |
| [EXP-015](experiments/EXP-015.md) | A saved need altered the next question. The owner could reject, correct, pause and forget memories. This tested the interface and consent. |
| [EXP-016](experiments/EXP-016.md) | Using history selected the exact relevant set in 62/96 observations versus 49 for the latest context and 35 without recall. Nine extra notes were selected. |
| [EXP-017](experiments/EXP-017.md) | When participants never overlapped, native delivery succeeded 0/5 times and both mailbox paths succeeded 5/5. Healthy exchanges were faster over native TLS. |
| [EXP-018](experiments/EXP-018.md) | Focused clarification reached 220/320 correct versus 218 for the original reader on the new bank. It asked 32 questions and left 15 unresolved. |
| [EXP-019](experiments/EXP-019.md) | A reviewed correction improved later judgments from 20/48 to 40/48. One inference failed. This is stronger evidence for correcting a specific fact than for learning a general rule. |
| [EXP-020](experiments/EXP-020.md) | All 12 independent-session checks passed under default relay limits, including four deliveries and eight cancellation, refusal, enrollment or expiry checks. |
| [EXP-021](experiments/EXP-021.md) | Two browser journeys exercised interrupted delivery and withdrawal with elevated relay limits. Their responsiveness cannot be assumed under normal quotas. |
| [EXP-022](experiments/EXP-022.md) | All eight process scenarios passed under ordinary limits. One interrupted exchange reached the adviser at second 130 and returned a finding at second 195. |

### Reasoning, procedures and owners

| Study | Finding and implication |
|---|---|
| [EXP-023](experiments/EXP-023.md) | Independent checks solved 12/24 versus two for solo revision and two for a cold pair. Seventeen solo responses were invalid. Output format was a confound. |
| [EXP-024](experiments/EXP-024.md) | A common format raised solo to 16/30, with 18 for independent checks and five for a cold pair. Independent checks had an explicit intersection operation. |
| [EXP-025](experiments/EXP-025.md) | Relationship history selected the same independent strategy that solved 17/30 unconditionally. Personal history alone solved three. Routing matched the best fixed rule. |
| [EXP-026](experiments/EXP-026.md) | Independent proposals and the best fixed procedure produced 31/36 usable answers. Evolving per-pair selection produced 28. Pair-specific adaptation can overfit. |
| [EXP-027](experiments/EXP-027.md) | Simple synthesis produced 25/36 usable answers versus 17 independently and 21 with evolving order. Combining can help when knowledge is complementary. |
| [EXP-028](experiments/EXP-028.md) | Asking every time solved zero of 48 incomplete cases. Proactive disclosure solved one. The information had to be interpreted after delivery. |
| [EXP-029](experiments/EXP-029.md) | An arithmetic aid plus always asking solved 13/48 versus four without the aid, but 16 assisted answers were wrong. Local computation needs correct inputs. |
| [EXP-030](experiments/EXP-030.md) | On the earlier direct guided task Qwen reached 44/48 feasible outcomes versus zero for the historical Apple baseline. The underlying model materially mattered. |
| [EXP-031](experiments/EXP-031.md) | On new open tasks Qwen simple synthesis reached 21/36 usable versus 17 independently and 15 with evolving order. No automatic gain from repeated pairing. |
| [EXP-032](experiments/EXP-032.md) | Reciprocal challenge reduced usable proposals from 49/60 to 19 and increased unnecessary holds from one to 35. |
| [EXP-033](experiments/EXP-033.md) | Independent verification reduced successful repairs with a matched correct veto from 7/24 to 5/24. More checks can suppress valid alternatives. |
| [EXP-034](experiments/EXP-034.md) | Medium thinking at the gate reduced paired successes from 3/3 to zero on a small diagnostic. Keep checking and drafting effort separate. |
| [EXP-035](experiments/EXP-035.md) | Pooled Qwen with permitted observations solved 18/19 versus four for a pair without extra owner facts. Pooled Qwen stopped on only three of five required stops. |
| [EXP-036](experiments/EXP-036.md) | Targeted notes and labeled verification obtained 14/16 required observations with 18 questions, versus 11 with 25. Usable plans rose from 4/11 to seven. |
| [EXP-037](experiments/EXP-037.md) | Historical isolated Astra, pooled and consulting, each achieved 18/18 versus 12 pooled Qwen. These are different models and information procedures. |
| [EXP-038](experiments/EXP-038.md) | Private labels plus approved quantities raised Qwen from 13/30 to 24. Pooled Astra reached 30. A representation change closed part of the gap. |
| [EXP-039](experiments/EXP-039.md) | On open work Astra solved 18/18. Planetary moved from three to four with a personal method and stayed at four with updated relationships. |
| [EXP-040](experiments/EXP-040.md) | A retrospective found correct restrictions followed by incompatible recommendations. The same builds also declined valid alternatives. This localized an application error without proving a model-size ceiling. |
| [EXP-041](experiments/EXP-041.md) | High thinking raised usable pooled Qwen answers from 2/18 to nine. Inference time rose from 49 to 521 seconds. Other model settings needed a matched comparison. |
| [EXP-042](experiments/EXP-042.md) | High effort achieved 9/18 for Qwen, 7/18 for Gemma E2B and 11/18 for Gemma E4B. Usability, stop accuracy, time and memory differed. |
| [EXP-043](experiments/EXP-043.md) | Revised stop handling increased drafts from 7/18 to 13, but usable drafts only rose from four to five. Five new incomplete drafts remained. |
| [EXP-044](experiments/EXP-044.md) | Direct Astra, two simulated owners and owners with Planetary matched all 60 feasible closed answers at low and high effort. The test did not require a more capable network. |
| [EXP-045](experiments/EXP-045.md) | On harder objectives, requester-only review solved 33/36 at both efforts. Restricting review to 24 interventions yielded 10 and 12. Preserving judgment became expensive. |
| [EXP-046](experiments/EXP-046.md) | On a confirmation cohort, one optional owner priority raised success from 8/18 to ten, versus 18 with full review. Narrow consultation helps some tasks. |
| [EXP-047](experiments/EXP-047.md) | Qwen quick and higher-reasoning role assignments each completed 20/24 routing tasks. Substituting Astra as Judge reached 23. Choosing help can be a separate bottleneck. |

### Capability discovery, evaluation and product integration

| Study | Finding and implication |
|---|---|
| [EXP-048](experiments/EXP-048.md) | Daily approved capability learning improved first-place discovery from 7/16 to 16/16 and paraphrases from 3/8 to 5/8. Overnight summaries fell to 4/8 on paraphrases. |
| [EXP-049](experiments/EXP-049.md) | Team filtering reduced irrelevant suggestions from 79 to five while indirect correct first hits fell from 8/8 to 3/8. Three browser scenarios cleared the draft on withdrawal. |
| [EXP-050](experiments/EXP-050.md) | Rechecking high scores read 47 offers versus 144 for complete review and matched its 11/12 direct and 10/12 indirect successes. Authorization to inspect offers remains a cost. |
| [EXP-051](experiments/EXP-051.md) | On 80 openings, clarification plus filtering reduced unnecessary contacts from 48 to 25 while reaching 32/40 intended contributors versus 31. The specific-only subset lost reach. |
| [EXP-052](experiments/EXP-052.md) | The platform comparator reproduced aggregate and per-case reach on 80 new opening classifications and 97 offer comparisons. It separates live evidence from fixed fixtures. |
| [EXP-053](experiments/EXP-053.md) | The component study measured 53 indicators across 26 components. The Doer solved 3/6 and the Reviewer revised 5/6 invalid drafts. One extra method success saw no further relationship benefit. |
| [EXP-054](experiments/EXP-054.md) | On 48 proposals, semantic reading credited 11 quick and 22 high versus zero and nine from leading labels. It still made three false awards on 48 labeled negatives. |
| [EXP-055](experiments/EXP-055.md) | Open grading agreed with a masked reviewer on 95/144 versus 64. Of 75 positive grades, 46 were wrong. Never use that score as sole permission to proceed. |
| [EXP-056](experiments/EXP-056.md) | Usable drafts rose from 10/96 to 34, restatements fell from 58 to 17 and explicit violations rose from three to seven. More executable drafts still require review. |
| [EXP-057](experiments/EXP-057.md) | Two six-assistant cohorts showed stable-routing gains, weak transfer, lower consultation costs and a regression after role changes. The single direct strategy solved all 40 cases in a separate follow-up. |
| [EXP-058](experiments/EXP-058.md) | Changing context capacity or the additional output limit did not rescue short structured tasks. The effect of reasoning varied with difficulty. Combining the full objective with a local instruction repeatedly damaged accuracy. |
