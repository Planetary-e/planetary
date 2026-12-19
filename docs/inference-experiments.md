# Inference ledger • EXP-001 through EXP-089

[Back to the baseline audit](inference-audit.md). Each numbered link is the evidence record for its row, including study-specific controls, reproduction scripts, timing boundaries, exclusions and detailed arm costs. These studies span multiple revisions. Inspect their pinned versions before rerunning. The ledger summarizes the original work, without running any models. Model names below describe the subjects in the checked-in records.

## How to read the ledger

Profiles apply to **all roles in a row** unless split explicitly. Multiple roles typically reuse one checkpoint with separate prompts or sessions. Independent agents, a second call and hidden procedure names do not establish independent model errors. Distinct graders are identified when documented. “Author” denotes development-side assessment or simulation, potentially assisted by Codex. It establishes no independent human judgment. Exact checks and fixture labels are deterministic, even when people or development agents authored their content.

Calls refer to one operation or to the named batch. Logical work can exceed physical calls after deduplication. Unless marked otherwise, an inference on one item means one call. Where only aggregate counts survive, per-item allocation is unknown. A pair of counts like `144/12` in the cost column means **input/completion tokens** unless another unit is shown. Counts are decimal, times in seconds unless marked ms. Timings may include setup, waiting, tests or repeated calls when labeled as runs. See the linked report before comparing. Selected arm values are not totals. Dash means unreported or unavailable. For every omitted measurement (including context, latency, energy, grade independence, token split, parameters, peak memory, quota and paid cost), the value is unknown. Do not substitute current defaults for an older run.

| Code | Model, runtime and resources | Thinking, window, charging and access |
|---|---|---|
| D | No model. Includes scripted owners, recorded outputs, deterministic retrieval or scoring, protocol tests and ordinary transport. | 0 new inference calls and tokens, no AI authentication or charges. No inference latency. System elapsed time can still be high. |
| N | Local Nomic text embeddings. [EXP-006](experiments/EXP-006.md) pins `nomic-ai/nomic-embed-text-v1` FP32, Node, Transformers and ONNX via [offline adapter](../src/offline-embedding.mjs). Verify individual historical revisions. Size and effective input limit unmeasured. | One encoding per distinct input when computed, potentially batched or reused. No generative calls, thinking or answer tokens. Local files, no provider charge. |
| A | Apple Foundation Models default SystemLanguageModel via installed macOS 27 Swift helper. Weights, size, quantization and usable context not pinned. | On-device, greedy, no explicit thinking budget. Fresh tool-free assessments. In EXP-023–029 generally 192 generated tokens, 3,600 data bytes, 25 s per call. OS access, no per-token bill. Prompt bytes are not tokens. |
| Q | Qwen3.5-4B Q4_K_M under offline llama.cpp b13331 on Apple silicon. [Decision 033](decisions/033-local-deliberation.md) records the window change. | Q0 quick, Q256 medium, Q768 high. 192 plus the indicated extra tokens. 2,048 context before EXP-034, 16,384 subsequently unless overridden. Local files, no provider charge. |
| G | Gemma 4 E4B IT Q4_K_M, same local runtime, effective size class. [Decision 061](decisions/061-gemma.md). | G0, G256 and G768 inherit Q limits with 16,384 context. Local files, no provider charge. |
| F | Reported `gpt-6.3-astra` via remote authenticated Codex CLI, separate synthetic sessions. L and H indicate low and high effort. No local weights or public parameter count, quantization or pinned context window established by the runs. | Research operator's existing ChatGPT login. Quota and monetary charge unknown. No subscription access in the product. Counts include CLI overhead and can include cached input and reasoning within output. See [authentication boundary](inference-audit.md#external-and-test-interfaces). |

Local experiments used one Mac unless the linked protocol states otherwise. EXP-008, 030, 034 and 041–042 include 18 GiB host evidence. Worker RSS, total allocation and gross machine Wh differ. Even where incremental provider fees are zero, hardware and electricity are unpriced. Reported “manual” controls are simulations or protocols. A recording replay costs zero **new** inference. Additional profiles used only in one study appear in that row.

## Workflow evidence

| EXP | Workflow and profile | Calls, decision and assessment | Recorded cost or constraint |
|---|---|---|---|
| [001](experiments/EXP-001.md) | Protocol for repeat collaboration • D | Design only, no measured inference | — |
| [002](experiments/EXP-002.md) | Venue checklist • D | Six scripted arms, peer and mail operations counted as calls, exact fixture | No model use |
| [003](experiments/EXP-003.md) | Two desktop processes • N | Signal and query embeddings, labeled search and withdrawal | — |
| [004](experiments/EXP-004.md) | Capability filters • N+D | Embeddings plus structured gate, fixture labels | — |
| [005](experiments/EXP-005.md) | Free descriptions • N+D | Retrieval and text rules, independent offer labels | 300 requests |
| [006](experiments/EXP-006.md) | Private clarification • N+D | Approved query, scripted answers, exact acceptable sets | 600 requests |
| [007](experiments/EXP-007.md) | Shortlist selection • N+A | One choice or abstention, 850 calls. Precision and F1 fell | 473 ms median, 589 ms p95, 434 s run |
| [008](experiments/EXP-008.md) | Opening question • N+A and Elephant-1 9B MLX 4-bit | 810 distinct openings per model, Apple six-token limit, local MLX single choice, labels. Elephant context unknown, no provider fee | Median 328 and 918 ms, 1,205 s run |
| [009](experiments/EXP-009.md) | Rank approved text • N+D | Reuse embeddings, heuristic constraints and overlap, held-out labels | 264 s development and 302 s held-out runs |
| [010](experiments/EXP-010.md) | Node authentication • D | Key and handshake assertions | No inference |
| [011](experiments/EXP-011.md) | Cross-OS peers • D | Protocol interoperability assertions | No inference |
| [012](experiments/EXP-012.md) | Cross-OS collaboration • D | Scripted goal and consent transitions | No inference |
| [013](experiments/EXP-013.md) | Network faults and skew • D | Four nodes, permission and timing invariants | No inference |
| [014](experiments/EXP-014.md) | Resonance communication • D | Transport and fallback checks | No inference |
| [015](experiments/EXP-015.md) | Personal notebook • D | Rules, owner corrections and expiry checks | No inference |
| [016](experiments/EXP-016.md) | Later recall • A+D | One judgment per note pair, independent synthetic holdout | Repeat query median 2,196 ms, p95 2,920 ms |
| [017](experiments/EXP-017.md) | Changing availability • D | Transport recovery assertions | No inference |
| [018](experiments/EXP-018.md) | Clarification • A+D | Fresh pair judgment, selector and scripted reply, 320 decisions | Median 1,106 ms, repeat 1,366 ms |
| [019](experiments/EXP-019.md) | Reviewed correction • A | One pair at a time, original vs corrected, 48 decisions per arm | — |
| [020](experiments/EXP-020.md) | Independent sessions • D | Signed delivery and non-delivery assertions | No inference |
| [021](experiments/EXP-021.md) | Browser interruption • D | Scripted acceptance and withdrawal | 50.9 and 47.2 s runs |
| [022](experiments/EXP-022.md) | Disconnected sessions • D | Queue, expiry and cancellation checks | No inference |
| [023](experiments/EXP-023.md) | Experience transfer • A | 2 per case, 48 per arm. Exact labels, author reference | Solo 41,188 bytes, 71.7 s |
| [024](experiments/EXP-024.md) | Response format • A | 2 per case, 60 per arm, exact controls | Solo 29,937 bytes, 61.1 s |
| [025](experiments/EXP-025.md) | Learned checks • A | 2 per case, 60 per evaluation arm plus practice. Exact actions | Always independent 25,703 bytes, 53.3 s |
| [026](experiments/EXP-026.md) | Open drafting • A | 2 per trial, 72 logical per arm. Masked author plus separate A audit | Independent 57,724 bytes, 115.4 s, reviewer agreement 109/161 |
| [027](experiments/EXP-027.md) | Reconciliation • A | 3 per trial, 108 logical per arm. Masked review and A diagnostic | Independent 81,041 bytes, 189.2 s |
| [028](experiments/EXP-028.md) | Permitted question • A | ≤2 per trial, assessment and plan, arithmetic oracle | 189 distinct, 141,618 bytes, 124.3 s |
| [029](experiments/EXP-029.md) | Arithmetic • A+D | ≤2 per trial, 201 direct and 108 assisted distinct, exact oracle | Direct 140,423 bytes, 167.9 s. Assisted 86,418 bytes, 61.8 s, repeat 105.8 s |
| [030](experiments/EXP-030.md) | Checkpoint swap • A vs Q0 | 189 + 201 + 108 calls per model across three conditions. Same numeric checker | Apple 315.2 s, Qwen 503.2 s. First direct Q 44,402/3,358 |
| [031](experiments/EXP-031.md) | Open Qwen • Q0 | 3 per trial, 108 logical per arm. Masked proposal review | 288 physical 80,089/15,128, simple arm 223.3 s |
| [032](experiments/EXP-032.md) | Reciprocal challenge • Q0 | Contribution, challenge, conditional resolution. Masked rubric | Simple 216 calls 57,823/9,361 in 421.7 s, challenge 179 calls 65,181/11,573 in 515.7 s |
| [033](experiments/EXP-033.md) | Constraint gate • Q0 | Extra blind scope check, 240 vs 264 logical including shared contributors. Masked grading | Contributor 84 calls 25,611/6,076, verified requester 180 calls 70,958/4,741 |
| [034](experiments/EXP-034.md) | Deliberation • Q0/256 | Single vs bounded review under 8,192 context, later 16,384 browser probe. Exact paired checks | Gate off, medium draft without loop 9 calls 3,201/948, mean 19.8 s |
| [035](experiments/EXP-035.md) | Owner consultation • Q0 | One pooled or separate contributions, questions and gates. Scripted answers and rubric | Pooled 24 calls 6,502/894, private questions 113 logical 32,581/3,088 |
| [036](experiments/EXP-036.md) | Missing observation • Q0 | 72 logical per condition, synthetic answers and feasibility grades | 21,223/1,851 vs 23,781/1,846 |
| [037](experiments/EXP-037.md) | Pooled vs consulted • FL and Q0 | F one or two per case, Q single and paired, 192 output and 25 s cap. Exact decisions and separate prose control | F pooled 18 calls 187,177/270 in 77.9 s, Q pooled 18 calls 4,967/910 in 41.6 s |
| [038](experiments/EXP-038.md) | Eligibility • Q0+D and FL | One model inspection per applicable step, arithmetic and rule controls | Previous 64 calls 20,351/1,840 in 95.1 s, F 30 calls 311,491/461 in 131.6 s |
| [039](experiments/EXP-039.md) | Owner feedback • Q0 and FL | One pooled, two independent or conditional joint path. Masked author grading, 25 s and 192 output | F 24 calls 252,316/1,519 in 116 s, Q pooled 24 calls 7,456/1,182 in 49.8 s |
| [040](experiments/EXP-040.md) | Lost constraints • Q0, Q768 probes | Reconstruct and perturb failed steps, original rubric. Diagnostic reuse | Replay 55 calls 20,271/1,718, six high probes 4,960 completion |
| [041](experiments/EXP-041.md) | Model screen • Q0/768, G0, Gemma 4 E2B and Qwen3.5-9B quick | Same Q4_K_M llama.cpp, one pooled per case, 24 each, then joint Q. Masked grades, stored F reference. Separate Inkling 2 Mini SQ-10 on Strata Metal, offline ephemeral key, 4,096 context, 256 thinking within 448 | Q0 49 s, 3,453 MiB and 0.12 gross Wh. Single Inkling feasibility item 392/344 in 23.2 s, 10.80 GiB allocation |
| [042](experiments/EXP-042.md) | Matched thinking • Q0/768, G0/768 and Gemma 4 E2B same levels | 24 pooled per completed arm, reused quick cases, masked rubric. Qwen 9B high incomplete, 4,096 attempt separate | G0 vs high 1,869 vs 10,810 completion, 61.6 vs 302.6 s, peak 5,153 vs 5,159 MiB |
| [043](experiments/EXP-043.md) | Stopping • Q0 | Conditional checks, paired usable-action and stop grading | 55 calls 20,271/1,718 vs 74 calls 26,220/2,114 |
| [044](experiments/EXP-044.md) | Intelligence preservation • FL/H and Q0 | F one direct or two simulated owners per six-case batch. Shared local contributor, conditional review, exact assessment | F high direct 12 calls 132,490/3,180 in 109.2 s, assisted owners 24 calls 268,451/13,031 in 364.6 s |
| [045](experiments/EXP-045.md) | Reduced intervention • FL/H and Q0 | F four cases per solver session, direct, contributor and requester sessions, separate FH grading. Q 369 logical | Direct F 4,497 vs 6,719 completion. FH graders 20,298 completion |
| [046](experiments/EXP-046.md) | Priority choice • Q0 and FL/H | One missing-priority check, conditional owner selection, evidence and draft, masked ratings | 24 detector, 24 consultation, 57 unaided, 66 after selection, separate 161 s browser run |
| [047](experiments/EXP-047.md) | Delegation • Q0/768 and FL intake, FH other roles | Talker, Judge, Doer and Reviewer share weights. Tool and route labels, 32 distinct F solver sessions and 6 masked grades | 24 requests quick 1,010 completion in 74.4 s vs high 18,455 in 611.1 s |
| [048](experiments/EXP-048.md) | Capability catalogue • N+Q768 | One consolidation per history (3cab257, src/capabilities.ts), 8 owners, 7 distinct suggestions. Labeled discovery plus browser tasks | — |
| [049](experiments/EXP-049.md) | Concurrent teams • N+D, Q0/768 in browser | Fixed similarity thresholds on 32 requests. Quick print contributions, high joint synthesis and assertions | — |
| [050](experiments/EXP-050.md) | Offer fit • N+Q0/256 | One per approved pair, optional medium recheck, labeled fit | Fresh quick 33,928/3,761, recheck 3,247/4,033 |
| [051](experiments/EXP-051.md) | Pre-contact • N+Q0+D | One opening and one per tested offer, filter deterministic, intended contacts scored | Fresh openings 14,241/480 |
| [052](experiments/EXP-052.md) | Harness baseline • D and Q0 | Recorded controls, separate live 80 opening classifications and 97 comparisons with frozen retrieval | — |
| [053](experiments/EXP-053.md) | Component checks • Q0/768+D | Role fixtures and deterministic contract checks. Different workloads | Quick 128 calls 33,707/2,721, high 12 calls 2,735/9,392 |
| [054](experiments/EXP-054.md) | Semantic choice grading • Q0/768 | One synthesis per case and effort, separate Q0 observer, independent labels | 66 quick 19,016/1,783, 66 high 18,884/54,078, 456 observer 73,558/2,736 |
| [055](experiments/EXP-055.md) | Open grading • Q0/768 | 84 generations per effort. Masked author, Q audit and rubric 312 + 936 calls | Quick 25,000/3,052, high 24,832/68,811, reviews 286,455/13,416 |
| [056](experiments/EXP-056.md) | Executable drafting • Q768 and quick reviewer probes | Draft, conditional critique and revision. Separate personal review tests and author checks | Previous 108 calls 31,307/88,866, candidate 237 calls 88,059/194,363 |
| [057](experiments/EXP-057.md) | Longitudinal network • N+Q768 | 3 per episode, 300 per arm, 1,800 main, 520 diagnostics and 480 follow-up. Q256/768 calibration, arithmetic oracle | Both learning 73,677/237,149, 6,201 s. Completion split unavailable |
| [058](experiments/EXP-058.md) | Message and budget ablations • Q | Two local and one synthesis, 4/16/32K windows, 256/768/1,536/3,072 thinking, 192/512/1,024 margin, history and cache contrasts. Exact oracle, field re-tokenization | Fresh 48 calls per setting. 768 used 10,484/37,993 in 1,018 s, 3,072 used 10,554/143,037 in 3,738 s |
| [059](experiments/EXP-059.md) | Optional external reasoning • N+FH or Q768 | Direct 1, independent 2, cold/learning/disconnected 3 per case, exact checks | F 72 calls 746,784/3,338, Q 24 calls 5,331/18,413 in 524.2 s |
| [060](experiments/EXP-060.md) | Open design • FH and local matching | Up to 3 per design. Masked checks, failed calls retained as losses | 65 metered, unknown failed usage. Learning 23 calls 241,604/15,559 in 530.2 s |
| [061](experiments/EXP-061.md) | Lesson transfer • FH | 3 teaching, 15 per condition, one reasoning call per case, fixed owner rule and hidden key | Learning 158,943/1,782 in 97 s |
| [062](experiments/EXP-062.md) | Lesson conflicts • FH | 24 current, two orders × 9 plus 6 omission probes. Exact hidden key | Current 252,985/1,679 in 144.3 s |
| [063](experiments/EXP-063.md) | Obsolete lessons • D | Lifecycle and withdrawal checks | No new generation |
| [064](experiments/EXP-064.md) | Correction detection • D | Rule-based classification and held-out labels | No new generation |
| [065](experiments/EXP-065.md) | Memory search • N+D | Embeddings, BM25, temporal filters, graph expansion, required source sets and action checks | 1,205 unique inputs, load 856 ms, encode and dispose 25.927 s |
| [066](experiments/EXP-066.md) | Dialogue extraction • N+Q0 | 48 writing and 240 reading calls, exact facts and citations | 543.8 s, original reading 26,173/1,292, extraction alone 20,272/1,474 |
| [067](experiments/EXP-067.md) | Memory revision • N+Q0/256 | 80 writers, 200 readers, 32 medium writer repeats. Deterministic citation checks | Main 663.7 s, reader 35,673/2,139 vs 43,384/2,187. 32 quick 13,467/1,020 vs medium 13,403/10,082 |
| [068](experiments/EXP-068.md) | Alpha 1 journeys • N+Q | Browser actions, local suggestions and synthesis with scripted release. Separate email and team objectives | 47.5, 145.2 and 175.1 s journeys, per-role counts unknown |
| [069](experiments/EXP-069.md) | Population calibration • N+Q0 then D | 48 real opening calls and signed discovery. Population reuses scores with simulated decisions | 8,347/288, separate browser checks |
| [070](experiments/EXP-070.md) | Missing skills • D | Replay frozen signals and task rules, simulated gates | No new inference in simulation |
| [071](experiments/EXP-071.md) | Coordination rounds • D | Seeded policy replay and paired completion | No new inference in simulation |
| [072](experiments/EXP-072.md) | Refusal recovery • D and separate Q browser | Replay plus live local synthesis in backup journey. State assertions | 221 s journey |
| [073](experiments/EXP-073.md) | Availability • D | Scripted availability and invitation controls | No new inference in simulation |
| [074](experiments/EXP-074.md) | Declines • D | Attribution under replayed behavior rules | No new inference in simulation |
| [075](experiments/EXP-075.md) | Live community • N+Q0/256 | 5 quick screens plus ≤3 network and 1 direct medium per case. Exact intersection beat both | 108 calls 18,056/14,872, 484.466 s run |
| [076](experiments/EXP-076.md) | Checkpoint repeat • N+G0/256 | Same 108 calls and oracle, matched Q reference | 26,990 network and 6,359 direct total tokens, 509.650 s run |
| [077](experiments/EXP-077.md) | Community designs • G768 and local matching | ≤3 per workflow and case, masked checks. No usable designs. Separate 1,280 cap probes | 60 metered 19,158/52,697, 8 failed, 4 skipped, 1,654.445 s including failures |
| [078](experiments/EXP-078.md) | Same objective via email • D | Fixed fingerprints, exact selections and stops | 79.23 vs 0.75 s reported comparison |
| [079](experiments/EXP-079.md) | Workshop rehearsal • D and optional local directory embedding | Only assisted directory uses matching inference. Exact scripted choices | Assisted 83.082 vs 1.041 s, plain 84.269 vs 0.975 s |
| [080](experiments/EXP-080.md) | Refusal • D | Scripted fallback and browser checks | 111.783 and 117.498 s development runs |
| [081](experiments/EXP-081.md) | Change of task • D | State transfer and permission assertions | 80.366 s first reported case |
| [082](experiments/EXP-082.md) | General proposals • D | Four contexts, supported intersection checks | 82.760–82.807 s |
| [083](experiments/EXP-083.md) | Negotiation • D | Participant changes and rejection checks | 84.657 s reported run |
| [084](experiments/EXP-084.md) | Private feasibility • D | Deterministic private constraint and release checks | — |
| [085](experiments/EXP-085.md) | Requirement memory • D | Reuse and correction vs email, supported choices | 80.309–80.560 s |
| [086](experiments/EXP-086.md) | Result return • D | Thread, release and refusal checks | No inference |
| [087](experiments/EXP-087.md) | Recurring community • D | Three scripted roles, timetable and outcome assertions | 82.627 and 83.847 s |
| [088](experiments/EXP-088.md) | Harness v1 • D+G0 | Ordering itself zero calls. One quick answer per case and arm, 200 calls, exact labels | 24,896/3,400, first bank adaptive plus memory 17.39 s |
| [089](experiments/EXP-089.md) | Alpha 2 • D and separate G0 | Shared decisions zero calls. Separate optional single private draft, no shared model assessment | Repeat 80.395 and 80.581 s, 195.5 s whole suite with separate draft |
