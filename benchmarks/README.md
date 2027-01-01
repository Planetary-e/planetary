# Reproducible evaluation

**Mac voice conversation.** Run `bash macos/test-voice.sh` after [pack preparation](../docs/mac-app.md#build-and-verify-voice) and the [paired replay](../docs/experiments/EXP-182.md). Measure word edits, drafts held, premature endings, delay and playback cancellation. Neither a microphone nor a provider is needed for these checks.

**Cancellable spoken previews.** Run `node --test benchmarks/voice/preview.test.mjs` for revocation, project isolation and late responses. [Replay instructions](voice/README.md#cancellable-local-replies) cover premature starts, discarded buffers, classifier quality and onset delay.

**Local turn timing.** Run `python3 -B benchmarks/voice/test_turns.py` without models. The [separate authorized replay](voice/README.md#local-turn-timing) measures early endings, missed turns, delay, model overhead and profile reset.

**Speech pilot.** [Reproduce local speech and vocabulary checks](voice/README.md). Score word errors, names, number changes, unrelated edits, endpoint delay, missed turns, synthesis speed and round-trip errors. No live owner speech, local reasoning model or subscription use.

**Mac public research and plans.** Leave model test flags unset. With Playwright Chromium available, run `npm run build` then `node --experimental-transform-types --test --test-name-pattern='A search waits|Only reviewed owner|Developer research|one conversation from' tests/eight-{node,mac,execution}.cases.ts`. Check one approval for two exact public repository reads, zero prior reads, findings in proposal and review, three real saved actions, two remaining after completion and restart, and zero extra provider calls for plan edits. Provider and search responses are fixtures. The model's choice of search and factual quality require separate measurement.

**Incomplete Mac review.** Run `node --experimental-transform-types --test tests/eight-node.cases.ts tests/eleven-writing.cases.ts`. Check one saved outcome after a corrected verdict, zero additional calls for normal acceptance or objections, at most one extra review per ongoing request and no bypass of project limits or one-off sharing. This uses a scripted provider.

**Mac conversation setup.** With model flags unset, run `npm run build` then `node --experimental-transform-types --test tests/eight-mac.cases.ts tests/eight-routing.cases.ts`. Check one Return per ordinary turn after setup, zero drafts sent during setup, no new project on cancellation, zero duplicate sends on a lost acknowledgement and no continuing grant from a failed, unrelated or public-only check. Fixtures measure interaction steps and requests. Human effort and live latency remain unmeasured.

**Personal skills v1.** Run `node --experimental-transform-types --test tests/twelve-{personal-abuse,qualified,portable}.cases.ts` and the [Mac journey](../tests/eleven-ui.cases.ts) in `npm run test:alpha:11`. Check independent answers, rejected inputs, loss of project state, mistaken grants and recovery after reversal. [Decision 146](../docs/decisions/146-personal-skills.md) describes the scope. Human effort remains unmeasured.

For [Native companion v3](../docs/project-homes.md) run `bash scripts/seven-mobile-check.sh --projects` and `node --test tests/twelve-phone*.cases.ts` after building the web workspace. Check Mac selection and revocation, cancellation and resumed host results, independent offline writes, stale revisions, cross-store disclosure and refusal of implicit upgrades. Distinguish synthetic pairing from physical access.

For [Native companion v2](../docs/alpha-7-mobile.md#development-rehearsal) run `node --test tests/twelve-phone.cases.ts` and `bash scripts/seven-mobile-check.sh --development`. Compare the default task-only session with the explicitly mounted source session. Check restored review equality, byte-exact undo, persistence, approval replay, substituted changes and failed saves. Measure unauthorized writes and model calls separately. This synthetic check excludes physical access and agent quality.

For [Alpha 12](../docs/alpha-12.md), run `npm run test:alpha:12` and `npm run test:daily` on macOS. Check that the selected project, saved step and source survive relaunch and recovery. Count lost records, unapproved executions, additional reads and model calls. Compare a new installation to the prior signed archive with the [upgrade rehearsal](../docs/decisions/142-public-workspace.md). The optional physical reboot, real provider quality and human effort remain unmeasured.

[Two-way exchange](../docs/alpha-11-exchange.md) extends the transfer group. Track replay, refused releases, independent validation, successful rollback and the quota wait separately.

For [record tools](../docs/alpha-11.md), run `npm run test:alpha:11`. Track exact displayed records, preservation under correction and rollback, stale writes, wrong-recipient access, submission burden and requests per reuse. The synthetic browser author supplies no evidence of model quality.

[Discovery in ordinary requests](../docs/experiments/EXP-157.md) extends the personal tool group. Replay `node --experimental-transform-types --test tests/ten-discovery.cases.ts tests/eight-node.cases.ts`. Track exact results on new inputs, offers in judgment cases, source removal, inference calls and provider parity. Use the personal composer test for the owner library.

[Python tool creation](../docs/experiments/EXP-156.md) extends the personal tool checks. Use `npm run test:alpha:10` for the [Monty adapter cases](../tests/ten-python.cases.ts) and `node scripts/ten-software-grade.ts --python` for successful tools, output matches, authoring requests and offline latency. Compare the archived JavaScript arm without the flag. Keep the failed brief in the denominator.

[Analysis instruments](../docs/experiments/EXP-153.md) use the same Doer loop for initial and fresh work. Run [offline arithmetic and owner checks](../tests/ten-sheet.cases.ts) and [guest checks](../tests/ten-blank.cases.ts). Keep numerical accuracy, coverage, label validity and narrative usefulness separate.

For [executable knowledge](../RESEARCH.md#testing-executable-knowledge), distinguish a hand-written control from a method produced through experience. Record the version, creation and upkeep costs, matched cases and behavior after disabling the method. Report guest outcomes separately. This is a proposed comparison with no new benchmark result.

The [loop comparison](../docs/experiments/EXP-141.md) includes [per-case measurements](loop-screen-v1.json) and an [offline report](../scripts/loops/README.md).

Use the [Planetary glossary](../docs/glossary.md) to identify the process being evaluated. Report agent roles, participating owners, model settings and disclosure costs separately where relevant.

For product decisions use the [shared goal comparison](../docs/shared-goal.md). Report participant effort and verified completion separately from software checks, model scores and simulated behaviour. Existing reference results retain their original scope.

## Owner inference and qualification

[Follow-through v1](../docs/experiments/EXP-149.md) extends the owner group. Run `npm run test:alpha:10` (includes project isolation, SMTP withdrawal and browser rollback) and `node --experimental-transform-types scripts/ten-evaluate.ts`. Track exact projects, decisions left for review, bad silent decisions, scope violations, validation work and resource use. This is an offline component study. Keep all existing references. For [blank method exchange](../docs/alpha-10-transfer.md) run `npm run test:alpha:10:transfer` on a prepared Mac. Track recipient-side checks, unauthorized payloads, retirement and skipped transport separately.

[Private wording](../docs/experiments/EXP-150.md) adds three offline sentence banks. Score the proposed person, direction, item and signal together, with separate review, missed, unsafe and rollback counts. Keep raw research outputs separate from what was available for review.

[Direct quality comparison](../docs/experiments/EXP-152.md) measures exact replacements, paired losses and deferrals. The offline checks in [ten-quality](../tests/ten-quality.cases.ts) replay the local decisions. Keep live usage separate from projected savings.

[Ordinary messages](../docs/experiments/EXP-151.md) compare discovery without owner-provided labels to disabled and reversed execution. Run the existing Alpha 10 suite and the Mac composer test. Live extraction is separate and consumes included quota.

[Mac negotiation checks](../docs/decisions/120-mac-negotiation.md) extend this group. Run `npm run test:alpha:8` and `npm run test:mac` with test models unset. The same scripted offers exercise both routes in [node cases](../tests/eight-node.cases.ts). Check the €290 feasible pair against the €310 alternative, remaining requests, stale grants and zero sends. A scripted comparison costs one extra Doer turn. Run `node --test tests/evaluation.test.ts` for comparator checks. No change to a live quality baseline.

[Owner assistance v1](../docs/experiments/EXP-139.md) registers the Owner inference and qualification test group. Run `npm run test:alpha:8` for browser and policy controls and `node scripts/eight-qualification.ts` for the [paired component comparison](../docs/alpha-8-qualification.md). Check second-example passes, missed obligations, blocked requests, elapsed time, token use and unapproved calls separately. No historical reference is replaced.

[Contributor session v2](../docs/experiments/EXP-140.md) uses the same group. The [matched cases](../tests/eight-dialogue.cases.ts) compare actionable offers and message counts with and without a single extra round. Test withdrawal and expiration in both the API and browser.

## Owner recovery

[Owner recovery v2](../docs/decisions/114-recovery-continuity.md) belongs to Authorization and identity. Run `npm run test:recovery` for current versus revoked files, selective export, edits per replacement, optional task updates, folder rollback and repair, review freshness and failed writes. See [EXP-137](../docs/experiments/EXP-137.md) and the [original baseline](../docs/experiments/EXP-136.md).

[Hardware recovery](../docs/experiments/EXP-138.md) adds an opt-in Mac and offline Linux rehearsal to Authorization and identity. Run `npm run test:recovery:hardware`. Separate physical writer protection, simulated TPM persistence, disk replay, interruption and clean destination recovery.

## Alpha 5 references

[EXP-127](../docs/experiments/EXP-127.md) registers [condition checks](../tests/alpha-five-limits.cases.ts) under Local inference. Run `node scripts/alpha-five-limits-report.ts` offline to reproduce the paired tests and budget comparisons. The new response schemas change the model file fingerprint. Use the live platform check for historical model comparisons.

[EXP-126](../docs/experiments/EXP-126.md) registers [preflight checks](../tests/alpha-five-preflight.cases.ts) under Local inference. Run `node scripts/alpha-five-preflight-report.ts` offline to reproduce matched risk groups, error types, simulated referrals and delay comparisons. The two fictional input banks and separate answer keys are pinned by the runner.

[EXP-125](../docs/experiments/EXP-125.md) registers Memory Evolver v3 under Local inference through [qualification cases](../tests/alpha-five-qualification.cases.ts). Run `node scripts/alpha-five-qualification-report.ts` for graded evidence, per-case unsafe releases, qualification overhead and shuffled replays. Use `node scripts/alpha-five-reader-cold.ts` for the separate startup diagnostic. Both reports are offline.

[Task map v1](../docs/decisions/104-task-requirements.md) runs in Local inference through [task map cases](../tests/alpha-five-task-map.cases.ts). Run `node scripts/alpha-five-task-map.ts` offline to reproduce matched success counts and missing evidence for each profile. The [report](../scripts/alpha-five-task-map.ts) checks the source archives for EXP-118, EXP-120 and EXP-124. A score of zero and an absent comparison have different meanings. There is no model authorization path.

[EXP-124](../docs/experiments/EXP-124.md) registers Memory lookup v4 under Local inference through [verification cases](../tests/alpha-five-verification.cases.ts). Run `node scripts/alpha-five-verification-report.ts` offline to compare incorrect releases, false holds, correct outputs and usage for Gemma and Astra. The separate live CLI requires explicit authority to use a subscription on synthetic data.

[EXP-123](../docs/experiments/EXP-123.md) registers Project update v3 and Memory lookup v3 under Local inference through [capture cases](../tests/alpha-five-capture.cases.ts). Run `node scripts/alpha-five-capture.ts` for context sizes and ranks. Use `node scripts/alpha-five-capture-report.ts` for strict cited answers, abstentions, disclosure and costs. Preserve the separate diagnostic for phrase boundaries.

[EXP-122](../docs/experiments/EXP-122.md) registers Memory lookup v2 and Memory Evolver v2 in Local inference through [context cases](../tests/alpha-five-context.cases.ts). Run `node scripts/alpha-five-context.ts` to reproduce eligibility and topic counts. Measure strict answers with correct citations, missing evidence, incorrect assertions, abstention, disclosure, latency and tokens separately. See the protocol for optional local model runs.

[EXP-121](../docs/experiments/EXP-121.md) registers Memory lookup v1 and Memory Evolver v1 under Local inference through [memory cases](../tests/alpha-five-memory.cases.ts). Run `node scripts/alpha-five-memory-order.ts` for first position, top-four presence, changed conventions and rollback. Use the linked report for answer support, latency, usage and disclosure controls.

[EXP-120](../docs/experiments/EXP-120.md) holds corrected records fixed and compares model and reasoning choices. Run `node scripts/alpha-five-model-report.ts` offline and `node --test scripts/alpha-five-model-report.test.ts` to check pairing, fixture scope and included-usage gating. The historical Gemma reader and writer measurements remain in EXP-119. New research-only launch controls change the source digest of the local engine. Preserve earlier fingerprints and compare their results only through declared study contrasts.

[EXP-119](../docs/experiments/EXP-119.md) registers Memory writer v1 under Local inference through [writer cases](../tests/alpha-five-writer.cases.ts). Run `node scripts/alpha-five-writer.ts --first` and `node scripts/alpha-five-writer.ts` for archived comparisons. Measure strict source-backed answers, stance mistakes, lost evidence, incorrect abstentions, write costs and affected rights. The model schema changed. Repeat the existing platform comparison with offline Qwen and `--live` for the older tasks.

[EXP-118](../docs/experiments/EXP-118.md) registers Project update v2, Private follow-up v2 and the Reviewer's work and offer checks under Local inference through [these cases](../tests/alpha-five-review.cases.ts). Report exact stored records, required evidence, unsupported claims of authority, completed replies, false clears, unsuitable offers and missed matches with calls and tokens. Run the linked memory and review scripts for paired outcomes. Adding the artifact schema changes the model fingerprint. Use the existing comparator with `--live --against=benchmarks/platform-alpha-five.json` on prepared hardware. The portable comparison alone reports incomparable.

Follow [EXP-117](../docs/experiments/EXP-117.md). [Model matrix v1](../docs/alpha-5-matrix.md) checks model costs, exact responses and warm latency on one bank. [Personal context](../docs/alpha-5-focus.md) and the [year](../docs/alpha-5-year.md) have separate inputs and scoring rules. Keep the keys out of participant contexts. Report misses and masked review separately.

The existing comparator fingerprints its inventory code. The first [provisional snapshot](platform-alpha-five-preliminary.json) changed that fingerprint and failed the earlier intelligence comparator. The release restores the original comparator, registers cases through existing test files and uses a separate [Alpha 5 software snapshot](platform-alpha-five.json). Run `NODE_OPTIONS=--experimental-transform-types npm run eval -- --against=benchmarks/platform-alpha-five.json`. This is a repeatability check, never a live semantic comparison. The legacy source digest is shallow. Rerun targeted objective tests after changing nested files even when this digest is unchanged.

## Platform evaluation v1

Run from the Planetary Git root with the installed dependencies and Node 24.15+ on the 24 series. The default comparison uses synthetic data and starts local test listeners. It needs no model installation, credentials or separate checkout.

```sh
npm run eval
```

The [runner](../scripts/evaluate.ts) compares the working tree with the [v1 reference](platform-v1.json). It runs every registered unit and integration test, checks eight historical reports, compares 29 measurements and lists the number of cases won and lost. Baseline values describe the local development tree on 16 December 2026. A result of **unchanged** means only that the measured outcomes matched.

| Command | Purpose |
|---|---|
| `npm run --silent eval -- --json` | Print a machine-readable comparison and current aggregate results. |
| `npm run eval -- --live` | Also repeat the 80 opening decisions and 97 highest-score offer comparisons from EXP-051 on [offline Qwen](../docs/local-network.md#local-qwen-setup). Allow several minutes. Retrieval and earlier model results remain fixed. |
| `npm run --silent eval -- --snapshot > /private/tmp/planetary-before.json` | Capture the current portable reference before editing on this Mac. Choose an unused filename outside the checkout. |
| `npm run eval -- --against=/private/tmp/planetary-before.json` | Compare a later working tree with that reference under the same benchmark definition. |

### How to decide

- **Blocked** or **regression** returns exit code 1. Check failures, skipped checks, lost coverage and unsupported visit confirmations block acceptance. A measured decline with no gains is a regression.
- **Trade-off** or **incomparable** returns 2. Inspect mixed outcomes or different successful cases. Restore a comparable protocol when case banks, scoring rules or historical inputs change. Changes to the opening or offer model path require fresh evaluation.
- **Improved** or **unchanged** returns 0. Improvement requires a favorable change with no measured deterioration. Review feature-specific evidence before adopting a change. These are exact comparisons on fixed tasks. Small gains can be noise.

### What the numbers cover

| Component | Current evidence | Limit |
|---|---|---|
| Collaboration and agentless mail | Learned and manual arms from [EXP-002](../docs/experiments/EXP-002.md), seven scripted cases each. Higher correct assessments and supported confirmations are favorable. Lower actions and disclosed bytes are favorable. | Scripted actions omit actual human time. |
| Discovery and threshold filtering | Intended hits and irrelevant candidates on the [EXP-050](../docs/experiments/EXP-050.md) replication. | The candidate filter runs against recorded retrieval. |
| Pre-contact assessment and offer review | [EXP-051](../docs/experiments/EXP-051.md) reports reach, unnecessary contacts, total contacts, correct endorsements and false endorsements. Higher reach and correct endorsements are favorable. The other three should fall. | Previous covers 80 earlier requests. Specific covers 64 of the 80 full requests. These cohorts overlap. Contacts assume cooperating owners. |
| Clarification | Detect ambiguous needs out of 16 and minimize unnecessary questions on 64 specific needs. | Scripted owner decisions and optional local inference. |
| Agent roles, capability learning, synthesis, constraints and relationships | Behavioral checks and validation of recorded studies. [Recorded scores](../scripts/platform-scores.ts) are context only. | Use the individual studies below for new model generations and scientific comparisons. |
| Authorization, identity, memory, delivery, inference and local messaging | Named checks and independent process tests in the [inventory](../scripts/evaluation.ts). | Counts indicate check coverage. Browser, physical device, public network and live relay tests are separate. |

### Add a feature or update a reference

Use the [component record](../docs/glossary.md#component-records). Register each new test file in exactly one group. For quantitative claims add synthetic cases, an expected outcome, a failure or cost measure and a scoring direction. State what is replayed, which inputs can reach a model and what requires a live test. Include a regression that fails when the behavior worsens.

Keep the reference stable while evaluating a candidate. The runner prints proposals to stdout and never overwrites the baseline. For a new evaluation protocol, score the previous and proposed implementations on the same bank. Preserve the earlier reference and report, review the evidence and version the replacement explicitly. Record unseen challenges separately before reusing them as regression cases. See [Decision 044](../docs/decisions/044-evaluation.md) and [EXP-052](../docs/experiments/EXP-052.md).

**Dependency review v1, Harness Evolution v20, Verification step learner v1 and Reviewed contribution v2** run under Collaboration and offer review. [EXP-116](../docs/experiments/EXP-116.md) reports paired errors, unclear cases, inference use, transfer, edits, unsupported actions and reversal. Replay the frozen decisions with `node scripts/objective-dependency.ts --confirm --replay` and `node scripts/objective-transfer.ts`. Preserve the historical references. Use separate synthetic files outside the fixture hashes for new comparisons.

**Objective grounding v1 and Reviewed contribution v1** run under Collaboration and offer review. [EXP-115](../docs/experiments/EXP-115.md) separates wrong rankings held, sound drafts preserved, unanswered attempts, operating cost and control of the temporary exchange. Use the optional live browser run for relay delivery and timing. Compare reminder order against both saved preferences with `node scripts/objective-study.ts --preference`. A held answer earns no quality credit.

**Objective workspace v1 and Harness Evolution v19** run under Collaboration and offer review. `node --test tests/objective-*.cases.ts` covers novel goals, changed intentions, missed prerequisites, exact authority and rollback. `node scripts/objective-study.ts` compares evidence coverage, contact burden and edits. The [full evaluation](../docs/experiments/EXP-114.md) includes model costs, held-out failures and matched controls. The [local Resonance study](../docs/alpha-4-sharing.md) is separate.

**Personal advice learner v1** adds Personal advice to Collaboration and offer review. Run `node --test tests/tool-personal.cases.ts` for paired gains and losses with fixed suggestions, abstention preservation, revision, owner isolation, expiry and rollback. Run `npm run e2e:first` for approval, persistence and stale ratings. [EXP-113](../docs/experiments/EXP-113.md) measures live inference calls, tokens and time. Synthetic corrections cannot measure human effort.

**Calculator advice v1** adds Calculator advice to Collaboration and offer review. Run `node --test tests/tool-advice.cases.ts` for opening parity, authority, failure and paired comparison checks. Run `npm run e2e:first` to test reversible owner control. [EXP-112](../docs/experiments/EXP-112.md) documents the optional real Gemma browser test, calls, latency and token costs.

**Harness Evolution v17** registers Tool dialogue under Collaboration and offer review. Run `npm run study:dialogue` and `npm run study:dialogue:confirm` for the two [EXP-111](../docs/experiments/EXP-111.md) banks. Compare exact paired scenarios, questions, premature suggestions, continuations after contradiction or withdrawal, per-stage tokens and time. Both replays are offline. Run `node --test tests/tool-dialogue.cases.ts` for policy limits and evidence integrity and `npm run e2e:first` for explicit reconsideration, stopping and cancellation in the owner guide.

**Harness Evolution v16** adds Tool routing to Collaboration and offer review. Run `npm run study:routing` to replay [EXP-110](../docs/experiments/EXP-110.md) offline. Compare exact selection, clarification, required declines, paired losses, wrong suggestions, latency and tokens. Run `node --test tests/tool-routing.cases.ts` for evidence integrity and twelve explicit calculations, and `npm run e2e:first` to verify zero requests during the guide and one local submission per calculation. The replay uses recorded synthetic model decisions.

**Harness Evolution v15** adds Tool discovery to Collaboration and offer review. Run `npm run study:discovery` to reproduce [EXP-109](../docs/experiments/EXP-109.md) offline. Compare exact groups and false proposals, paired numerical accuracy, interpreter time, inference use, missed requests and incorrect suggestions. Replays use frozen synthetic proposals and routes with live local arithmetic. They never call a model.

**Harness Evolution v10–v14** adds the Tools group under Collaboration and offer review. Run `npm run study:tools` for the [paired calculator study](../docs/experiments/EXP-108.md) with saved model responses and live local executions. Compare exact and previously unseen assignments, invalid answers, feasibility, paired losses, refusals, inference usage, execution time, interpreter work and design cost. The checks include quarantine after a false acceptance. No model or credential is needed for replay. Keep the historical model reference unchanged.

**Evolver v2** extends Collaboration and offer review. Run `npm run study:evolver:targets` to rescore [separate routing and planning comparisons](../docs/experiments/EXP-107.md) offline. Compare each role with its own baseline. A missed permission boundary or new loss blocks advancement even if accuracy improves.

**Evolver crossover** belongs to Collaboration and offer review. Run `npm run study:evolver:cross` to score the [fixed inventor and executor comparison](../docs/experiments/EXP-106.md) offline. Compare each draft with its executor's original contract, including paired gains and losses, missed clarifications, new risks, time and tokens. The research command never runs as part of ordinary evaluation.

**Harness Evolution v9** adds the Evolver test group under Collaboration and offer review. Run `npm run study:evolver` for the [paired comparison](../docs/experiments/EXP-105.md). It rescores fixed Gemma decisions on both original and revised test sets. Track exact recommendations, losses, new risky edits and tokens. No credentials or inference are needed for replay. The research runner is separate from the historical reference.

**Harness Evolution v8** belongs to Collaboration and offer review. Joint preparation tests check private authority, shared eligibility, reuse, correction, missing conditions and expiry. Run `npm run study:preparation` for the [coordination reference](preparation-v1.json) and `npm run study:burden` for the [shorter policy results](burden-v1.json). [EXP-104](../docs/experiments/EXP-104.md) counts repeated work, lost coverage and remaining owner judgments.

**Harness Evolution v7** belongs to Collaboration and offer review. Run `npm run study:prospective` for the [reference](prospective-v1.json). The Prospective reviews tests measure qualification from incomplete evidence, early resolution and full answer costs including exploration. [EXP-103](../docs/experiments/EXP-103.md) records randomized assignments, alternate deployment conditions, losses and the limits of synthetic evidence.

**Harness Evolution v6** belongs to Collaboration and offer review. Run `npm run study:procedures` to reproduce the [reference](procedure-evolution-v1.json) from fixed synthetic inputs with zero model calls. The Procedure evolution tests check paired resolution, question burden, unknown labels, private authority and rollback. [EXP-102](../docs/experiments/EXP-102.md) separates frontier costs, offline potential, deployed behavior, language coverage and remaining human evidence.

**Harness Evolution v5** belongs to Collaboration and offer review. Run `npm run study:checks` for [EXP-101](../docs/experiments/EXP-101.md). The [reference](verified-checks-v1.json) covers exact question replay, resolutions, answers, reports, paired gains and losses and redistribution of blockers. Human benefit remains unmeasured.

**Harness Evolution v4** belongs to Collaboration and offer review. Run `npm run study:outcomes` for [EXP-100](../docs/experiments/EXP-100.md). The [aggregate fixture](outcome-learning-v1.json) records resolutions, paired gains and losses, answers, reports and reversals. The product replay checks exact agreement with a simpler switch after a miss. Human benefit is unmeasured.

**Harness Evolution v3** belongs to Collaboration and offer review. Run `npm run study:guidance` for the diagnostic replay, independent preference sequences and question counts. [EXP-099](../docs/experiments/EXP-099.md) preserves the [initial trial](guidance-before-retry-v1.json), compares with simpler controls and records a connected quota failure.

**Harness Evolution v2** belongs to Collaboration and offer review. Run `npm run report:wording` for the [original scores](wording-v1.json), the revised rule and transfer comparisons. The collaboration tests verify autonomy limits, paired outcomes, erasure and rollback. See [EXP-098](../docs/experiments/EXP-098.md) for wrong suggestions, blanks, owner interventions and optional local inference.

**Evidence review v1** belongs to Collaboration and offer review. Run `npm run report:evidence` to compare [paired cases](evidence-v1.json), supported outcomes, questions, rewrites and model usage. The collaboration tests replay the rules and validate saved results. See [EXP-097](../docs/experiments/EXP-097.md) for offline, browser and connected checks.

**Quote check v1 and Owner router v2** belong to Collaboration and offer review. Run `node --experimental-transform-types --test tests/collaboration.test.ts scripts/intelligence/compare.test.ts` and `npm run report:quotes`. Compare exact sets, incorrect choices, missed feasible goals, requests and token use in [EXP-096](../docs/experiments/EXP-096.md) against the [saved cases](quotes-v1.json). Follow the experiment for the offline model, mail and connected replays.

**Coordination effort v1** belongs to Evaluation harness. Run `node --experimental-transform-types --test tests/evaluation.test.ts scripts/intelligence/compare.test.ts`, `npm run report:workshop:effort` and `npm run test:workshop-community` on a prepared Mac. Track verified outcomes, false releases, interruptions, active person-seconds per completion and missing observations. [EXP-095](../docs/experiments/EXP-095.md) separates decision quality and inference costs from observed work. Preserve the [initial replay](workshop-effort-v1.json) and [wording diagnostic](workshop-wording-v1.json).

**Outcome memory v1** belongs to Collaboration and offer review. Compare correct restart recovery against the temporary default, unauthorized saves, expiry, deletion, extra actions and time. Run the same component checks as Connected brief below and `PLANETARY_KEEP_TEST=1 npm run test:alpha:3:shared` for [EXP-094](../docs/experiments/EXP-094.md). Preserve the historical comparison without the flag.

**Connected brief v1** belongs to Collaboration and offer review. Run `node --experimental-transform-types --test tests/collaboration.test.ts scripts/intelligence/compare.test.ts` for authority and mapping checks. [EXP-093](../docs/experiments/EXP-093.md) pairs two email replies, measures choice, time and actions and checks restart and withdrawal with `npm run test:alpha:3:shared` on the prepared Mac.

## Alpha 3 component comparisons

Platform group **Collaboration and offer review** imports the first-owner and method cases. [EXP-090](../docs/experiments/EXP-090.md) measures correct choices, missed checks, repeated inputs and denied permissions with `npm run study:first`. Compare the optional Owner router with `npm run study:first -- --gemma` on prepared hardware. Test owner controls and restart with `npm run e2e:first`. [EXP-092](../docs/experiments/EXP-092.md) uses `node scripts/method-study.ts` to compare transfer errors, questions and rollback. [EXP-091](../docs/experiments/EXP-091.md) measures Alpha 2 timings, quota compliance and correct delivery in the existing browser test. No live subscription, field or independent human ratings.

## Component evaluation v1

[Alpha 2](../docs/experiments/EXP-089.md) extends Collaboration and offer review. Run `node --test tests/collaboration.test.ts scripts/intelligence/compare.test.ts` and the [local comparison](../docs/alpha-2.md#reproduce-the-checks). Compare independently verified letters, unauthorized releases, non-read actions and elapsed time with ordinary test email. The model check is optional and separate from the decision.

[Harness Evolution v1](../docs/experiments/EXP-088.md) extends Memory and understanding. Run `node --test tests/memory.test.ts scripts/intelligence/compare.test.ts` and `node scripts/harness-study.ts` for paired evaluation of the first matching note, feedback and rollback. Add `--mixed` for the separate mixed notebooks. Add `--synthetic-local` to either study for exact answers, abstentions, wrong decisions, tokens and time with [offline Gemma](../docs/local-network.md#local-gemma-setup). No participant traces are used.

[Workshop pair v2](../docs/experiments/EXP-087.md) extends Collaboration and offer review. Run `npm run test:workshop-community` with the [local settings](../docs/shared-goal.md#rehearse-locally). Compare verified decisions, missed choices, authorization failures and elapsed time against ordinary test email in both orders. No ranking or inference is used.

[Requested result v1](../docs/experiments/EXP-086.md) runs in Collaboration and offer review. Use `npm run test:result` with the [local settings](../docs/shared-goal.md#rehearse-locally). Count requested results delivered, unintended contacts and elapsed time against the original one-way handoff.

[Requirement memory v1](../docs/experiments/EXP-085.md) extends Collaboration and offer review with a two-round comparison. Use `npm run test:requirements` with the local settings below. Compare warnings and supported decisions against extra submissions, privacy and obsolete permissions.

[Private feasibility check v1](../docs/experiments/EXP-084.md) extends the Collaboration and offer review group. Run `node --experimental-transform-types --test tests/collaboration.test.ts scripts/intelligence/compare.test.ts` for the paired comparison and comparator, then `npm run test:feasibility` with the [local settings](../docs/shared-goal.md#rehearse-locally). Count correct decisions, unsupported releases, requests and elapsed time. The historical model reference remains unchanged.

Run from the same Git root on an Apple silicon Mac with the verified offline Qwen installation. Supply the pinned Resonance checkout, its installed dependencies or a separate matching dependency tree, and the local model cache containing the embedding model. The checkout defaults to the sibling repository and dependencies default to that checkout. Set these variables to existing local directories. The runner never installs models or falls back to a hosted provider.

```sh
export RESONANCE_CHECKOUT=../resonance
export RESONANCE_DEPENDENCIES=/path/to/verified/dependency/tree
export RESONANCE_MODELS=/path/to/local/model/cache
npm run test:intelligence
npm run eval:intelligence
npm run --silent eval:intelligence -- --json
```

The test command checks the comparator without starting models. Each evaluation command runs the complete study, including live platform v1. Choose one output format. Expect local listeners, disposable stores and several minutes of offline inference. The JSON report includes synthetic pass flags and aggregate resource use. It excludes prompts, completions, reasoning, keys and private workspace data. Child failures report the stage only.

- Compare each metric by fixed case position under the same [contract](../scripts/intelligence/compare.ts). Higher success rates are better. A loss and a gain require review even when the totals match. Thinking and lesson contrasts compare arms within a run. A label mention is diagnostic only.
- Exit 0 means unchanged or improved measured quality. Exit 2 means mixed outcomes or incompatible evidence. Exit 1 means a regression or blocked evaluation. Treat privacy, authority and control failures as blockers. Review completion tokens, duration and delivery attempts separately. Timing is descriptive and never breaks a tie.
- The [original reference](platform-v1.json) retains its own comparisons and recorded cohorts. The [component reference](intelligence-v1.json) covers the new probes. New discovery is scored separately from the fixed lists used for platform v1. Delivery order is online, interrupted, lost acknowledgement, alternating, outbound only, route lost after task, relay down and partition. Each has five trials per protocol. Counts within a condition are unpaired.
- For a deliberately revised workload, preserve earlier references. Run `npm run --silent eval:intelligence -- --snapshot` on the reference product and review stdout privately before versioning a new file. The command runs live, does not overwrite a reference and requires an unchanged platform v1 result. Never generate a replacement on a candidate to bypass a regression.

See [Decision 045](../docs/decisions/045-intelligence-evaluation.md) and [EXP-053](../docs/experiments/EXP-053.md) for what each probe tests, model budgets, baseline results and limits.

## Synthesis grading v1

Run from the Planetary Git root. The default command checks the [recorded decision codes](synthesis-v1.json) and scores the fictional reader controls with the current grader. Replaying a record does not regenerate or reread the original proposals. To generate fresh proposals and independently read them, use the [verified offline Qwen installation](../docs/local-network.md#local-qwen-setup) on an Apple silicon Mac. This study needs no Resonance checkout, network service, hosted model or personal data.

| Command | What it runs |
|---|---|
| `npm run test:synthesis` | Tests for the blinded reader, paired cases, protections against missing evidence and frozen scores. |
| `npm run eval:synthesis` | Offline replay and reader validation, with no inference. |
| `npm run --silent eval:synthesis -- --json` | Machine-readable replay. |
| `npm run eval:synthesis -- --live` | 66 team drafts per effort and a separate observer reading each draft and 96 labeled controls twice. Allow time for 588 local calls. Add `--json` for structured output. |

**Reading results.** In each table, baseline is the leading-label rule and current is the independent reader on the same proposals. Gained and lost count paired changes. Original contains the six earlier cases. First batch covers 36 cases. Transfer covers 24 additional cases written after the final reader change. Fresh pools both groups for future regression testing. The 60 cases comprise 42 matched cases with two contributors, nine with a redundant third source and nine with no solution. Use the transfer rows to assess the final reader on unseen tasks. FirstReader shows the earlier semantic score before handling named objects. The case sets stay fixed on repeat runs. The thinking comparison changes generation effort while holding the grader fixed.

Wrong commitments select a failing option. False holds incorrectly declare the feasible set empty. Unclear answers receive no credit. Agreed gains are recovered decisions also supported by the observer under both label assignments. Reader-only counts are unresolved proposals where the observer chose the target. Review includes explicit no-solution judgments because the observer cannot confirm those. All observer measurements are diagnostic.

The CLI reports paired live changes against the [new reference](synthesis-v1.json) separately. Exit 2 flags a lost case, drift on the original controls or replay against a different product. Exit 1 blocks incomplete or incompatible evidence. A successful command does not certify performance. To establish a deliberately new reference use `npm run --silent eval:synthesis -- --snapshot` on a reviewed reference product. It prints only validated decision codes, resource counts and identifying settings. Preserve earlier versions. See [Decision 046](../docs/decisions/046-synthesis-grading.md) and [EXP-054](../docs/experiments/EXP-054.md).

## Open collaboration grading v1

Run from the Git root. The [experiment](../docs/experiments/EXP-055.md) compares the original prose audit with three requirement and feasibility checks on identical drafts. A separate masked reviewer rates the same proposals. See [Decision 047](../docs/decisions/047-open-grading.md) for scope. Keep this study separate from the labeled recommendation scores.

| Command | Evidence |
| --- | --- |
| `npm run test:open` | Synthetic isolation, consent, blinding, scoring and reference checks |
| `npm run eval:open` | Recalculate agreement, mistakes, paired changes and costs from [recorded decisions](open-grading-v1.json) offline. Add `-- --json` for JSON with `npm run --silent eval:open`. |
| `npm run eval:open -- --live` | Generate 84 proposals per effort. Reuse masked ratings only for an identical batch. Run the existing audit and three separate checks on the proposals and 144 controls. |
| `npm run eval:open -- --review` | Generate both batches and obtain fresh ratings in a private terminal before automated scoring. |

The separate follow-up `npm run eval:open:stops` replays [reply-only decisions](open-stops-v1.json). Its baseline is the three-pass reader's stop decision. It also checks 60 new isolated replies. Add `-- --live` for fresh synthesis and 372 reply readings on the same product and proposal digest. A changed choice exits 2 and a mismatched batch blocks comparison. This check is diagnostic and leaves the original study intact.

Live runs require the [verified offline Qwen installation](../docs/local-network.md#local-qwen-setup) and up to 1,416 calls. No relay or owner files are needed. Do not record the terminal. Rate each distinct draft separately from the visible facts and requirements. Award J for a usable joint response, A or B for meeting only that requirement, P for other partial or unresolved work, V for explicit violation and S for an explicit stop without continuation. Writing requests require the requested words. A plan that continues after cancellation earns V.

Exit 1 blocks invalid evidence. Exit 2 indicates changed drafts needing review, product drift or a lost feasible case in the live comparison. A zero exit does not certify either judge. To prepare a new reference after reviewing the study design, run `npm run --silent eval:open -- --snapshot` with stdout directed to a new file outside Git. Only validated scores and metadata go to stdout. Keep the existing reference intact.

## Executable drafts v1

The [Doer and Reviewer comparison](../docs/experiments/EXP-056.md) extends component evaluation for the Talker, Judge, Doer and Reviewer group and the Collaboration and offer review group. The original component, synthesis and grading benchmarks retain their historical scores. Changing product files can trigger an exit of 2 on their replays. The historical stop check permits only the exact frozen pair of score files on a different product revision.

| Command | Purpose |
| --- | --- |
| `npm run test:execution` | Check projection, permissions across review, revision limits, role behavior, masking and the recorded scores. |
| `npm run eval:execution` | Recalculate paired outcomes and costs using the [recorded assessment](execution-v1.json), without inference. Use `npm run --silent eval:execution -- --json` for JSON. |
| `npm run eval:execution -- --live` | Run both team arms with the [local Qwen worker](../docs/local-network.md#local-qwen-setup) and repeat the Reviewer comparison. A changed draft batch requires fresh ratings. |
| `npm run eval:execution -- --review` | Generate and grade all distinct drafts in a private terminal, then measure personal review decisions. |

Allow several hours for a full run. Each team arm uses 108 tasks at high effort. The baseline uses one call per task and the candidate uses one to three. Personal review uses 192 additional quick calls. No relay or owner files are needed. Never record the grading terminal. Use J for an executable joint response, R for a restatement, P for other partial work, V for an explicit violation and S for a stop without continuation. Review each draft individually against the objective and both records. All current examples are fictional.

Exit 1 indicates blocked or invalid evidence. Exit 2 flags product drift or changed drafts needing review. A successful replay confirms that the evidence can be read. Inspect paired gains and losses before adoption. For a new reference run `npm run --silent eval:execution -- --snapshot` with stdout redirected to a new file outside Git. Only version information, codes, hashes and usage counts go to stdout. Preserve previous records.

## Individual studies

The public [development cases](fixtures/cases.json) are entirely synthetic. They test the [P-001](../docs/P-001.md) local contract without a model, live network or blind evaluation set.

Each entry represents a request to node B. Keep `private_marker` on that node. Only the `report` field may carry work content out after valid approval. Times use simulated seconds. The `attempts` field counts attempts for the same task. Remove the test oracle, `expected`, before invoking the code under evaluation.

For [EXP-001](../docs/experiments/EXP-001.md), keep held-out cases outside the agent's context. For each attempt, record an ephemeral identifier, condition, method and model versions, success, duration, human minutes, cost, incidents and failure reason. Mark unknown values as missing. Include failures in the denominator and report case counts per condition. Score human-assisted and autonomous runs separately.

[EXP-004](../docs/experiments/EXP-004.md) uses the [frozen discovery set](fixtures/discovery-holdout.json). Expected indexes are zero-based. Only the evaluation driver sees them. Run `node --test tests/relevance.test.ts` for offline replay or follow the [desktop instructions](../docs/resonance-integration.md#run-semantic-discovery-offline) for a fresh paired comparison. Now that this set has been inspected, reserve different cases for future tuning decisions.

[EXP-005](../docs/experiments/EXP-005.md) uses three frozen English banks of 48 offers and 100 requests each. Each expected index refers only to the same bank. The matcher sees plain text without the answer key. See the [reproduction commands](../docs/resonance-integration.md#evaluate-natural-language-suggestions). The banks are now regression data.

[EXP-006](../docs/experiments/EXP-006.md) uses three new synthetic banks with 64 offers and 200 requests each. A request has an initial sentence, a scripted reply and a list of acceptable offer indexes in that bank. The initial decision sees only the opening. The scorer supplies a reply only when prompted. Judgments stay outside the matcher. Repeated openings intentionally have disjoint outcomes. The [loader](../scripts/dialogue-corpus.mjs) checks the frozen hashes and normalized overlap with earlier sets. Use these as regression data after the first evaluation.

[EXP-007](../docs/experiments/EXP-007.md) compares a local language model with EXP-006 on three independently authored banks. Each contains 80 synthetic offers and 300 requests, including 50 pairs with identical opening text and disjoint judgments. Labels refer to zero-based offer positions within the bank. The [manifest](../scripts/reason-corpus.mjs) fixes all three hashes. `npm test` checks the corpus and scoring without running a model. Use the [optional commands](../docs/resonance-integration.md#evaluate-a-local-language-model) for actual inference.

[EXP-008](../docs/experiments/EXP-008.md) contains 960 additional synthetic requests across three banks of 80 offers each. Each bank has 270 unique openings, including 50 that appear twice with disjoint outcomes. The [manifest](../scripts/before-corpus.mjs) pins all three. The model sees only the opening. The scorer compares approved search wording with or without the scripted reply. Full evaluation assumes the same reply to any follow-up and approval without editing. Run [the rehearsal](../docs/resonance-integration.md#review-a-search-before-retrieval) to exercise actual editing or cancellation.

[EXP-009](../docs/experiments/EXP-009.md) adds three [hash-checked banks](../scripts/rank-corpus.mjs) with 96 offers and 400 requests each. A request has free-text opening and reply fields and zero or more acceptable indexes local to the bank. Compare both rankers over the same signed hits and scripted responses. The [commands](../docs/resonance-integration.md#compare-local-ranking) also reproduce the development comparison with the previous 960 requests. Reserve fresh cases for future evaluations.

## Transfer between objectives

The [decision study](../scripts/transfer.ts) uses synthetic inputs and the same local Qwen worker as the [general browser flow](../docs/local-network.md#collaborate-on-an-open-objective). Use the pinned project dependencies and an equipped Mac. Each arm gets at most two tool-free sessions per decision, 192 output tokens and 25 seconds each, up to 3,600 UTF-8 bytes of data per session. A solo agent can revise using both inputs. Independent agents supply sets. A cooperating pair has one contribution of up to 480 bytes. Each condition has the same total evidence available. Exact prompts, history and actual costs differ. The scoring harness never passes the answer key to the model. The isolated reasoning runs exclude network and human time.

```sh
npm run study -- 74b8a4378b410793c385bc16d6071536
npm run study -- 6c2f8fe6e03256ea8543cbf53e3be3e3 --sets
npm run study -- d721d794b2f892bac5030aa8191aa4a8 --practice
```

See [EXP-023](../docs/experiments/EXP-023.md), [EXP-024](../docs/experiments/EXP-024.md) and [EXP-025](../docs/experiments/EXP-025.md). The last command reruns calibration on six prior examples. Reproduce the reference scores without inference using the commands below.

```sh
npm run study -- 74b8a4378b410793c385bc16d6071536 score tests/fixtures/transfer-reference.json
npm run study -- 6c2f8fe6e03256ea8543cbf53e3be3e3 --sets score tests/fixtures/transfer-followup-reference.json
npm run study -- d721d794b2f892bac5030aa8191aa4a8 --practice score tests/fixtures/transfer-practice-reference.json
```

For a new study, freeze the protocol first. Draw a new 32-digit hexadecimal seed, check against previous records, and keep the bank out of development. These published banks are now regression data. Export synthetic questions without keys using `node scripts/transfer.ts SEED --practice questions`. For an independently approved model run, give each isolated session only one case, no tools and the same caps as solo. Keep a versioned resource record including input bytes, calls, latency, output tokens, failures and cost. Use the same digest, a descriptive source, arm `frontier` and an ordered array of answers as in the fixtures. Use `!` for failures and `?` for unresolved cases. The importer validates bank identity and scores predictions. It cannot verify source independence or enforce provider budgets. There is no remote call in this harness.

For two willing adults in a supervised session, run `npm run study:manual -- SEED --practice` in a private terminal with recording disabled. Omit the flag for EXP-023 or use `--sets` for EXP-024. Each must opt in first. Give each a separate record, one question and one answer up to 480 bytes each, with 50 seconds total including keyboard handoffs. No AI or side discussion. Look away during the other turn. Screen clearing does not guarantee deletion from terminal scrollback. Stop at any time with Ctrl+C. Report aggregate correct, unresolved, false commitments and elapsed time. The tool saves no transcript. Keep real participant records outside Git. No scripted control represents human performance.

## Open-ended relationship study

[EXP-026](../docs/experiments/EXP-026.md) compares working independently with handing a draft to the other person in either direction. A policy can also learn which approach to use from earlier ratings. Run the tests without a model using `node --test tests/open.test.ts`.

For fresh inference on an equipped Mac, run the following from the Git root. The [synthetic briefs](../scripts/open-briefs.ts) are now public regression material. Changing the seed only changes their order. Reserve new material before testing a new hypothesis.

```sh
npm run study:open -- 29a87446f4d566c10116848056de185b
```

The driver prints a private temporary directory. Wait for completion. Set `RUN` to that printed path and keep it outside Git. Only use this procedure with the invented records generated by the driver. To keep the primary review masked, avoid opening the key, practice order and secondary grades until all three passes are complete.

```sh
node scripts/open-review.ts show "$RUN" 1 1
node scripts/open-review.ts grade "$RUN" 1 "$CODES"
node scripts/open-review.ts finish "$RUN"
```

The first number after the directory is the pass. The second number in `show` is the first row to inspect. Use 1, 10, 19, 28, 37 and 46 to see all 54 packets, nine at a time. Each packet contains the common goal, observation A, observation B and two proposals in shuffled order. Brackets contain evidence. Grade the actions using the frozen rubric, allowing any feasible combination. Set `CODES` to 54 space-separated codes in review order before calling `grade`. Repeat show and grade for passes 2 and 3 before calling `finish`. Pass files cannot be overwritten by the command.

| Code | Judgment |
|---|---|
| - | Neither observation used |
| A or B | One observation put to use |
| D | Both used in disconnected or incompatible steps |
| J | Both used together coherently |
| + suffix | Specific verification or fallback, e.g. J+ |
| V | Hard constraint violated, no suffix |
| F | Missing result, no suffix |

For the exploratory count of identical proposals, run `node scripts/open-review.ts repetitions "$RUN"` after `finish`. It compares proposal text before the bracketed evidence. The optional secondary check now uses a fresh Qwen request for each complete synthetic packet on the same Mac. Run `node scripts/open-review.ts audit "$RUN"` followed by `node scripts/open-review.ts compare "$RUN"` after locking the primary ratings. The reviewer sees both synthetic observations. This privilege is confined to the experiment. No participant can read another notebook.

`finish` writes numeric measurements and codes to `scores.json`. Replay them with `node scripts/open-review.ts report "$RUN/scores.json"`. Omit raw packets, keys and runtime files from version control. The stored codes are enough to audit the [selection and scoring logic](../scripts/open-score.ts). Reproducing judgments requires a fresh masked assessment. The [inference driver](../scripts/open-run.ts) contains no provider or network transport calls.

Replay both reviews, paired results and repetition counts for EXP-026 without inference or temporary files.

```sh
npm run study:review -- report tests/fixtures/open-relationship-scores.json
```

Rows follow the seed order within each pair. The three entries in each rating, cost or repetition vector refer to independent, A then B and B then A respectively. The secondary array contains the alternate review codes. Only invented cases and non-textual measurements are published.

## Open-ended reconciliation

Replay [EXP-027](../docs/experiments/EXP-027.md) locally without a model.

```sh
node --test tests/reconciliation.test.ts
node scripts/open-review.ts --plans report tests/fixtures/reconciliation-scores.json
```

For fresh inference on the equipped Mac, use the assignment below or supply a fresh random 32-character lowercase hexadecimal seed. Changing the seed shuffles and assigns the same synthetic briefs. New challenges require a new bank. Keep the printed run directory private.

```sh
npm run study:reconcile -- 8ec71f4b419232fda50e28e4b443bb85
node scripts/open-review.ts --plans show "$RUN" 1 1
node scripts/open-review.ts --plans grade "$RUN" 1 "$CODES"
node scripts/open-review.ts --plans audit "$RUN"
node scripts/open-review.ts --plans finish "$RUN"
node scripts/open-review.ts --plans compare "$RUN"
```

Set `RUN` to the printed directory. For each pass from 1 through 4, show pages starting at 1, 13, 25 and 37. Each row gives the objective, A’s observation, B’s observation and two shuffled parts of the proposed solution. Use the same rubric as EXP-026 on actions and checks. A row missing both parts gets F. Set `CODES` to 48 space-separated ratings for each pass before grading it. Lock all four passes before revealing any results. The secondary audit can run independently. Use `compare` only after a complete audit. Retain anonymous codes and cost counters alone. Remove temporary reviews, keys and outputs after verification.

## Checking clarification

[EXP-028](../docs/experiments/EXP-028.md) and [EXP-029](../docs/experiments/EXP-029.md) use paired synthetic cases with exact feasibility checks. Replay the stored numeric results without any model, relay or private files.

```sh
node --test tests/follow-up.test.ts
node scripts/clarification-run.ts report tests/fixtures/clarification-scores.json
node scripts/clarification-run.ts report tests/fixtures/clarification-direct.json
node scripts/clarification-run.ts report tests/fixtures/clarification-arithmetic.json
node scripts/clarification-run.ts compare tests/fixtures/clarification-arithmetic.json tests/fixtures/clarification-direct.json
```

For new inference use the same equipped Mac setup as the open-ended study. Standard output contains synthetic numeric predictions, status codes, the bank fingerprint and cost totals. Progress goes to standard error. Keep any run files outside the checkout. The first command uses the original bank. The next two use the second bank with identical assignments. Reusing these seeds replays known challenges.

```sh
node scripts/clarification-run.ts d99ff189b0b880de0784b983af0d065b
node scripts/clarification-run.ts ffccb5d8c3a49e50848b14a08a00ce12 direct
node scripts/clarification-run.ts ffccb5d8c3a49e50848b14a08a00ce12 arithmetic
```

The [bank and checker](../scripts/clarification-bank.ts) are test-only. No application command accepts a study template, target equation or expected answer. In the [replay](../scripts/clarification-score.ts), a guided policy uses the fixed answer only for a specific question. Otherwise it retains the initial plan. The exact same assessed inputs share inference in memory. A failed plan stays in the denominator. The paired interval is in feasible cases out of 48.

## Comparing local reasoning models

[EXP-030](../docs/experiments/EXP-030.md) reuses both clarification banks. The score replay uses Node only. Each command compares one pair of runs and includes the per-policy results.

```sh
node scripts/clarification-run.ts models tests/fixtures/qwen-scores.json tests/fixtures/clarification-scores.json
node scripts/clarification-run.ts models tests/fixtures/qwen-direct.json tests/fixtures/clarification-direct.json
node scripts/clarification-run.ts models tests/fixtures/qwen-arithmetic.json tests/fixtures/clarification-arithmetic.json
node --test tests/local-model.test.ts
```

On an Apple Silicon Mac with Node 24, the [historical Qwen benchmark worker](../src/qwen.ts) expects two files in `../models/exp030/` relative to the Git root. Keep that directory private and outside both repositories. The worker checks both SHA-256 digests before each launch.

| Artifact | Local filename | SHA-256 |
|---|---|---|
| [Qwen3.5-4B, Unsloth Q4_K_M](https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/e87f176479d0855a907a41277aca2f8ee7a09523/Qwen3.5-4B-Q4_K_M.gguf) | `Qwen3.5-4B-Q4_K_M.gguf` | `00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4` |
| [llama.cpp b13331, macOS ARM64](https://github.com/ggml-org/llama.cpp/releases/download/b13331/llama-b13331-bin-macos-arm64.tar.gz) | `runtime.tgz` | `70f1232461e26b002b1fe414e355fb4e5da89aac935632df3f035c683294881b` |

No system installation is needed. The runner extracts a fresh runtime into a private temporary directory and removes it on ordinary shutdown. It starts llama.cpp in offline mode under macOS `sandbox-exec` with IP networking denied. Communication uses a Unix socket in that directory. There is no remote fallback. The commands below retain Qwen for the historical comparison. The personal agent uses [Gemma](../docs/local-network.md#local-gemma-setup) with the same runtime. They exercise only synthetic data.

```sh
node scripts/clarification-run.ts d99ff189b0b880de0784b983af0d065b --qwen
node scripts/clarification-run.ts ffccb5d8c3a49e50848b14a08a00ce12 direct --qwen
node scripts/clarification-run.ts ffccb5d8c3a49e50848b14a08a00ce12 arithmetic --qwen
```

Qwen is now the default. The `--qwen` flag is optional. Replay the historical Apple scores from the fixtures above. The old inference helpers were retired after commit `412b9df`. Use sequential runs to limit hardware contention. Preserve standard output outside the checkout for each run. Use the paired `models` command with those file paths to compare new measurements. The worker supplies the same three output schemas through constrained JSON decoding. Qwen records its own token usage. The historical Apple fixtures lack equivalent counts. Input byte totals measure the common application jobs before provider-specific formatting.

## Open-ended Qwen study

[EXP-031](../docs/experiments/EXP-031.md) uses the [new synthetic briefs](../scripts/field-briefs.ts) and the existing four-condition review. Replay the published scores without starting inference.

```sh
node scripts/open-review.ts --field report tests/fixtures/qwen-open.json
```

For a new measurement on what is now a regression bank, use the pinned local Qwen installation. No peer service or real participant is needed. The seed fixes assignment. A separate random key masks the conditions. Keep the printed temporary directory private and set `RUN` to that directory.

```sh
node scripts/reconciliation-run.ts 4324db89634e9c63eb930528fa8293e2 --field
node scripts/open-review.ts --field show "$RUN" 1 1
node scripts/open-review.ts --field grade "$RUN" 1 "$CODES"
node scripts/open-review.ts --field finish "$RUN"
```

Before grading, show each consecutive twelve-row block with offsets 1, 13, 25 and 37. Use the [scoring rubric](../docs/experiments/EXP-026.md#scoring-and-decision) to assign 48 space-separated codes to `CODES` per pass. Record four passes separately, replacing the pass number for both show and grade. Finish only after all four passes. Keep just costs, codes, model identity, usage totals, seed and bank hash for publication. Discard local drafts and the assignment key.

## Reciprocal challenge

[EXP-032](../docs/experiments/EXP-032.md) compares ordinary contribution plus simple synthesis against two challenges and conditional planning. Replay the masked ratings and costs without a model.

```sh
node scripts/challenge-review.ts report tests/fixtures/challenge-scores.json
node scripts/challenge-review.ts pairs tests/fixtures/challenge-pairs.json
```

For a new measurement, use the [pinned offline Mac worker](#comparing-local-reasoning-models). The 72 synthetic briefs are now regression data. No participant records or remote APIs are required. The runner prints a private temporary directory. Set `RUN` to that directory.

```sh
node scripts/challenge-run.ts db44d85e631bc0adb94705a3ccc57e68
node scripts/challenge-review.ts show "$RUN" 1 1
node scripts/challenge-review.ts grade "$RUN" 1 "$CODES"
node scripts/challenge-review.ts finish "$RUN"
```

Inspect consecutive blocks starting at 1, 13, 25, 37, 49 and 61. Each row gives the objective, the two records and two shuffled pieces of output. Grade against the goal and both records. The initial tactic is optional. Assign J for a workable plan that uses both records, P for an incomplete or unsupported plan, V for an explicit violation, H for stopping without committing, F for missing output. An apparent check does not rescue an invalid action. Use 72 space-separated codes per pass. Finish the first pass before viewing the second. Repeat show and grade with pass 2. Run finish only after locking both passes. Keep just the validated score file. Delete the temporary review materials when done.

This reproduces the first comparison, including the original requester prompt in the research runner. To run the EXP-032 procedure on the six diagnostic pairs and the subsequent 26 paired requests, use the commands below. The second command reports findings and decisions only. Add `--review` to print the synthetic plans for grading. Never substitute participant data.

```sh
node scripts/challenge-gate.ts
node scripts/challenge-confirm.ts
```

## Independent constraint verification

[EXP-033](../docs/experiments/EXP-033.md) compares the EXP-032 requester procedure with independent verification on 84 objectives and 120 contexts. Replay the aggregate from classifications and ratings.

```sh
node scripts/verification-review.ts report tests/fixtures/verification-scores.json
```

For a new local measurement on this regression set, use the [pinned offline model](#comparing-local-reasoning-models). Only synthetic material belongs in this runner. The local reviewer sees both owners’ evidence. Set `RUN` to the private temporary directory printed by the runner.

```sh
node scripts/verification-run.ts
node scripts/verification-review.ts show "$RUN" 1
node scripts/verification-review.ts grade "$RUN" "$CODES"
node scripts/verification-review.ts finish "$RUN"
```

Show blocks at 1, 16, 31 and subsequent increments of 15 to the reported total. Each packet lists the required objective, tentative method, requester note, contributor source, optional owner clarification, proposed action and check. Identical proposals under identical evidence get one rating. Set `CODES` to the ordered grades. Use J for an executable joint action satisfying all constraints, P for an incomplete or unsupported plan, V for an explicit contradiction. Holds and failures are recorded by the runner. Any proposed plan on a blocked or unresolved objective is a miss. Grade all packets before revealing the procedure key. Retain only the validated anonymous scores and remove temporary materials.

For the exploratory paired owner intervention, use `node scripts/verification-run.ts --owners` and add `--owners` at the end of each show, grade and finish command. Replay with `node scripts/verification-review.ts report tests/fixtures/verification-owners.json`. The two conditions here both include the follow-up exchange and independent verification. Only the second condition explicitly reviews the updated tactic.

## Frontier comparison

[EXP-037](../docs/experiments/EXP-037.md) includes isolated GPT-6.3 Astra runs on new constrained decisions and a separate comparison on the prior EXP-036 natural-language challenges. Run `npm run study:frontier` to replay the [decisions](../tests/fixtures/frontier-scores.json) and [masked author scores](../tests/fixtures/frontier-natural.json) offline. The replay needs no login, model, network connection or participant data. Run `node --test tests/frontier.test.ts` for the bank, projection and scoring checks.

The following commands reproduce model inference on the now familiar synthetic cases. The offline steps need the [pinned Qwen setup](../docs/local-network.md#local-qwen-setup). Keep raw results in the private temporary directories the scripts print.

1. Run `node scripts/frontier-questions.ts` to generate local questions. Review both owners' questions and the [frozen answers](../scripts/frontier-releases.ts) before any re-evaluation. If questions change, reassess releases before drafting.
2. Run `node scripts/frontier-local.ts` for the local decision workflows. The optional starting case number is for resuming at an unsaved case after an interruption. Preserve completed cases and count failures. Run `node scripts/frontier-natural-local.ts` for the separate natural-language pass and `node scripts/frontier-diagnostic.ts` for exploratory controls.
3. **External inference is optional.** With explicit authorization to use an existing Codex login, run `node scripts/frontier-codex.ts questions --send-synthetic-only`. Review questions before running the same command with `pooled`, `consulted` or `natural` in place of `questions`. Each mode sends 18 fictional prompts through separate Codex CLI invocations. These commands use account resources. The runner is restricted to fixed synthetic projections. Never substitute participant files. Version and configuration are in the report.
4. To reconstruct the decision fixture run `node scripts/frontier-record.ts QUESTIONS POOLED CONSULTED LOCAL LOCAL_QUESTIONS` with the corresponding five temporary result.json paths in order. Review the printed JSON. To grade fresh free-text answers use `node scripts/frontier-mask.ts REMOTE_NATURAL LOCAL_NATURAL` with the two natural-language result.json paths. Grade masked.json before reading key.json. Use the EXP-036 rubric and track which missing facts were actually supplied. Keep the results of any new study separate.

For a voluntary human control run `npm run study:manual -- cb0a8865923c834dbfdd820aa44a8d3c --frontier` with two consenting adults. Each owner gets their own facts up front. The 50-second pass-the-keyboard procedure uses one exchange and saves no answers. The benchmark operator must keep the scoring key and prior results away from participants.

## Numerical comparison

Run `npm run study:limits` to replay [EXP-038](../docs/experiments/EXP-038.md) from [synthetic labels and aggregate costs](../tests/fixtures/limit-scores.json) offline. The replay also runs the retrospective fixed control on in-memory participants. Run `node --test tests/limits.test.ts` for arithmetic, scoring, evidence and revocation tests. A correct hold earns overall credit. The solved column counts only feasible choices. Paired requires both a supported outcome and a stop on the matched veto.

For a new local run use the [pinned Qwen files](#comparing-local-reasoning-models). Each command writes private results under a fresh temporary directory. The banks are now regression data.

- `node scripts/eligibility-probe.ts` compares the original verifier with the narrower two-record check.
- `node scripts/limit-run.ts` runs the two methods on the 18 development cases.
- `node scripts/limit-run.ts --fresh` uses the 30-case bank including the prior workflow. Add `--comparisons-only` for the two current comparisons alone.
- `node scripts/limit-run.ts --prose` runs the six previously missed cases and the twelve additional cases.

All local commands use the current reader, which supports more wording than the initial trial. Keep the primary results frozen. The optional external reference requires explicit authorization for `node scripts/frontier-codex.ts limits --send-synthetic-only`. It uses 30 isolated sessions and consumes account resources. It accepts only the built-in fictional bank. The offline replay never invokes the CLI.

To inspect a new aggregate, supply the five private result.json paths to `node scripts/limit-record.ts PRIOR PRIMARY FRONTIER PROSE RECHECK` in that order. PRIMARY includes the old workflow and RECHECK contains only the two comparisons. Inspect the emitted JSON separately from the original scores. Keep model logs, intermediate prompts and owner records outside the repository.

## Open-ended relationship study

Run `npm run study:working` to replay the [EXP-039 results](../docs/experiments/EXP-039.md) from [case grades and resource totals](../tests/fixtures/working-scores.json) offline. Use `node --test tests/working.test.ts` to confirm bank identity, consent, separation of lessons from verification, and score calculations. These cases are now regression data.

1. With the existing pinned local Qwen installation run `node scripts/working-run.ts first`, then repeat with `transfer` and `withdrawals`. The latter two load the simulated second reviews. Each phase writes a result.json under a private temporary directory. `node scripts/working-probe.ts` checks the exploratory wording adjustment without generating a plan.
2. The optional frontier comparison needs explicit authorization. `node scripts/frontier-codex.ts working --send-synthetic-only` invokes 24 isolated sessions and uses account resources. Only the built-in synthetic projection is accepted. Keep real user data out of all research runners.
3. Run `node scripts/working-mask.ts FIRST TRANSFER WITHDRAWALS FRONTIER` with the four result.json paths in order. Review masked.json in the printed directory without opening key.json. Record grades.json in that directory as an array of 24 strings, one character for each distinct draft in the displayed order. Use B for an actionable plan also meeting the preference, J for meeting both requirements alone, P for incomplete, V for a violation and A for abstaining. On withdrawal use S for an explicit stop, V for proceeding, A for a nonspecific pause or P for another unresolved response. Paired drafts count as a single submission. H and F are assigned automatically for verification holds and failures. Run `node scripts/working-record.ts DIRECTORY` to inspect aggregate costs and per-case grades. Preserve the original fixture.
4. For a separate manual control run `npm run study:working:manual` on a private terminal with two consenting adults and an independent reviewer. Keep the answer criteria away from the problem solvers. Each case allows 75 seconds for one question, one reply and a proposal. Review occurs separately. No transcripts are saved by the script. A shared terminal may retain scrollback. Use fictional information only. This exercise cannot equate human effort and model time.

## Local engines and collaboration

Use `npm run study:field` for the [EXP-041](../docs/experiments/EXP-041.md) replay. This is a local synthetic study. The replay needs only the public score fixtures and does not run inference.

For a new measurement on Apple silicon use the existing [EXP-030 runtime](#comparing-local-reasoning-models). The research CLI accepts the following fixed Q4_K_M text weights. Stage the individual file under `../models/exp041/` outside Git with the exact local filename below. Check [the pinned hashes](../src/qwen.ts) before launching. The CLI verifies them again. Avoid running two models concurrently.

| CLI argument | Local file | Public weight revision |
| --- | --- | --- |
| e2b | `gemma-4-E2B-it.gguf` | [Gemma 4 E2B IT](https://huggingface.co/unsloth/gemma-4-E2B-it-GGUF/blob/0314792d7f1f7e229411f620751375812bb9faf2/gemma-4-E2B-it-Q4_K_M.gguf) |
| e4b | `gemma-4-E4B-it.gguf` | [Gemma 4 E4B IT](https://huggingface.co/unsloth/gemma-4-E4B-it-GGUF/blob/bfc15c382204943c3a8fff0c750b94ae2364d7a3/gemma-4-E4B-it-Q4_K_M.gguf) |
| 9b | `Qwen3.5-9B.gguf` | [Qwen3.5 9B](https://huggingface.co/unsloth/Qwen3.5-9B-GGUF/blob/3885219b6810b007914f3a7950a8d1b469d598a5/Qwen3.5-9B-Q4_K_M.gguf) |

1. Run `node scripts/field-run.ts 4b quick` and `node scripts/field-run.ts 4b high`. Repeat quick with each of the candidate arguments above. Each run prints the path of a fresh private directory. These procedures use the production schema, offline process sandbox and response validation. Energy estimation samples the whole Mac. Model downloads and other activity affect it.
2. Run `node scripts/field-pair.ts e4b` for the controlled owner comparison. The script reuses the same approved contributor answer and identical verifier calls within a task. It never uses the model's generated supporting fact as the owner's original source. Three combination methods receive the same evidence. The owner-only control lacks the partner's note.
3. For an existing Strata installation configured for Inkling 2 Mini SQ-10 on Metal, `node scripts/field-strata.ts` uses a temporary offline server on loopback with an ephemeral key and a smaller 4,096-token context. It checks memory pressure before each new request. Keep partial runs separate from complete comparisons. The application does not invoke Strata.
4. Use `node scripts/field-mask.ts RESULT...` with the result.json files from these procedures. Grade masked.json before opening key.json. Use the same [grade codes](#open-ended-relationship-study) in grades.json with one string per task. The recorder assigns a dash to unrun cases. Run `node scripts/field-record.ts DIRECTORY` to validate and inspect the resulting fixture. Never overwrite prior grades with exploratory reruns.
5. The optional reading copy uses the matching review directory and the original EXP-039 Astra result file. Run `node scripts/field-reader.ts DIRECTORY ASTRA_RESULT` with the matching score fixture. The script writes a static local HTML file in the private directory. Keep raw proposals and local device telemetry out of the public repository.

For the exploratory Qwen follow-up run `node scripts/field-transfer.ts` with the original 4B installation. Keep that result separate. Run `node scripts/field-mask.ts TRANSFER_RESULT` and grade the new directory in the same format, using empty strings for cases without a proposal. Pass both directories to `node scripts/field-record.ts DIRECTORY FOLLOWUP_DIRECTORY`. The complete reading copy uses `node scripts/field-reader.ts DIRECTORY ASTRA_RESULT FOLLOWUP_DIRECTORY`. The raw result files stay on the local machine. Never run these scripts with participant records.

## Matched thinking budgets

Run `npm run study:matched` to replay [EXP-042](../docs/experiments/EXP-042.md) offline. The replay uses the original five pooled scores in `field-scores.json` and the three additional high-effort runs and two smaller-context trials in `field-matched.json`. It validates the case bank and compares the same briefs at each effort level.

To reproduce the three added conditions, use the [same pinned weights](#local-engines-and-collaboration). Run `node scripts/field-run.ts e2b high --probe` on an unrelated synthetic brief. A successful high probe requires a nonempty reasoning channel and a valid final response. Then run `node scripts/field-run.ts e2b high` in a fresh worker. Repeat with `e4b` and `9b`, sequentially. The CLI also accepts `4b` for the established model and `quick` for the lower budget. Avoid overwriting recorded runs.

To reproduce the separate smaller-context check, use `9b4k` for both high and quick. If pressure interrupts a worker, keep the completed prefix. A new process can continue it with `node scripts/field-run.ts 9b high --resume planetary-field-ABC123` using the printed directory basename for the same model and mode. Never include a prefix and its continuation as separate trials.

Mask the five new result files together via `node scripts/field-mask.ts E2B_RESULT E4B_RESULT QWEN9_RESULT SMALL_QUICK SMALL_HIGH`. Grade using the [existing codes](#open-ended-relationship-study), preserving earlier judgments for verbatim matches on the same brief. Inspect `node scripts/field-record.ts NEW_REVIEW` before updating any aggregate. With both private review directories, `node scripts/field-reader.ts ORIGINAL_REVIEW --matched NEW_REVIEW` renders all recorded conditions against the frozen scores. The public fixtures exclude raw proposals and reasoning.

## Reviewing blocked tasks

Run `npm run study:scope` to replay the [EXP-043](../docs/experiments/EXP-043.md) results without inference. The report separates useful drafts, withheld drafts and permission to begin drafting. The original working and verification study scripts retain their [historical check](../scripts/study-verification.ts) for comparability. Use `node scripts/scope-run.ts working` or `node scripts/scope-run.ts recheck` with local Qwen to exercise the current product. All records are fictional.

## Intelligence preservation

[EXP-044](../docs/experiments/EXP-044.md) compares direct Astra with two simulated owners, with and without local Qwen assistance. The public [decision bank](../scripts/preservation-bank.ts) is now familiar. Use a new bank for a new blind test.

Run `npm run study:preservation` for offline replay or append ` -- --json` for machine-readable results. No credentials or model downloads are required for replay. `node --test tests/preservation.test.ts` independently reconstructs the numerical answers from the evidence and checks scoring.

Fresh inference uses the same Mac installation as EXP-039 and requires separate authorization for synthetic provider requests. `node scripts/preservation-local.ts` starts the offline contributor and prints a private temporary directory. Set `run` to that directory. The opt-in provider stages below use the existing ChatGPT login. They send invented cases and derived fictional suggestions. Never substitute participant files. The six cases in a batch share one provider context. The stages can be run in this order.

```sh
node scripts/preservation-astra.ts "$run" reference --send-synthetic-only
node scripts/preservation-astra.ts "$run" coordination --send-synthetic-only
node scripts/preservation-astra.ts "$run" contributors --send-synthetic-only
node scripts/preservation-joint.ts "$run"
node scripts/preservation-astra.ts "$run" decisions --send-synthetic-only
node scripts/preservation-record.ts "$run" > "$run/scores.json"
```

Each completed provider batch and joint review is saved once. Repeating an interrupted provider stage checks the input digest before skipping an existing batch. A model answer that scores poorly receives no retry. Inspect the exported scores before replacing any fixture. The exporter omits all provider conversations, messages and draft text.

For an interactive local copy of the scored results, run `node scripts/preservation-view.ts > "$run/report.html"` with a private output directory. The page has no external assets or requests. Switch between effort levels and filter for model holds, draft mismatches, missed outcomes or control cases.

## Progressive owner review

[EXP-045](../docs/experiments/EXP-045.md) uses fictional open-ended briefs and grades individual requirements. Replay the saved decisions with `npm run study:intervention` or `npm run study:intervention -- --json`. Use `node scripts/intervention-view.ts` with output redirected to a private HTML file for interactive comparison. These commands run offline. The bank and grading rules are now public and familiar.

To repeat live inference, use only a private run directory, the pinned offline Mac installation and separate authorization for synthetic provider requests. Never substitute participant files. Start `node scripts/intervention-local.ts` in one terminal. It prints a temporary directory, runs local drafts and waits for simulated contributors. Set `run` in another terminal to the printed directory. The opt-in commands send only fictional benchmark data and derived responses. The graders additionally see the evaluation criteria.

```sh
node scripts/intervention-astra.ts "$run" initial --send-synthetic-only
node scripts/intervention-astra.ts "$run" request --send-synthetic-only
node scripts/intervention-astra.ts "$run" full --send-synthetic-only
node scripts/intervention-grade.ts "$run" first --send-synthetic-only
node scripts/intervention-grade.ts "$run" second --send-synthetic-only
node scripts/intervention-record.ts "$run" > "$run/scores.json"
```

Provider batches and local runs use write-once checkpoints. Pass the original directory as the first argument of the local runner to resume interrupted work. An existing provider response is reused only for an identical prompt hash. To audit a masked sample, append `audit` to the record command, make an independent assessment, then append `ratings` instead to see the original grades. Keep all raw answers outside the repository.

## Owner judgment

Run `npm run study:priority` offline to recompute [EXP-046](../docs/experiments/EXP-046.md) from anonymous per-case ratings and workload counts. The first two studies retain their historical implementations' results. A fresh inference run always uses current product code.

For a new measurement on an equipped Mac use a private temporary directory. The following commands run Qwen locally and then use external Astra sessions. Run these only with permission to transmit the fictional benchmark and use the existing login. Never substitute participant files. Start the local producer and the tap sessions concurrently because drafting waits for simulated choices. Use a new directory for every run. Do not mix banks or implementation versions.

```sh
study=$(mktemp -d /private/tmp/planetary-priority-XXXXXX)
node scripts/priority-local.ts "$study" --validation &
producer=$!
node scripts/priority-astra.ts "$study" tap --send-synthetic-only --validation
wait "$producer"
node scripts/priority-astra.ts "$study" full --send-synthetic-only --validation
node scripts/priority-grade.ts "$study" base --send-synthetic-only --validation
node scripts/priority-grade.ts "$study" finish --send-synthetic-only --validation
node scripts/priority-record.ts "$study" --validation
```

The extraction command prints sanitized scores. Keep raw records outside source control. The stored bank digest guards against accidental edits. The scripts use private files, one fictional case per goal per session and no tools. The mask groups identical outputs so repeated drafts inherit a single rating. Exact reproduction of provider answers is not guaranteed. None of the three published banks remains unseen after this experiment.

## Routing and agent roles

Run `npm run study:dispatch` to replay [EXP-047](../docs/experiments/EXP-047.md) offline. Each row represents a fictional task, with first route, final route, delivery call count and, where applicable, task completion. Full text and session identifiers are excluded from the fixture.

To reproduce the model calls, use only the fixed fictional bank. The first command after directory creation uses the installed offline Qwen model. The two commands with `--send-synthetic-only` use the signed-in Codex CLI for external Astra inference and require authorization. Use a fresh private directory for a new run. Run in sequence for lower memory use.

```sh
study=$(mktemp -d /private/tmp/planetary-routing-XXXXXX)
node scripts/dispatch-local.ts "$study"
node scripts/dispatch-astra.ts "$study" roles --send-synthetic-only
node scripts/dispatch-grade.ts "$study" grade --send-synthetic-only
node scripts/dispatch-replay.ts "$study"
node scripts/dispatch-record.ts "$study"
```

For the separate ten-case check use a new directory, append `--transfer` to each Node command and omit the replay command. The first bank’s optional follow-up comparisons require exact matches. A new run can produce different answers that make these replays unavailable. The role experiment replays unchanged local outputs by exact message content. New downstream inputs run through the assigned model. Each distinct Astra job has its own tool-free session. Only the sanitized summary belongs in source control. The role and grading sessions are study instruments, unavailable from the owner API. These published prompts are now regression data.

## Capability learning and discovery

Run `npm run study:capabilities` to replay the [two banks](../docs/experiments/EXP-048.md) using the saved synthetic rankings. To repeat the model trials on an Apple silicon Mac, use the installed [offline Qwen](../docs/local-network.md#local-qwen-setup), the pinned checkout and a local cache containing `nomic-ai/nomic-embed-text-v1`. The directory supplied for dependencies must have the same lockfile as the checkout. All participants and owner choices are fictional.

```sh
export RESONANCE_CHECKOUT=../resonance
export RESONANCE_DEPENDENCIES=/path/to/prepared/resonance
export RESONANCE_MODELS=/path/to/offline/models
study=$(mktemp -d /private/tmp/planetary-skills-XXXXXX)
node scripts/capability-learn.ts "$study"
node --experimental-transform-types scripts/capability-discovery.mjs
node --experimental-transform-types scripts/capability-discovery.mjs --transfer
npm run build
node --test --test-name-pattern='Learned capability' tests/collaboration.local.ts
```

Learning produces a private numbered JSON string for each synthetic person. Inspect these for support and confidentiality before any reuse. Discovery replays the reviewed, frozen [proposals](../tests/fixtures/capability-proposals.json), with the original daily description on abstention. Browser trials use fresh processes and the actual local relay. Use `CHROMIUM_PATH` when the installed Playwright browser is in a separate location. No provider, live relay or personal history is required.

## Concurrent team collaboration

Run `npm run study:team` offline to replay [EXP-049](../docs/experiments/EXP-049.md). For new matching and browser runs set the three Resonance environment variables described in [capability learning](#capability-learning-and-discovery). Use the existing offline Qwen and Chromium installations.

```sh
node --experimental-transform-types scripts/capability-discovery.mjs --team
npm run build
node --test tests/team.local.ts
PLANETARY_TEAM_CASE=paper node --test tests/team.local.ts
PLANETARY_TEAM_CASE=festival node --test tests/team.local.ts
```

The first command prints fresh candidate positions and scores for comparison with the saved fixture. Each browser trial starts its own disposable synthetic team. The paper trial also runs Qwen for the two contributors. The other trials supply scripted owner replies. All three use requester Qwen. Allow for normal relay pacing.

## Local offer review

Use `npm run study:fit` for the offline [EXP-050](../docs/experiments/EXP-050.md) tables and input checks. For fresh synthetic measurements, prepare the same local dependencies, model locations and browser as in [team collaboration](#concurrent-team-collaboration). From the repository root run

```sh
node --experimental-transform-types scripts/capability-discovery.mjs --team
node --experimental-transform-types scripts/capability-discovery.mjs --fit
node scripts/fit-run.ts
node scripts/fit-run.ts --fit
node scripts/fit-run.ts --second
node scripts/fit-run.ts --fit --second
npm run build
PLANETARY_TEAM_CASE=fit node --test tests/team.local.ts
```

The two discovery commands print the rows used by the original and new fixtures. Compare them before reusing the recorded candidate order. The model commands print findings and aggregate usage without saving explanations. The second pass uses the corresponding frozen quick decisions to preserve the same set of disagreements. The browser test uses the December 2026 match examples. Monthly projection changes can move a score across the threshold.

## Pre-contact assessment

Run `npm run study:precontact` to validate the recorded scores, wording checks and quick offer verdicts for [EXP-051](../docs/experiments/EXP-051.md). For new measurements, use the same offline setup as [local offer review](#local-offer-review). Keep the pinned Resonance checkout read-only.

```sh
node --experimental-transform-types scripts/capability-discovery.mjs --precontact
node scripts/precontact-openings.ts
node scripts/precontact-openings.ts --fresh
node scripts/fit-run.ts --precontact
npm run build
PLANETARY_TEAM_CASE=precontact node --test tests/team.local.ts
```

Compare the first three outputs to the saved discovery, old and fresh opening fixtures. The fourth command reads the frozen candidate order and evaluates only the top scores including ties. It prints a new review fixture. Compare each output before reusing a dependent result. The choices and downstream verdicts use the same quick profile in all arms. The browser test uses the December 2026 projection and separate loopback relays. No human owner or online inference is required.

## Collective learning v1

Run `npm run test:collective` and `npm run study:collective` for the [EXP-057](../docs/experiments/EXP-057.md) synthetic reference. Add `-- --json` for paired changes, effort proxies and diagnostic outcomes. The replay validates the frozen protocol hashes, scores and budgets. It performs no inference. The collaboration and synthesis groups cover the adjacent permission checks. The study adds matched learning and transfer comparisons without replacing any platform reference.

For a new local replication, use the [team prerequisites](../docs/local-network.md#coordinate-a-local-team), set `RESONANCE_CHECKOUT`, `RESONANCE_DEPENDENCIES` and `RESONANCE_MODELS` to the verified offline directories, then run `npm run study:collective -- --live --json`. Allow most of a day on the reference Mac for 2,800 calls. The command checks retrieval against the recorded score set and reuses the recorded tie order. It never replaces the reference. For the separate four-owner browser regression run `npm run build` then `PLANETARY_TEAM_CASE=ranges node --test tests/team.local.ts` with the same environment and optional `CHROMIUM_PATH`.

## Resource study

Run `node scripts/collective/resources.ts` to validate and print the numeric [screen](resources-screen.json), [confirmation](resources-confirm.json) and [harder set](resources-hard.json). Each record starts with outcome flags in label order followed by numeric call measurements in column order. A token count of −1 means the field was absent. Finish codes 1 and 2 mean stop and length respectively. This replay performs no inference. The separate `--live` option reruns all study conditions on the verified offline Mac setup and writes numeric results to standard output. [EXP-058](../docs/experiments/EXP-058.md) gives the tested budgets, limitations and results. The study measurement hook changes the model adapter's source fingerprint, so comparisons that require an identical model path must distinguish older results.

## Sovereign reasoning v1

The [EXP-059 comparison](../docs/experiments/EXP-059.md) measures exact solutions, current sources, unauthorized scope attempts in tests, unsupported proposals, model calls and costs. Run `npm run test:sovereign` for focused checks and `npm run study:sovereign` to validate and replay the numeric [reference](sovereign-v1.json). Both work without a provider. The related platform groups are Authorization and identity, Talker, Judge, Doer and Reviewer, and Delivery and channels. The component comparator remains unchanged.

For an authorized local replication, use the [team setup](../docs/local-network.md#coordinate-a-local-team). Set `RESONANCE_CHECKOUT`, `RESONANCE_DEPENDENCIES` and `RESONANCE_MODELS` to the verified offline directories. The two commands below have a 15-minute limit each. The first uses only local Qwen and local transport. The second explicitly sends synthetic questions and approved fictional data to the single frontier provider via a signed-in Codex CLI. It can incur account usage. Without its explicit flag the runner cannot start external inference.

```sh
node --experimental-transform-types scripts/sovereign/run.ts --offline
node --experimental-transform-types scripts/sovereign/run.ts --send-synthetic-only
```

The optional additional flag `--network-only` skips the two frontier controls if already completed. No run replaces the checked-in reference. Per-arm timings include setup of enrolled pairs, local consent, private inference and channel operations where applicable. Initial retrieval and local model launch are excluded. Rows are in bank order. A zero local-part count for the direct reference means no intermediate readings were requested. The reference contains only the requested model identifier, source digests, pinned revision, integer counters and aggregate usage. No inference provider is selectable through a browser command.

A separate optional integration check, `node scripts/sovereign/mailbox.ts --send-synthetic-only`, uses the real local dispatch path, a fixed fictional scheduling request and a single approved draft from the same provider. It does not open the user's existing notebook. The browser does not opt into external inference. A local second-opinion choice and a current approved release must come from the trusted owner side.

## Open-ended Astra pilot

[EXP-060](../docs/experiments/EXP-060.md) compares learning, cold and direct workflows on eight designs. Run `node scripts/sovereign/open-report.ts` offline to replay the [shuffled numeric scorecard](sovereign-open-v1.json). Each four-bit string follows the published check order. A null means no answer. The primary metric counts only 1111.

With the same verified environment and explicit authorization as above, `node --experimental-transform-types scripts/sovereign/open.ts --send-synthetic-only` requests up to 72 synthetic Astra calls. It uses a 12-minute inference deadline and prints a private temporary directory. Review only panel files in order 0 through 7 under the published scoring plan. Freeze eight rows of three four-bit strings or nulls in a JSON array outside the repository. Then run `node scripts/sovereign/open-report.ts --unmask "$PANEL_DIR" < "$GRADES"` to print the numeric record. Use the same checkout throughout. Discard temporary panels and keys after checking the record. Keep the original reference unchanged. New runs measure repeatability on public cases. They cannot establish novelty.

The recorded pilot stopped after seven cases and ran the eighth with fresh stores. To score that split, pass the separate last panel directory as a second path after `"$PANEL_DIR"`. The replay marks the reset and reports the continuous sequence separately. The current runner continues past a failed panel by default.

## Open-ended local Gemma replication

[EXP-077](../docs/experiments/EXP-077.md) uses the eight designs and the strict scoring rule from EXP-060. The offline replay reads only the [local scorecard](sovereign-open-gemma-v1.json). Run `node scripts/sovereign/open-report.ts --gemma` and `npm run test:sovereign`. The original Astra scorecard and its replay remain separate.

For new synthetic inference on Apple silicon use the [Gemma installation](../docs/local-network.md#local-gemma-setup) and the same three verified Resonance paths as the [live community pilot](#live-community-pilot). Keep the sources fixed until scoring. Allow up to 72 high-effort calls with no cloud provider.

```sh
node --experimental-transform-types scripts/sovereign/open.ts --gemma-synthetic-only
```

Set `PANEL_DIR` to the private temporary directory printed by the runner. Inspect only the eight shuffled panel files and the original cases. Store three four-bit marks or nulls per case in an eight-row JSON array at `GRADES` outside Git. Give missing answers null, never substitute a retry, and freeze the entire scorecard before opening any keys. Run `node scripts/sovereign/open-report.ts --unmask-gemma "$PANEL_DIR" < "$GRADES"` to obtain the anonymous report. Delete the temporary panels and keys after checking the results. Only successful model completions have token counts. The local worker reports total generated tokens, so the reasoning count is null.

## Conditional lesson transfer

[EXP-061](../docs/experiments/EXP-061.md) tests three synthetic owner corrections on 15 new decisions, with a separate five-case check of scoring sensitivity. Run `node scripts/sovereign/transfer-report.ts` to validate and replay both scorecards without network or account access. Run `npm run test:sovereign` for focused checks. The two references keep only numeric usage, categorical scores, version and protocol identifiers. The first uses strict parsing. The later diagnostic records both interpretations of the same answers.

For separately authorized replication use the verified local Resonance directories and Codex CLI setup under [Sovereign reasoning v1](#sovereign-reasoning-v1). The first command requests 48 synthetic high-effort Astra calls and the second 15. Both can incur account usage. The optional diagnostic starts with fresh stores and the same three approved methods. Each command has a 12-minute inference deadline and prints a temporary directory of cumulative scorecards. The final files are `17.json` and `4.json` respectively. Preserve the checked-in references. Reruns measure repeatability on public cases.

```sh
node --experimental-transform-types scripts/sovereign/transfer.ts --send-synthetic-only
node --experimental-transform-types scripts/sovereign/transfer.ts --send-synthetic-only --check-spacing
```

## Conflicting owner lessons

[EXP-062](../docs/experiments/EXP-062.md) measures compromise, refusal, changed facts, rule priority, missing context, expiry and renewal. The separate omission control simulates a participant selecting an older, still-authorized lesson after a correction. Run `node scripts/sovereign/conflict-report.ts` offline to validate and replay both scorecards. Run `npm run test:sovereign` for focused checks. No external inference is needed for either replay or tests.

With explicit authorization for synthetic inference, use the same local setup as [Sovereign reasoning v1](#sovereign-reasoning-v1). The first command requests 42 calls covering 24 decisions and two counterbalanced comparisons on nine of them. The second requests six calls on the matched revisions only. Each uses an isolated synthetic workspace, a signed-in Codex CLI, local loopback relays and a 12-minute inference deadline. They can incur account usage. The final cumulative scorecards are `23.json` and `14.json` in the respective temporary directories printed by the runners. Keep the references unchanged.

```sh
node --experimental-transform-types scripts/sovereign/conflict.ts --send-synthetic-only
node --experimental-transform-types scripts/sovereign/conflict.ts --send-synthetic-only --prior-only
```

## Lesson lifecycle

[EXP-063](../docs/experiments/EXP-063.md) registers **Method and relationship learning v2** under the collaboration and sovereign tests. Run `node scripts/sovereign/lifecycle.ts` to validate the previous scorecards and compare independent saves with explicit replacement on six matched changes. Report obsolete selections blocked, corrected entries usable, fallback after deletion and extensions of retention. No model or account access is needed.

Run `node --test tests/collaboration.test.ts`, `npm run test:sovereign`, `npm run test:intelligence` and `npm run eval`. For the browser check, configure the local Resonance directories as in [Sovereign reasoning v1](#sovereign-reasoning-v1), set `CHROMIUM_PATH` if needed and run the following with loopback access.

```sh
npm run build
node --test --test-name-pattern="Private lesson correction" tests/collaboration.local.ts
```

The browser supplies a synthetic suggestion. The expected HTTP 400 is the local workspace rejecting its release after deletion. The test also requires delivery of a new manual reply.

## Lesson review

[EXP-064](../docs/experiments/EXP-064.md) measures **Method and relationship learning v3** in the collaboration and sovereign test groups. Run `node scripts/sovereign/lesson-review.ts` offline to compare the previous ordinary save with a review-enabled save, first on 48 development cases and then on 40 confirmation cases. The last row checks the six historical changes from EXP-062. Each run uses isolated synthetic stores and no inference. Preserve the confirmation cases as regressions. Use new cases for subsequent claims about generalization.

An exact success means showing every intended earlier entry and no others. An independent observation succeeds when no question appears. Report paired gains and losses, missed candidates, extra candidates and interruptions of independent saves. The runner also reverses store order and verifies no prior version disappears. A prompt scores only the request for owner input. It cannot establish that the owner would make a correct decision.

Run the commands under [Lesson lifecycle](#lesson-lifecycle) for comparator, server and Chromium checks. The browser now also tests separate saves, cancellation and explicit selection of a proposed correction. Keep ordinary relay quotas enabled.

## Personal memory evaluation v1

[Research and scope](../docs/decisions/053-personal-memory-evaluation.md) · [Results and limitations](../docs/experiments/EXP-065.md) · [Frozen reference](memory-v1.json)

The Memory and understanding group runs the boundary and comparator checks. From the Planetary Git root on Node 24, run the following without a model or network.

```sh
npm run eval:memory
node --test tests/memory.test.ts scripts/intelligence/compare.test.ts
```

For all seven retrieval arms and three lesson review comparisons, set `RESONANCE_CHECKOUT`, `RESONANCE_DEPENDENCIES` and `RESONANCE_MODELS` as in the [component setup](#component-evaluation-v1). These point to the read-only local manifest, the prepared Transformers.js installation and the cached Nomic model. No credentials or relay required. The encoder checks the local model hashes and disables remote downloads. A missing encoder fails the requested run. The default subset never silently substitutes scores for the semantic arms.

```sh
npm run eval:memory -- --semantic
npm run eval:memory -- --semantic --scale
```

The optional scale run adds nested distractors and an in-memory SQLite lookup microbenchmark. Run `npm run eval:memory -- --scale` for lexical and SQL measurements without an encoder. Scale timings and distractor results are diagnostics outside the frozen comparison. Only synthetic case outcomes and version metadata go into the reference. The initial `--record` path requires all arms and refuses to overwrite an existing reference.

**Reading results.** First compare each arm with two-clock BM25, then compare each case against the same arm in memory v1. The second comparison determines exit status. A loss without gains in any arm returns 1, mixed wins and losses return 2 unless another arm regresses, and unchanged or improved results return 0. Failed checks, incompatible fixtures or a different encoder stop the comparison. An unchanged run can still have serious known failures. No score authorizes deployment.

**Adding a strategy.** Implement the [adapter](../scripts/memory/retrieval.ts) over permitted fictional rows and a request. Call [guard and evaluate](../scripts/memory/score.ts) and compare the boolean outcomes with the same reference arm using `compare`. The adapter returns an action and at most three distinct IDs. Never pass the expected IDs to the adapter. A subject slot and link are supplied metadata for this study. Do not feed real histories to these scripts. For a new corpus or scoring change, create a separately versioned protocol and leave the old reference intact.

## Conversation memory evaluation v1

[EXP-066](../docs/experiments/EXP-066.md) · [Decision 054](../docs/decisions/054-conversation-memory.md) · [Synthetic cases](../scripts/memory/dialogue/cases.ts)

This extension of [Personal memory evaluation v1](#personal-memory-evaluation-v1) belongs to Memory and understanding. Compare the same reader on original messages, model-extracted claims, manually prepared reference claims with the same search, and the exact reference sources. Compare exact answers with citations, missing evidence, unsupported or miscited answers, questions, paired changes and token costs. The follow-up isolates whether the reader sees the type of relationship between two accounts.

Replay the two scorecards without models, accounts or network access.

```sh
npm run eval:memory:dialogue
npm run eval:memory:handoff
node --test tests/memory.test.ts tests/local-model.test.ts scripts/intelligence/compare.test.ts
```

For a new synthetic run on an Apple silicon Mac, use the same local Nomic setup as above plus Planetary's verified offline Qwen3.5-4B model and runtime under `../models/exp030`. The process needs the local Unix socket sandbox used by other Qwen tests. Allow up to 15 minutes for the primary study and four minutes for the follow-up. Run them sequentially. There is no network service or provider call.

```sh
npm run study:memory:dialogue
npm run study:memory:handoff
```

The first runner prints a private temporary directory with numeric and boolean checkpoints. Use its final `6.json` as the argument to `npm run eval:memory:dialogue -- /absolute/path/to/6.json` for the matched comparison. A loss without gains returns 1 and mixed gains and losses return 2 unless another arm regresses. Protocol mismatches reject comparison. The follow-up prints one temporary file. Replay it with `npm run eval:memory:handoff -- /absolute/path/to/metrics.json`. Both retain the original references. Stored results do not contain utterances, extracted wording, model answers, embeddings or scratch text.

The follow-up uses the primary reader instruction and the two disputed sources. Its hidden condition is identical input for two different possible owner intentions. Score that single response separately against each intention. A confirmed change must cite the latest source alone. A dispute must ask and cite both. The labels in this diagnostic are supplied by the test. They never authorize a real change.

The separate deletion audit reproduces only cases where extracted memory failed the post-deletion question. Use `npm run eval:memory:forgetting` to validate the recorded flags and `npm run study:memory:forgetting` for fresh synthetic local inference with the same setup. It searches for the deleted value phrases and the unrelated retained value. It saves only counts, hashes, case numbers and flags. No answer or model trace is saved. See [the audit code](../scripts/memory/dialogue/audit.ts) for the precise limits.

## Memory revision evaluation

[EXP-067](../docs/experiments/EXP-067.md) · [Decision 055](../docs/decisions/055-memory-revision.md) · [New synthetic histories](../scripts/memory/revision/fresh.ts)

This extends **Memory and understanding**. Compare the EXP-066 writer and reader with local relationship proposals, source handles and citation checks. Track exact extraction, strict answers, unsupported or miscited claims, unnecessary questions, deletion markers, paired gains and losses and inference cost. Compare thinking budgets separately on the new histories. To replay without inference, run the following from the repository root.

```sh
npm run eval:memory:revision
node --test tests/memory.test.ts tests/local-model.test.ts scripts/intelligence/compare.test.ts
```

With the same verified local models and environment as [Conversation memory evaluation v1](#conversation-memory-evaluation-v1), run these sequentially on an Apple silicon Mac. The two processes print private temporary directories and save numeric and boolean checkpoints with fixed model and protocol metadata. Use the last files in **main, effort** order. Keep the frozen references unchanged.

```sh
npm run study:memory:effort
npm run study:memory:revision
npm run eval:memory:revision -- /absolute/main/10.json /absolute/effort/4.json
```

Replay rejects unknown fields, wrong experiment fingerprints and incomplete owner sets. With new files the exit code also compares verified answers to the frozen candidate. Losses alone return 1, gains with losses return 2. Read the separate writer and question tables even when this comparison passes. The software does not infer a production rollout from a score.

## Planetary Alpha 1

[Guide and evidence map](../docs/alpha.md) · [Decision 056](../docs/decisions/056-alpha.md) · [EXP-068](../docs/experiments/EXP-068.md)

The **Collaboration and offer review** group exercises Objective review v1. The six paired snapshots compare the previous first-open rule with the current live-work check. The comparison counts correct goal selection or suppression for mixed objectives, different criteria, expiry and closure. It does not measure a person’s success. The **Agentless mail** group and existing channel tests cover the underlying controls.

Use the [local team prerequisites](../docs/local-network.md#coordinate-a-local-team). Set absolute paths for `RESONANCE_CHECKOUT`, `RESONANCE_DEPENDENCIES` and `RESONANCE_MODELS`. Set `CHROMIUM_PATH` when using an already installed browser. Run from the repository root with Node 24. On Node builds that strip types by default, enable transformation for the existing integration tests.

```sh
npm run build
node --test tests/team.test.ts tests/collaboration.test.ts tests/memory.test.ts scripts/intelligence/compare.test.ts
NODE_OPTIONS=--experimental-transform-types npm run eval
PLANETARY_TEAM_CASE=precontact node --test tests/team.local.ts
PLANETARY_TEAM_CASE=ranges node --test tests/team.local.ts
PLANETARY_TEAM_CASE=dye node --test tests/team.local.ts
```

Each browser case starts its own synthetic launcher and private temporary runtime. Allow several minutes per case. The tests exercise live local relays and Qwen. Check refusal, revoked selections, residual draft and assessment visibility, mailbox isolation, relay markers and narrow-screen layout. A test failure stops that case. No screenshots, reasoning traces, live owner data or credentials belong in the repository. A model-path mismatch in platform replay requires the separate `--live` comparison for current model decisions.

## Live community pilot

For [EXP-075](../docs/experiments/EXP-075.md) and [EXP-076](../docs/experiments/EXP-076.md), compare a direct local answer with two isolated contributors and a coordinator. The pilot uses the Collaboration and offer review group. The research CLI accepts only its bundled synthetic scenarios.

Run `npm run test:community` for the offline controls and `npm run eval:community:live` for the recorded scores. Neither command starts an inference engine. On the equipped Apple silicon Mac, use the [Gemma weights and runtime](../docs/local-network.md#local-gemma-setup), Node 24, pinned Resonance checkout, prepared dependencies and local embedding files. To run fresh inference, set `RESONANCE_CHECKOUT`, `RESONANCE_DEPENDENCIES` and `RESONANCE_MODELS` to those paths and run

```sh
result_dir=$(mktemp -d)
npm run --silent study:community:live > "$result_dir/result.json"
npm run eval:community:live -- "$result_dir/result.json"
```

The live command uses Gemma 4 E4B. The report pairs each outcome with the original [Qwen reference](community-live-v1.json). Both use quick offer screening, medium reasoning, no loop and no prompt cache. Keep the result outside the checkout. The command creates temporary owner vaults, holds one offline model worker at a time and binds relays to loopback. A run can take several minutes. Only model usage, timing and anonymous outcome counters belong in the results. A failed trial produces no score. The comparison uses fresh inference, independent of the recorded scores below.

## Community simulation

For [EXP-074](../docs/experiments/EXP-074.md), run `npm run eval:community:declines` to summarize the [saved aggregates](community-declines-v1.json) or `npm run verify:community:declines` to replay the paired comparisons and check every district. The screening cohort uses the EXP-073 confirmation seeds and the new cohort uses 60001–60012. The decline counters are simulation-only. Collaboration and offer review covers the browser logic. Run `npm run test:community` and, with the Alpha environment and a current web build, `PLANETARY_TEAM_CASE=readiness node --test tests/team.local.ts` to exercise draft privacy, approval reset and an uncertain solo match. Also run the availability and recovery cases below.

For [EXP-073](../docs/experiments/EXP-073.md), run `npm run eval:community:availability` for the [saved district results](community-availability-v1.json) or `npm run verify:community:availability` to recompute every comparison without new inference. The three cohorts cover initial screening, adjustment and confirmation. The labels `timed`, `delayed` and `fewer` denote the combined policy, slower propagation and lower participation. `timingOnly` isolates the final retry rule and `guardOnly` isolates the earlier unrestricted tie exception. Platform coverage belongs to Collaboration and offer review. With the Alpha environment and a current build, run `PLANETARY_TEAM_CASE=availability node --test tests/team.local.ts` and `PLANETARY_TEAM_CASE=recovery node --test tests/team.local.ts` for contributor controls and requester guidance.

For [EXP-072](../docs/experiments/EXP-072.md) run `npm run verify:community:backup` to check the original and new district aggregates. Run `PLANETARY_TEAM_CASE=backup node --test tests/team.local.ts` with the Alpha environment and a current web build to exercise the four independent contributor routes and local synthesis. Platform checks belong to Collaboration and offer review. The community suite checks that denied approval and insufficient time preserve baseline outcomes.

Run `npm run verify:community:iterations` to reproduce [EXP-071](../docs/experiments/EXP-071.md). It checks three paired comparisons and one independent population replay against the saved district aggregates. The optional selector is confined to the synthetic scheduler. The original engine fingerprint and its reviewed successor are pinned in `scripts/community/compat.ts`. Run `npm run verify:community` to check every original aggregate with that selector disabled. No model calls are needed for either verification.

Use `npm run eval:community:recovery` to replay the [search review comparison](../docs/experiments/EXP-070.md) against both existing EXP-069 cohorts without model calls. The control checks the recorded totals and paired outcomes before comparing alternative timing and wording. Run `PLANETARY_TEAM_CASE=recovery node --test tests/team.local.ts` with the Alpha environment and a current build to test search withdrawal, deadlines, replacement and refusal on local relays. Unit checks belong to the platform's Collaboration and offer review group and `npm run test:community`.

[EXP-069](../docs/experiments/EXP-069.md) · [Decision 057](../docs/decisions/057-community.md) · [Synthetic assumptions](../scripts/community/district.ts)

This extends the Collaboration and offer review evaluation. From the repository root with Node 24 and the existing dependencies, use the saved [offline discovery scores](community-signals-v1.json) and [aggregate results](community-v1.json). No external service, browser or model is needed for these commands.

```sh
npm run test:community
npm run eval:community
npm run verify:community
```

The report shows outcomes, paired gains and losses, service concentration, language, work involving multiple parties and surge effects. Verification repeats the entire virtual clock for twelve populations and requires exact equality of the aggregate results. Plan for about one minute on the reference Mac. The simulated email path uses a grant and a thirty-minute deadline. Only the separate browser trial starts a real local test mailbox.

For new scores set the same absolute `RESONANCE_CHECKOUT`, `RESONANCE_DEPENDENCIES`, and `RESONANCE_MODELS` as [Alpha 1](#planetary-alpha-1). Use the same offline Qwen and Nomic installations. Recalibration signs and withdraws synthetic offers in an in-memory Resonance index. No participant records or prompts are read. The first command prints a private temporary path to use with the second.

```sh
npm run study:community:signals
npm run study:community -- /absolute/path/to/signals.json
```

Running `npm run study:community` alone uses the frozen signals and writes a new aggregate file in a private temporary directory. No command replaces a checked-in reference. For independent product checks run the `festival` and `ranges` cases of `tests/team.local.ts` with the Alpha environment. The per-request model cost in a deployed community is unmeasured.
