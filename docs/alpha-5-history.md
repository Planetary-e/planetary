# What Planetary's earlier synthetic interactions tell us about memory

Retrospective of **EXP-001 through EXP-117** at `beb1077`, before the follow-up changes. All cases here are development evidence. No new model calls, participants, messages or access to personal workspaces.

**Keep the owner-controlled store. Improve the fidelity of writes first, then test retrieval and the use of retrieved knowledge independently.** The current evidence supports neither automatic conversion of conversations into trusted facts nor a database migration. A relevant document can still answer the wrong question. An accepted write can still encode a wrong fact. A known collaborator can still be unsuitable for this request.

## What was available

The ledger below covers the numbered reports, including protocols and infrastructure studies. Some retain only aggregate measurements. Others retain fixture generators, grader flags or scripted exchanges. It would be impossible to reconstruct every historical conversation from these records. In particular EXP-066 discarded the unsupported answer after forgetting. Its separate replay cannot establish the exact words of that original answer. There is no estimate here of real-world incident frequency.

The [reanalysis](../scripts/memory-history.ts) joins the checked-in question and write flags to their original source requirements. Run from the repository root with Node 24.

```sh
node scripts/memory-history.ts
```

This reads the [collective](../benchmarks/collective-v1.json), [retrieval](../benchmarks/memory-v1.json), [dialogue](../benchmarks/memory-dialogue-v1.json), [revision](../benchmarks/memory-revision-v1.json) and [focus](../benchmarks/alpha-five-focus-results.json) results, the [original](../scripts/memory/dialogue/cases.ts) and [additional](../scripts/memory/revision/fresh.ts) fixtures, the [collective task order](../scripts/collective/cases.ts) and the locked secondary grades transcribed from [the focus report](alpha-5-focus.md). It checks that all 60 repeated control decisions match before separating the four additional histories. It reproduces counts from retained flags. It cannot independently regrade discarded drafts. The other ledger entries interpret published results. See the [earlier inference inventory](inference-experiments.md) for role and model differences.

## New diagnosis from matched records

### Storage and admission

For each question requiring citations, link each required source ID to that owner's proposed write. A write is exact when operation, value, effective day, predecessor and dependency agree with the reference. This [measure](../scripts/memory/dialogue/grade.ts) excludes label quality. It tests the required IDs directly, without recursively scoring all ancestors. Count a strict pass only for a correct answer or required question with the exact supporting citations.

| Unchanged fast Qwen writer and reader | Questions requiring IDs | Missing at least one ID | Strict passes | Strict passes excluding disputes |
|---|---:|---:|---:|---:|
| EXP-066, all required proposals exact | 24 | 1 | 19 | 19/24 |
| EXP-066, at least one imperfect | 18 | 11 | 0 | 0/12 |
| EXP-067 additional histories, all required proposals exact | 22 | 1 | 15 | 15/21 |
| EXP-067 additional histories, at least one imperfect | 6 | 5 | 0 | 0/3 |

In EXP-066, 43 of 48 proposals passed [admission](../scripts/memory/dialogue/store.ts), including permitted skips. **Eleven of those 43 failed at least one extraction field.** The overlapping mismatches were five values, five predecessors, two operations, one dependency and zero effective dates. Value matching is a normalized string comparison and may penalize correct paraphrases. Every exact proposal passed admission. Admission checks represent a narrow safety and format boundary. An accepted proposal can still drop out when constructing a timeline. All six dispute predecessors were wrong, so the last column removes that especially difficult category. The remaining association still warrants an intervention study. Several questions reuse one source, all ten histories share a schedule, and harder utterances may also have harder questions. This retrospective split uses reference labels unavailable at runtime. It cannot establish causation or provide a deployed classifier.

### Retrieval and use

Assign each observed failure to the first failed condition. Missing IDs include omissions that began during writing or timeline construction. A present ID can carry a corrupted value. Attribution means the answer phrase or question format passed while exact citations or support failed. Eighteen of the 60 original questions and twelve of the additional 40 require no ID and can still fail the answer test.

| Material provided to the reader | Missing ID | Answer or question failed with IDs available | Attribution only | Strict passes |
|---|---:|---:|---:|---:|
| EXP-066 authorized conversation | 0 | 17 | 13 | 30/60 |
| Extracted records | 12 | 9 | 3 | 36/60 |
| Reviewed records, same search | 0 | 9 | 4 | 47/60 |
| Exact evidence supplied | 0 | 6 | 4 | 50/60 |
| EXP-067 additional histories, control | 6 | 6 | 2 | 26/40 |
| Revised mapping and handoff | 12 | 4 | 2 | 22/40 |
| Same mapping plus checks | 12 | 7 | 0 | 21/40 |

- Replacing extracted records with reviewed ones gained twelve and lost one. Supplying the exact evidence instead of searching reviewed records gained three and lost none. Review changes content, links and selection together. Its preparation cost was excluded. Extraction plus reading consumed 44,252 tokens versus 27,465 for reading conversations in EXP-066. Ignoring citations, extraction actually fell from 43 to 41 passes.
- With exact evidence the reader still missed every dispute and cited both sources on only two of six linked questions. The [handoff diagnostic](../benchmarks/memory-handoff-v1.json) increased questions from zero to five when the dispute was labelled. None fully passed. The [forgetting replay](../benchmarks/memory-forgetting-v1.json) substituted a different location. Erasure checks and semantic correctness need separate tests.
- On four additional histories the attempted repair gained two strict successes and lost seven. Unsupported or miscited answers fell from eight to one while unnecessary questions rose from six to fifteen. The [effort comparison](../benchmarks/memory-effort-v1.json) reduced exact extractions from 26 to 23 of 32 with 4.9 times the generation time. Neither blanket checking nor increasing effort is a validated fix.
- With supplied facts in EXP-065, prefiltering effective and recorded dates before hybrid ranking gained eleven and lost one versus filtering after the cutoff. BM25 and vectors each scored 49/66 with 41 shared wins, eight unique wins each and nine shared failures. One-hop fusion achieved 55/66 but failed all six absent-attribute questions. This supports testing complementary retrieval **after** eligibility and measuring abstention. It does not show how to generate correct links.

### Deliverables and recipients

A verifier needs its own failure analysis. In [EXP-055](experiments/EXP-055.md) a three-part rubric reduced false awards from 76 to 46, yet only 29 of its 75 approvals were useful under masked review. Both readers used the generator's weights. A distinct prompt offered a second opinion with correlated errors. The experiment also changed the information and inference budget.

The eight [focus questions](alpha-5-focus.md) expose a ranking reversal. Mechanical scoring gave project 6, broad 4 and empty 2. A masked development reviewer removed two project credits, added one broad credit and left empty unchanged. Reversing a trail and failing to choose a free day escaped the first scorer. A truthful explanation of an unavailable name was penalized. Three disagreements changed which policy looked strongest. The second review was retrospective. Both measurements should survive.

A separate paired reconstruction of [EXP-057](experiments/EXP-057.md) compares relationship learning alone against neither form of learning on the same recorded tasks. Both columns give gains / losses. Acquiring two current sources is scored on all 20 tasks per block. Exact shared endpoints are scored on the 16 feasible tasks per block.

| Block | Both sources current | Exact shared range |
|---|---:|---:|
| Initial | 3 / 0 | 1 / 0 |
| Practice | 10 / 0 | 8 / 0 |
| Late | 10 / 0 | 7 / 0 |
| New units | 8 / 0 | 1 / 0 |
| Reassigned duties | 0 / 6 | 0 / 4 |

In the new units block relationship learning located both sources on **20/20** tasks but achieved only **3/16** exact feasible solutions. After reassignment it located both on 8/20 versus 14/20 without learning. The small closed directory supplied the intended pair of candidate offers every time. The intervention reranked them. Roles were scripted, and access was unusually predictable until reassignment. The evidence supports testing whether a current-task check prevents stale relationship history from causing a wrong request.

In the [year](alpha-5-year.md) persistent records and fresh replay tied at 25/25 required items with 16 extra selections. Persistence reduced software record operations from 216 to 16. The owner supplied categories, dates and replacements. Learning from three previous collaborations improved first choice from 2/8 to 5/8 including one correct suppression. Three of seven simulated requests went to the wrong role. A host cannot be presumed able to replicate a system, a facilitator to inspect an entrance, or a demand counter to verify warranty terms. A December request still received a solo classification despite finding the partner and evidence. These are distinct failure mechanisms.

## Implications for the integrated product

At the audited revision, the [workspace](../src/objective/workspace.ts) has typed owner records plus a separate additive note path. The latter can retain obsolete terms as confirmed. [Recall](../src/objective/owner.ts) compares text under exact topic/category, prioritizes project items, matches words, adds special fixture links and keeps twelve items plus certain disputes. The planning projection selects at most eight confirmed texts. The [experimental two-clock system](../scripts/memory/retrieval.ts) and the conversation writer were separate research code.

1. **Write.** Keep original source, scope, status and expiration inspectable. Test correction, independent addition, uncertainty, dispute and dismissal separately. Confirm ambiguous replacement and prevent a temporary preference from silently becoming permanent. Track eligibility of dependent summaries after correction, withdrawal, expiry and erasure.
2. **Select.** Measure sequential survival from confirmed source through eligibility, ranking, final projection and attributed use. Test equivalent evidence with simple project retrieval first. Include aliases, cross-project distractors, corrections effective earlier than recorded, conflicts, absent attributes and surviving neighbors after deletion.
3. **Apply and verify.** Freeze independent outcome requirements before generating the artifact. Verify actor, attribute, direction, constraints, timing and executable next action in the final text. Separate unsupported commitments, missing answers and unnecessary holds. Keep judgments blind to method. Source presence and completed checkboxes alone cannot establish completion.
4. **Before contact.** Decide whether help is needed separately from matching an available, consenting person for this exact task. Rank prior success only among qualified candidates. Allow no match. Measure unnecessary requests, missed qualified people and recipient burden together. Repeat the check at approval.
5. **Validate transfer.** Freeze new structures and wording outside these banks. Hold the model, token budget and permissions fixed. Vary writer, selector, reader and checker separately. Include document replay, fixed rules and no-contact controls. Report paired gains and losses by history. New evidence is required before changing default behavior.

## Experiment-by-experiment evidence ledger

The letters describe the most relevant observation, including negative evidence. **W** covers writing, updating, permission and retention. **S** covers selecting personal knowledge. **A** covers applying information or a method. **V** covers evaluation and verification. **C** covers collaborator selection, coordination and burden. **Ø** marks a protocol or operational test with no direct evidence of memory quality. An A, V or C row alone provides no isolated write or retrieval comparison. Results use each report's own units. They must not be added across studies. EXP-039 to EXP-042 and EXP-060 and EXP-077 include reused tasks. EXP-069 to EXP-074 share simulation machinery and sometimes populations. EXP-066 and EXP-067 overlap by design. Model changes, prompts, versions, scoring rubrics, simulated replies and authorization assumptions differ across eras. Preserve incompatible historical baselines and compare within matched arms only. In EXP-090 the history signal also predicted the simulated answer by construction, so it cannot validate independent relationship prediction.

| EXP | Lens | Evidence and boundary |
|---|---|---|
| [001](experiments/EXP-001.md) | Ø | Proposed repeat-collaboration protocol only. |
| [002](experiments/EXP-002.md) | AC | A corrected venue check helped a scripted visit. Manual coordination matched it with fewer modeled steps. |
| [003](experiments/EXP-003.md) | C | Six of eight semantic hits were irrelevant. Withdrawal removed a listing. |
| [004](experiments/EXP-004.md) | C | Confirmed capabilities removed 92 wrong hits while retaining 11 correct on 16 requests. Structured skill information was supplied. |
| [005](experiments/EXP-005.md) | C | Text-only filtering left 47 wrong suggestions and missed 80 pairs across 300 requests. |
| [006](experiments/EXP-006.md) | C | Clarification recovered 154 suggestions over skipping but lost 48 valid no-match abstentions. |
| [007](experiments/EXP-007.md) | C | Agreement reached 96.99% precision at 25.31% recall. High precision alone excluded useful people. |
| [008](experiments/EXP-008.md) | C | Asking every time improved valid retrieval from 486 to 653 of 662 at the cost of 960 questions. |
| [009](experiments/EXP-009.md) | C | Local ranking after follow-up changed 403 correct and 116 wrong to 480 and 82. First retrieval was unchanged. |
| [010](experiments/EXP-010.md) | Ø | Authentication and device protection on one Mac. |
| [011](experiments/EXP-011.md) | Ø | Cross-OS proof and discovery with an emulated device. |
| [012](experiments/EXP-012.md) | Ø | Interrupted visit, cancellation and recovery checked delivery. |
| [013](experiments/EXP-013.md) | Ø | Network faults and clock skew tested permission timing. |
| [014](experiments/EXP-014.md) | Ø | Resonance task exchange tested cancellation and retention boundaries. |
| [015](experiments/EXP-015.md) | WS | Confirmed needs changed follow-up. Unresolved preferences prompted a question. Pausing, forgetting and expiry changed visibility. |
| [016](experiments/EXP-016.md) | S | Confirmed history recovered 62/96 exact sets versus 49 latest and 36 rules. Individual note recall was 52/81. |
| [017](experiments/EXP-017.md) | Ø | Availability and direct channel fallback. A total partition still prevented delivery. |
| [018](experiments/EXP-018.md) | S | Focused clarification moved exact classifications from 218 to 220 of 320 with 32 questions. It skipped 129 marked ambiguities. |
| [019](experiments/EXP-019.md) | WS | Reviewed corrections raised relevance decisions from 20 to 40 of 48, conditional on accurate owner edits. |
| [020](experiments/EXP-020.md) | Ø | Independent sessions and interrupted mailboxes tested authorization and recovery. |
| [021](experiments/EXP-021.md) | WC | Browser participants reviewed checklist changes and release. No independent correctness score for writing. |
| [022](experiments/EXP-022.md) | Ø | Deferred delivery, offline withdrawal and expiry under ordinary quotas. |
| [023](experiments/EXP-023.md) | AC | Combined history gained three and lost one against cold, with more false commitments. |
| [024](experiments/EXP-024.md) | AC | Relationship convention gained five and lost one versus cold. Combining it with personal methods lost three versus convention alone and gained one. |
| [025](experiments/EXP-025.md) | AC | A selected procedure gained fifteen and lost one over cold, tying always-independent review. |
| [026](experiments/EXP-026.md) | AC | Evolving pairs produced 28/36 usable plans versus 31 independent. |
| [027](experiments/EXP-027.md) | AC | Simple synthesis produced 25/36 usable plans versus 21 evolving. Reviewers disagreed on fixed alternatives. |
| [028](experiments/EXP-028.md) | AC | Always asking achieved zero feasible solutions on 48 incomplete cases. Access to an answer did not guarantee use. |
| [029](experiments/EXP-029.md) | AV | Arithmetic with fixed questions achieved 13/48 feasible outcomes. Guided questions achieved four. |
| [030](experiments/EXP-030.md) | A | On the EXP-028 guided comparison Qwen solved 44/48 versus Apple's zero. Model choice changed use of the same inputs. |
| [031](experiments/EXP-031.md) | AC | On new Qwen briefs simple synthesis scored 21/36 usable versus 15 evolving. |
| [032](experiments/EXP-032.md) | AV | Reciprocal checks gained three usable actions and lost 33 versus simple synthesis on feasible tasks. |
| [033](experiments/EXP-033.md) | AV | Independent checks prevented four invalid proposals while losing seven usable plans. |
| [034](experiments/EXP-034.md) | AV | Medium effort at the gate and draft lost all three repair/veto pairs. Changing only draft effort retained all three. |
| [035](experiments/EXP-035.md) | AC | Private consultation added two usable plans. Feedback also interrupted owners on complete cases. |
| [036](experiments/EXP-036.md) | AVC | Notes with labelled verification reduced questions from 25 to 18 and raised usable plans from 4 to 7 of 11. Changes were bundled. |
| [037](experiments/EXP-037.md) | A | With pooled facts Astra scored 18/18 versus Qwen 12/18. Different engines and resources. |
| [038](experiments/EXP-038.md) | AC | Labelled quantities improved decisions from 13 to 23 of 30. Approved measurements added one. |
| [039](experiments/EXP-039.md) | AC | Personal methods gave 4/18 usable versus 3 cold. Updating the relationship added no further usable plans. |
| [040](experiments/EXP-040.md) | AV | Qwen sometimes retrieved a restriction correctly and then violated it. Separate tactic failure from objective failure. |
| [041](experiments/EXP-041.md) | A | High effort kept two quick Qwen successes and added seven on reused briefs. |
| [042](experiments/EXP-042.md) | A | Matched higher effort gained six and lost one with Gemma E4B at 4.91 times the time. Reuses EXP-039. |
| [043](experiments/EXP-043.md) | AV | Explicit uncertainty probes found all 24 gaps but flagged 23 of 24 answered cases too. |
| [044](experiments/EXP-044.md) | AC | Direct and simulated owner routes reached the ceiling for exact selections at low effort. No learning contrast. |
| [045](experiments/EXP-045.md) | AC | Similar aggregate scores concealed opposite gains and losses with reduced review. |
| [046](experiments/EXP-046.md) | AC | The final targeted consultation asked 16 times in 24 opportunities, five unnecessarily. |
| [047](experiments/EXP-047.md) | AS | Memory lookup was misrouted as general work. Judge and Doer errors were separable. |
| [048](experiments/EXP-048.md) | WC | Daily descriptions improved first place from 7 to 16 of 16. Paraphrases scored 5/8 daily and 4/8 overnight. |
| [049](experiments/EXP-049.md) | C | Filtering reduced unsupported requests returning someone from 14 to 4 of 16 but lost five indirect matches. |
| [050](experiments/EXP-050.md) | C | Reviewed offers recovered five weak paraphrases and lost two valid strong offers on new requests. |
| [051](experiments/EXP-051.md) | C | Clarification plus filtering reduced unnecessary contacts from 48 to 25 on 80 openings. Clarification alone reached 35/40 intended versus 32/40 combined. |
| [052](experiments/EXP-052.md) | V | Platform reference and replay validation. No evidence that unchanged execution improves judgment. |
| [053](experiments/EXP-053.md) | SV | Tiny component probes recovered 4/4 notes. Method plus relationship scored 4/6, tying method alone. |
| [054](experiments/EXP-054.md) | V | Independent reading classified 82/96 awards versus 14 with the leading label. Indirect attribution still failed. |
| [055](experiments/EXP-055.md) | V | Grader agreement rose to 66%. Rejecting everything would reach 112/144 while missing all good drafts. |
| [056](experiments/EXP-056.md) | AV | Usable drafts rose from 10.4% to 35.4%. Review added eight successes and lost two beyond the new first draft. |
| [057](experiments/EXP-057.md) | SAC | Relationship history found both sources in 82/100 versus 57 without learning. Adding personal learning kept 82 and reduced exact feasible results from 46 to 44 of 80. |
| [058](experiments/EXP-058.md) | A | Larger windows alone tied on the screen. On hard tasks 3,072 thinking tokens scored 8/12 feasible versus 2 at 768. |
| [059](experiments/EXP-059.md) | AC | Learned routing and methods gained three over cold, including a case of acquiring both sources. |
| [060](experiments/EXP-060.md) | AC | Learning and cold tied on points in all eight designs. Three verified reuse cases also had direct comparisons. |
| [061](experiments/EXP-061.md) | SA | Conditional reuse scored 11/15 versus 4 cold and 12 direct. Formatting changed some grades. |
| [062](experiments/EXP-062.md) | WSA | Correct current owner status scored 24/24. Omitting the correction caused six violations on six revision cases. |
| [063](experiments/EXP-063.md) | WS | Confirmed replacement blocked all six obsolete selections on replay. Independent lessons remained available. |
| [064](experiments/EXP-064.md) | W | Review identified 31/40 exact candidate sets versus 16 ordinary saves. Six missed questions and three unnecessary. |
| [065](experiments/EXP-065.md) | S | Two-clock hybrid plus one link reached 55/66 with supplied facts. Every missing-attribute question failed. |
| [066](experiments/EXP-066.md) | WSAV | Conversation writing and reading separated as above. Strict and phrase-only comparisons differed in direction. |
| [067](experiments/EXP-067.md) | WSAV | An attempted correction and citation repair lost more than it gained on old and additional histories. |
| [068](experiments/EXP-068.md) | SC | Goal selection rose from three to six correct on six constructed snapshots. Participant controls were exercised separately. |
| [069](experiments/EXP-069.md) | C | Simulated neighborhoods demonstrated contact concentration and trade-offs with rotation. No human attention measurement. |
| [070](experiments/EXP-070.md) | C | Waiting for skill coverage increased simulated completion from 30.92% to 31.33%. Wrong-skill rate per attempt rose. |
| [071](experiments/EXP-071.md) | C | Three successive policies missed criteria. Rotation reduced concentration without consistent gains. |
| [072](experiments/EXP-072.md) | C | One approved replacement improved three-role completion in 24 simulated districts with more attempts. |
| [073](experiments/EXP-073.md) | C | Private availability and retry advice improved simulated completion from 31.97% to 33.33% on the reported cohort. |
| [074](experiments/EXP-074.md) | C | Stale offers and voluntary passes required different responses. Simulated timing and wording checks improved completion. |
| [075](experiments/EXP-075.md) | AVC | Qwen network scored 6/12, direct 5 and intersecting live replies 8. Synthesis lost useful information. |
| [076](experiments/EXP-076.md) | AVC | Gemma on the same live tasks scored 11/12, matching intersection. Both specialist and coordinator changed. |
| [077](experiments/EXP-077.md) | AC | Reusing prior methods with Gemma lost two of eight against cold on points and gained none. |
| [078](experiments/EXP-078.md) | C | A plain email participant changed the shared workshop choice. Email-only controls were scripted. |
| [079](experiments/EXP-079.md) | Ø | Directory choice and paired workshop rehearsal established readiness for a future supervised comparison. |
| [080](experiments/EXP-080.md) | C | Refusal and expiry redirected an authorized invitation in a single four-node rehearsal. |
| [081](experiments/EXP-081.md) | WAC | With and without lessons and ordinary email all delivered both decisions. Optional learning added actions. |
| [082](experiments/EXP-082.md) | AC | A common proposal procedure and scripted email agreed across four domains. |
| [083](experiments/EXP-083.md) | C | Two counterproposals delivered. Refusal stopped a contact and withdrawal halted another case. |
| [084](experiments/EXP-084.md) | AV | Private constraints distinguished incompatible, uncertain and acceptable options. Scripted email matched outcomes. |
| [085](experiments/EXP-085.md) | WAC | Corrected and resumed requirements transferred to the exhibit. Extra submissions were required. |
| [086](experiments/EXP-086.md) | WC | Requested results returned to the existing thread subject to silence, withdrawal and changed proposals. |
| [087](experiments/EXP-087.md) | Ø | Simulated workshop role and timetable rehearsal. No independent human observations. |
| [088](experiments/EXP-088.md) | SA | Enrichment or ordering alone scored 9/24. Together they scored 19, below fixed overlap with enrichment at 20. On mixed notebooks adaptive scored 13/16 versus best fixed 11. |
| [089](experiments/EXP-089.md) | WC | Renewed permissions and email carried two decisions. Quotas delayed follow-up. |
| [090](experiments/EXP-090.md) | WAC | Reusing a reserve tied repeated input at 12/12. Contact history changed responses. Direct Gemma scored 6/12. |
| [091](experiments/EXP-091.md) | Ø | Polling and quota scheduling reduced mean machine latency from 80.349 to 72.435 seconds. |
| [092](experiments/EXP-092.md) | A | Induced depth-four procedure scored 10/12 transfer versus 11 for a simple prerequisite-first rule. |
| [093](experiments/EXP-093.md) | C | Changing an email reply changed a connected decision on one saved project. |
| [094](experiments/EXP-094.md) | WC | Explicit save allowed result recovery without sending another message. Export excluded this restricted record. |
| [095](experiments/EXP-095.md) | VC | A correct final letter hid bad intermediate reasoning. The simulated host got zero of eleven private sets exactly right. |
| [096](experiments/EXP-096.md) | AV | Checked prices improved organizer sets from 11/24 to 24/24. Staffing remained weak. |
| [097](experiments/EXP-097.md) | AV | Sorted checklist matched private clarification with correct evidence statuses supplied. |
| [098](experiments/EXP-098.md) | WA | After changed wording, an automatic trial gave one wrong answer and two blanks. A later replacement improved replay. |
| [099](experiments/EXP-099.md) | A | Latest choice by deadline category beat the harness on all four capabilities. |
| [100](experiments/EXP-100.md) | WA | Switching after a reported miss solved 244/512 versus 192 fixed. There were 46 paired losses. |
| [101](experiments/EXP-101.md) | WA | Implicit evidence avoided separate ratings. A fixed endpoint strategy won on the new set. |
| [102](experiments/EXP-102.md) | WA | On artificial stable lists, reversing patterns created 102 losses. No procedure qualified in 96 ordinary profiles. |
| [103](experiments/EXP-103.md) | WA | Twenty of 192 stable profiles qualified with ordinary feedback. Fifty-eight needed more answers over the sequence. |
| [104](experiments/EXP-104.md) | WA | Stored requirements reduced repeated clauses from 512 to 56 but people still had 512 facts to assess in simulation. |
| [105](experiments/EXP-105.md) | AV | Both generated methods selected for protected evaluation failed. Manual review retained. |
| [106](experiments/EXP-106.md) | AV | Procedure transfer depended on the executor. Gemma proposals suppressed clarifications when Astra followed them. |
| [107](experiments/EXP-107.md) | AV | Frontier design across routing and planning produced a missed permission and a tie. |
| [108](experiments/EXP-108.md) | AV | A calculator lifted Gemma from 1 to 16 of 16. Built-in computation was fastest. One screening case overlapped. |
| [109](experiments/EXP-109.md) | SA | Identifying the task group was difficult. Given correct groups simple arithmetic search solved 1,024/1,024 inputs. |
| [110](experiments/EXP-110.md) | AV | Evolved tool choice scored 45/72 versus 46 direct. Agreement still made four wrong suggestions. |
| [111](experiments/EXP-111.md) | AV | A revision gained two net on 48 decisions but continued incorrectly after correction. |
| [112](experiments/EXP-112.md) | AV | Private trial reproduced 48/48 recorded opening decisions. Reproduction tests consistency. |
| [113](experiments/EXP-113.md) | WA | Approved behavior survived restart and rollback. Wording probe gained two suggestions and lost one. |
| [114](experiments/EXP-114.md) | WAC | Learned procedure saved three edits across projects without increasing final evidence coverage. |
| [115](experiments/EXP-115.md) | AVC | Checks stopped three bad rankings and added zero correct answers. Reminder learning tied a saved preference. |
| [116](experiments/EXP-116.md) | SAVC | Revised Gemma classified dependency on 39/42. Conditional ordering tied manual rules on clear cases. Example drafts scored 8/12 versus 3 planner. |
| [117](experiments/EXP-117.md) | WSAVC | Week continuity passed. Document replay tied persistent recall, three contacts were misplaced and masked review reversed the preferred context policy. |
