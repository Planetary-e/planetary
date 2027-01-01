# EXP-183 · Local end-of-turn replay

Freeze before inspecting endpoint scores. Public recordings only with owner approval. Do not retain audio, transcripts, identifiers, per-clip timing logs or weights in Git. No microphone, chat provider, external speech API, model training, generated speech or messages.

Use the 400 English and 400 Spanish general turns in LiveKit EOT-Bench v1.1. Use the first quarter of the SHA-256 space of the WAV bytes for development, the rest for evaluation. Keep whole English accented and short reply sets as stress tests. Deduplicate identical audio at capture. Never pool stress results with the primary test or each other. Report any overlap. Speakers may recur.

Replay the Mac's TinyASR stream in 80 ms chunks, one turn per session, energy gate, caption changes, and longest resumed pause guard intact. Score Smart Turn and Namo on changed eligible prefixes using the restricted worker. No reference transcript, known pause times, past messages, or future frames in the local decisions. Assume one 80 ms tick for a specialist result, cancel stale results and skip lost events. Test two ticks separately. This models endpoint readiness only, excluding final ASR, UI polling, network and playback. Compare fixed timers (500, 1500, 2500 ms) with the same caption and energy gate. For single models retain the same timing map and guard as build 1222. Also compare fixed timers matched to within 100 ms of hybrid latency.

Take first decision only. Strictly before final labelled silence counts as early, including within speech. Show sensitivity excluding 100 ms near-boundary errors. No result by the end plus 4 seconds of silence counts as a miss. Report any result on incomplete recordings during observed audio only. Never pad a hold for scoring. Show median and p95 on successful turns only. Target <1% early, median <500 ms, p95 <1200 ms and no misses in each language.

For candidate H fit a single shared three-level rule on general development audio only. Try minimum, geometric mean, acoustic alone and semantic alone. Keep the guard. Use 0.90, 0.97, 0.99 or 0.999 high threshold, 0.4, 0.65, 0.8 or 0.9 medium. Fast delay 320, 480, 800, 1200 or 1500 ms, medium 800, 1200, 1600 or 2000 ms, slow 2200, 2600, 3200 or 3800 ms. Choose the fastest pooled mean restricted to <1% early per language, else fewest excess errors then fastest. Penalize misses as 5 seconds. Compare a fixed timer selected this way too. Do not adjust on evaluation data.

As an external reference, replay published LiveKit v1.1 predictions at 200 ms into annotated pauses using the same build 1222 wait map without a guard, and candidate H timings. Publish equivalent reference-timed fixed waits. This bypasses energy gate and caption errors and cannot rank against the local end-to-end replay. Do not use the detector outside LiveKit Agents.

Separately test the Mac interrupt predicate against selected 2 s clips in the headset mix of natural AMI meeting EN2001a, with 400 ms pre-roll and at least 600 ms gap before speech. Group words separated by at most 450 ms. Take up to 60 windows per class with seed 183. Count triggers by 200 ms and 1600 ms for sustained speech (at least 1.5 s), short utterances (up to 450 ms) and transcript gaps. Multiple speakers in a group do not prove simultaneous overlap. This probes detection only, not whether someone intended to interrupt, echo suppression or measured playback stop.

## Exploratory follow-up

After examining the primary results and before scoring the accented or short-reply stress sets, try changing only one rule. If both scores are below 0.10, lengthen the 2,600 ms timeout to 3,800 ms. Keep all other decisions unchanged. Report these results separately as post hoc. A recording cut off before that threshold cannot establish the safety of a longer delay. The two stress sets share 87 recordings.

Also replay the interruption probe on EN2002a after seeing EN2001a, with the same window and sampling rules. Compare the current predicate, its energy test alone, and three consecutive 32 ms Silero frames above 0.5. Assess both sustained speech and spurious triggers. This extension is exploratory.
