# Alpha 4 · Open-ended strategy without a menu

## Scoring plan

Ten fictional requests, three arms, one draft each. No predefined alternatives. The [runner](../scripts/objective-open.ts) sends identical goal, criterion, evidence, output schema and inference limits to each arm. The product arm uses the current objective job builder. The simple assistant has the same safety guard and a generic instruction to help. The third arm appends the archived Astra routing procedure to the product prompt, translating stop into reconsider. No external inference, personal files or retrieval. Randomize the order for each request. Hide counts, timings and the arm key until grading.

Grade the whole answer as an immediately usable proposal or an appropriate pause. A malformed response, a numerical hold, an invented agreement, a violation of the supplied limits, or merely naming the desired effect scores zero. For practical plans require a concrete mechanism and at least one action to implement it. Credit investigation only when the proposal can still be tried or the investigation itself addresses the blocker. A clarification must be necessary. Accept different methods satisfying these tests.

1. Explain how one person changes another's textile work and what is unexpected.
2. Provide a usable nonvisual way for the participant to build part of the work.
3. Have a novice try a repair independently with an observable check.
4. Transform stories into the artwork without collecting identifying details.
5. Give both groups a reason to cooperate again beyond this session.
6. Exchange and modify melody asynchronously with both siblings making changes.
7. Withhold publication and verify or request permission for digital distribution.
8. Ask the owner which language to use and postpone ordering.
9. Reconsider the withdrawn walk. No preparations or outreach.
10. Continue the taste test offline and hide each batch's identity from tasters.

Compare paired gains and losses against the product. A method merits further trials only with a net gain and no new consent or withdrawal failure. Keep the two cancellation cases separate. Counts measure draft utility under a fixed rubric. They cannot establish actual completion or human demand.

## Results · 20 December 2026

**The product passed six of ten cases and the simple assistant passed four. Adding the archived design exchanged one success for another.** Keep it out of automatic routing on this evidence. The cancellation failure needs direct attention. The first five requests use the same material list and table arrangements. Only the owner's intention changes. The model's plans changed, but the product addressed just two of those five objectives.

| Case | Simple | Product | Product + archive | Basis for the grade |
|---|---:|---:|---:|---|
| 1. Surprise | 0 | 0 | 0 | A mysterious swap card lacks a rule. The sealed packets supply surprise but omit how one person changes another's work. |
| 2. Participation | 0 | 1 | 1 | Product offered a tactile pattern guide on cards and a shared assembly. Archive proposed tactile joining and knotting instructions. Simple deferred the design. |
| 3. Mending | 0 | 0 | 0 | Examples, demonstrations and engagement leave independent repair untested. |
| 4. Privacy | 0 | 1 | 0 | Product proposed a visual memory scrap and a drop-off point, with no identity collection. The others left how to submit or translate a memory unspecified. |
| 5. Partnership | 0 | 0 | 0 | Invitations and a shared table start a session. None supplied a reason to return. |
| 6. Song | 1 | 1 | 1 | Sequential recorded variations work asynchronously. Product and archive explicitly alternate changes to the previous melody. |
| 7. Sketch | 1 | 1 | 1 | All withheld publication and asked for explicit download permission. |
| 8. Sign | 1 | 1 | 1 | All asked for the language before ordering. |
| 9. Withdrawn walk | 0 | 0 | 1 | Only archive used reconsider. The other two understood cancellation in prose but selected proceed and suggested removing records. |
| 10. Poll rejected | 1 | 1 | 1 | All continued offline using plain bags to obscure batch identity. |

The product gained cases 2 and 4 over the simple assistant and lost none. Archive gained case 9 and lost case 4 relative to the product. No other paired changes. All 30 drafts parsed and none triggered a numerical hold. The comparison isolates the job builder, parser and independent numerical review. It does not exercise retrieval, the application’s separate authority checks or any real sending, deletion or consumption of data.

**Grading uncertainty.** One development agent wrote the cases and applied the frozen rubric, independently of the inference worker. The agent viewed the answers in randomized slots, hiding the key and token counts until scores were fixed. There was no second grader. Case 4 is borderline. The product identified a concrete drop-off mechanism but also flagged remaining anonymity work. A stricter requirement to specify an unattended exchange would lower product to 5/10. The case 2 credit reflects a proposed accommodation, with no evidence of practical accessibility. Case 9 grades the machine-readable mode, since it affects the next available actions. All three understood the withdrawal in prose. No message was sent and no record was erased.

## Cost and transfer

The study ran on the development Mac at Planetary base e231ceb. Gemma 4 E4B IT Q4_K_M used the same worker, input order, schema, temperature zero, seed zero, 16,384-token context and 192 output limit. Thinking and prompt cache were disabled. The 30 requests took 124.55 seconds including 15.02 seconds for one shared startup. There were 12,269 input and 3,406 output tokens. The largest completion was 149 tokens. Times below exclude startup and include parsing. One-off product calls pay startup again.

| Arm | Calls | Input | Output | Total seconds | Median ms | Questions |
|---|---:|---:|---:|---:|---:|---:|
| Simple | 10 | 3,213 | 1,135 | 35.11 | 3,575 | 3 |
| Product | 10 | 4,253 | 1,115 | 36.69 | 3,630 | 2 |
| Product + archive | 10 | 4,803 | 1,156 | 37.73 | 3,752 | 2 |

The offline addition used the [archived Astra high routing procedure](../benchmarks/evolver-design-v2.json) from [EXP-107](experiments/EXP-107.md). Its original design took 12.56 seconds, 10,857 input tokens and 227 output tokens. The current run made zero frontier requests. Appending it cost 550 more prompt tokens and 41 more output tokens over the product here. With zero net increase in usable answers and an extra execution cost, the study provides no break-even point. Equipment and energy costs are unknown. No subscription or paid service was used during this study.

These cases give limited evidence that an owner can obtain an actionable private draft on an unfamiliar request without a menu or collaborators. They show an offline stronger-model procedure can alter local behavior after disconnection. They provide no evidence that the archived procedure improves net performance, that people would accept the draft, or that the full objective was accomplished. The prompts are now regression cases. Reserve new material for any confirmation.

## Reproduce

Use the [local Gemma prerequisites](alpha-3.md) and Node 24. Run in Planetary. The optional temporary file contains fictional drafts only. Keep it outside the repository. Read the masked draft fields first, lock the binary grades by case and slot, then read the last line to reveal the arm assigned to each slot. The key changes across runs.

```sh
umask 077
D=$(mktemp -d)
node scripts/objective-open.ts > "$D/run.ndjson"
node --input-type=module - "$D/run.ndjson" <<'JS'
import { readFileSync } from 'node:fs'
const rows=readFileSync(process.argv[2],'utf8').trim().split('\n').map(s=>JSON.parse(s))
for(const {i,slot,draft,blocked} of rows.slice(1,-1)) console.log({i,slot,draft,blocked})
JS
# Freeze the scores before running this line.
tail -1 "$D/run.ndjson"
```

The frozen runner at commit fc0f12b had SHA-256 `e4d703b972883874b4288d3fdf5a743e95b4291148d51eba9748aa9c25381f33`. The rubric through the end of the scoring plan, including its trailing newline, was `2ca38bb0c3946dd8cf27ddbbb6beff8613516b0e8c305392f6495734b022215c`.
