# Local voice pilot

## Public speech replay

[EXP-183](../../docs/experiments/EXP-183.md) is a separate, opt-in evaluation of public recordings. Read the [protocol](eot/protocol.md) and data terms first. It requires the build 1222 packs and no provider or microphone. Keep it out of routine synthetic tests.

## Cancellable local replies

[EXP-181](../../docs/experiments/EXP-181.md) extends the turn replay with a small text classifier and a reversible, local spoken note lookup. Read the [protocol](preview_protocol.md) first. Use Node 24 and Python 3.12. Run `node --test benchmarks/voice/preview.test.mjs` from the repository root without inference. The Python event tests need NumPy.

For a full run, start in the disposable folder populated by [the turn replay](#local-turn-timing). Save the absolute benchmark folder in the shell variable `bench` as shown there. Run `env/bin/python "$bench/test_preview.py"` and `bash "$bench/preview.sh"`. This downloads the pinned multilingual and specialist Namo models and checks the weights and tokenizers. It uses local Apple speech output to an in-memory buffer. Use synthetic traces only. Keep the weights, generated traces and all temporary dependencies outside Git.

For the saved EXP-181 results archive, extract it into an empty disposable folder. Create an environment there with `uv venv --python 3.12 env` and `uv pip install --python env/bin/python numpy==2.6.0`. Use `bash "$bench/preview.sh" --rescore` to skip model downloads and execution. Compare the output after the Node tests to scores.log. D means text decision, E means the mean with acoustic evidence, and F adds practice guards. The published run used the stages separately. The complete rescore was checked against the archive. A new download of the entire chain was not repeated.

This is a research harness, separate from the installed app. [EXP-179](../../docs/experiments/EXP-179.md) reports the measurements and limitations. The [protocol](protocol.md) separates teaching, initial testing and the subsequent transfer probe. No microphone, external inference service, provider account, real project, owner vocabulary or network participant is involved. Nothing here can send a message or act on a transcript.

## Reproduce

Use an Apple Silicon Mac with macOS 26 or later, the Apple development tools, Rust with Cargo, uv, about 16 GB free for disposable files, local English speech recognition and Samantha, Daniel, Mónica and Paulina system voices. The Apple reference uses only installed locales. Missing English assets or voices invalidate a matched run. With an installed Spanish recognizer, restrict the Apple loop to en_US to match this report. The initial download needs internet. Review the model licenses before reuse or distribution.

From the repository root, in a shell that permits local speech synthesis and Metal:

```sh
bench="$PWD/benchmarks/voice"
trial="$(mktemp -d)"
cd "$trial"
bash "$bench/prepare.sh"
bash "$bench/run.sh"
open "Voice comparison.html"
```

Preparation uses [TinyASR](https://github.com/dkaraush/tinyasr), [Parakeet ONNX](https://huggingface.co/istupakov/parakeet-tdt-0.6b-v3-onnx), [Whisper.cpp](https://huggingface.co/ggerganov/whisper.cpp), [Kokoro ONNX](https://github.com/thewh1teagle/kokoro-onnx), [Pocket TTS without cloning](https://huggingface.co/kyutai/pocket-tts-without-voice-cloning) and [Chatterbox](https://huggingface.co/ResembleAI/chatterbox). The scripts specify versions, inputs, CPU settings and weight checksums. The Python environments are separate because their Torch requirements conflict. No packages enter Planetary. Timing varies with backend and load. Capture warm and cold results separately. The published run used the steps incrementally with some overlap. The replay script serializes them.

Files stay under the temporary directory. Each JSONL row is a fictional result keyed by path. The scorer loads the reference separately. The TSV reference and category never become ASR hints. TinyASR's optional bias gets four names from the teaching set only. No raw owner speech is needed. The offline listening file embeds the generated clips, shuffles the order per sentence and reveals the labels on request. Do not publish the samples.

## Interpreting the probes

* `asr.py` times in-memory inference after reading mono samples. `apple.swift` includes the Apple analysis session, OS processing and file streaming. End-of-file boundaries are available to batch methods. A streaming flush is not equivalent to detecting silence.
* `evaluate.py` scores the initial test, skipping all teaching rows. `vocabulary.py` accepts simulated owner edits and emits a separate candidate string. `transfer.py` checks new sentences, project isolation and full revocation. No online learning or global find-and-replace. `test_voice.py` checks literal scope, rollback, ambiguity and the scorer.
* `language.py` probes two candidate languages on the monolingual subset. `pauses.py` tests timing of candidate events, followed by exploratory waiting periods. It uses an energy threshold only on clean synthetic audio. No echo cancellation or real background noise is tested.
* `tts.py` and `native.swift` render stock voices into local files. The app itself uses WebKit read-aloud. This benchmark uses Swift for timestamped native buffers. `convert.py` resamples the renderings and `listening.py` checks round trips with two recognizers. The automatic score cannot rank vocal quality. Report the first buffer separately from total time and audible onset.

## Local turn timing

For [EXP-180](../../docs/experiments/EXP-180.md) use the separate [timing protocol](turn_protocol.md). The Apple Silicon replay needs the four voices above, Metal, Xcode tools, Rust, uv and about 15 GB free. It downloads [Smart Turn 3.2](https://huggingface.co/pipecat-ai/smart-turn-v3), the TinyASR source from the pilot and a [community 4-bit MLX conversion](https://huggingface.co/0x36/elephant-1-9B-MLX-4bit) of [Elephant-1](https://huggingface.co/baselabs/elephant-1). The pinned MLX adapter is third-party Python code. Inspect it before use. Model files and the adapter are checked against turn_weights.sha256. No server starts. Keep audio, transcripts, weights and decision traces outside Git.

From the repository root, run the regression checks without inference first. Run the full replay only where local voice research is authorized.

```sh
python3 -B benchmarks/voice/test_turns.py
bench="$PWD/benchmarks/voice"
trial="$(mktemp -d)"
cd "$trial"
bash "$bench/turns.sh"
```

The audio pass handles all potential pauses, including those after a hypothetical interruption. The policy replay stops on the first accepted event. This separation lets all policies see identical evidence and timing. It spends more compute than any deployed policy. The semantic model receives only the previous synthetic question and TinyASR's transcript of the observed prefix. A fixed timer serves as the no-inference baseline. Re-run the scorer in the same disposable folder with env/bin/python and turn_score.py, optionally adding --continuous for the second corpus. Synthetic practice statistics are rebuilt on demand. No user preference is installed.
