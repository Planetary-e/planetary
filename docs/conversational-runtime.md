# Conversation during work

Implementation and acceptance plan · personal Mac candidate · 1 January 2027

An owner should be able to ask a follow-up, correct a request, or stop work without losing the conversation. The node owns execution and authorization. The primary agent handles the project turn. The Talker can take foreground questions during it. Preserve the existing project dispatcher, Pi and DeepSeek worker, local speech path and owner-selected inference.

| Milestone | Implementation | Evidence required |
| --- | --- | --- |
| 1 · Reproduce and freeze | Keep the 1223 failure as a regression case. Freeze four comparison arms and unfamiliar synthetic cases before live scoring. | First answer, follow-up, interrupted work and permission boundary tested separately. |
| 2 · Conversation | Answer conversational questions directly using only eligible project history. Keep delegated acknowledgements separate from final answers. | A fictional name survives a new turn and a restart. No history for one-off requests or across routes. |
| 3 · Background work | Give the Talker access to a scoped foreground mailbox during a Pi task. Keep Judge, Doer, Reviewer and specialists available on demand. Prioritize conversation at safe provider boundaries. | A question during work, safe redirection, cancellation, stale events, multiple projects, failure and disconnection. Never repeat an external action on restart. |
| 4 · Voice | Keep input, reply delivery, interruption and work cancellation independent. Repair native playback and the manual reader. | Test pauses, overlap, manual interruption, playback and return to listening. Separate simulated input from real hardware. |
| 5 · Comparison | Compare the existing pipeline, single agent, independent roles and adaptive delegation under matched conditions. | Report answers, calls, tokens, latency, failures, limits and which paths used real inference. |
| 6 · Release verification | Exercise project and voice paths together, build a disposable Mac candidate, preserve installed work. | Regression suites and package checks. No change to owner installation or permissions. |

Keep transport and policy outside model output. Use the existing encrypted project thread for completed exchanges. Keep work receipts distinct from messages. Never treat a spoken interruption, an inferred request or an old approval as authority. Preserve the existing queue for durable jobs. A provider with one active request can prioritize the next turn but cannot guarantee simultaneous inference.

## Build 1225 · Integrated path

[Decision 148](decisions/148-conversation.md) changes the default continuing ChatGPT text path. Every turn still starts with the local authorization and routing checks. The first model response can finish a plain reply, ask, pause or enter the normal tool and review cycle. An exact whole-message calculation can still finish locally. A model-proposed integer-only expression requires two matching operand occurrences from owner turns and a review of the calculation in context. Arithmetic alone cannot establish what the numbers mean.

The [two live probes](experiments/EXP-185.md#build-1225--integration-follow-up) exercised the primary agent and contextual review. Separately, offline browser tests use scripted replies to check recall, changes during execution, a queued foreground question, interrupted playback and restart. The staged path stays available in tests. No app preference or stored grant changes.

### Release checks

The Alpha 7, 8, 10, 11 and 12 suites passed with model flags off (45, 95, 52, 99 and 84 cases respectively). The original amendment assertion could match the text still in the composer. It now waits for completion and checks that the amended objective reached the model fixture. The enrollment, application, pause and writing fixtures now exercise the primary request contract and check exact call counts. Separate staged comparisons still use the earlier contract.

The voice-enabled personal package passed disposable native startup, restart, local speech file, tool, window and advice checks. The installer performed an isolated upgrade, extracted the rollback archive and verified its signature. The public build separately passed restore without the original test profile. No physical phone, live microphone, personal workspace data or credentials were used for those checks.

## Evidence · 0.12.1 build 1224

1. **Regression and controls.** In 1223 a provisional name disappeared after a failed draft. The next question lost its reference. The [four-arm protocol](../benchmarks/twelve-conversation.md) fixes cases, key, allowance and scoring independently of the app.
2. **Conversation.** A browser driving the real node with a scripted provider recalled Silver Kite across service restart. A separate deliberately malformed draft preserved the owner's color request and a failure marker across restart. The next question recovered the color. The malformed answer stayed out. A different project could not recall Silver Kite.
3. **While working.** A local status question used zero provider requests. A second question received the next available slot before drafting. An explicit amendment superseded a blocked run. Stale IDs, a different model or project, invented history, missing approval and duplicate submissions were rejected. Cancellation discarded queued work. Provider fixtures covered revocation, exhaustion and failed renewal. One foreground question can be pending. Active calls are never preempted for a question. Regular project work still uses one active task. Switching projects or quitting can stop it. A saved exchange can be resumed after a restart. In-flight model work is never replayed automatically.
4. **Speech.** English and Spanish synthetic files went through the packaged recognizers, pause and overlap detection, local speech generation, playback boundaries and cancellation. The browser exercised the hands-free controls with a simulated native bridge and verified that resuming an interrupted reply required no inference. During playback, an overlapping utterance stays a draft. The manual reader can use native output without opening the microphone. The separate [Mac hardware check](experiments/EXP-185.md#separate-mac-audio-check) passed pause handling, follow-up and manual interruption. A same-speaker interruption failed. Installed voice use with a human remains open.
5. **Comparison.** The offline rehearsal exercised all four paths. Only the normal dispatcher with adaptive delegation ships here. The [live comparison](experiments/EXP-185.md) found equal accuracy on the two probes. The single Pi agent used the fewest requests. This is a hand-written change to routing and playback. It establishes no autonomous learning or general advantage.
6. **Candidate.** The disposable personal app passed startup, offline coordination, native speech, packaged tool, separate window and restart checks. The public app ran a clean restore after removing its disposable source profile. Neither trial used the owner's installation. macOS emitted sandbox extension warnings during disposable launches and the compiler warned about deprecated audio APIs. Both are release follow-ups.

The final run passed 94 Alpha 8 checks and 83 Alpha 12 checks, including the foreground authorization and conversation tests. An extra targeted rerun combined manual reading with hands-free input in one browser session. All five sovereignty stages, four channel cases and eleven adaptive and procedure tests passed with zero live language model calls. The first sovereignty run lacked dependencies. Preparing the pinned dependency tree offline in a temporary directory fixed the setup without changing Resonance. The public and personal archives both passed compressed data verification.

## Repeat locally

Use the repository's supported Node and Chromium, a disposable workspace and the [pinned voice resources](mac-app.md#build-and-verify-voice). Unset `PLANETARY_TEST_MODELS`. The installed app and its sign-in are outside this procedure.

```sh
npm run build
npm run test:alpha:8
node scripts/eight-qualification.ts
npm run test:alpha:12
node macos/build.mjs --test --voice
node macos/build.mjs --versioned --voice
npm run test:daily
npm run build:daily
python3 scripts/check.py
```

Also run the [sovereignty checks](experiments/EXP-135.md#reproduce) with the pinned Resonance checkout and matching dependencies. Run the separate live study only under its own authorization.

For an approved device trial use a clear room, an empty fictional project, the selected continuing account and included allowance only. Check the microphone indicator, the first complete spoken answer, a 1.2 second pause, a spoken interruption held for review, manual interruption, resumption, a progress question while work runs and a follow-up after relaunch. Check that the mic turns off on backgrounding and that stopping work never submits another request. A failed trial stays open.
