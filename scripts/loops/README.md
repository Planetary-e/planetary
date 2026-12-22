# Reproduce the Pi and DeepSeek loop comparison

[EXP-141](../../docs/experiments/EXP-141.md) explains the comparisons. To inspect the checked-in measurements with no provider, account or extra packages, use Node 24 from the Planetary repository.

```sh
node scripts/loops/report.mjs
```

## Run the offline runtime probes

Use macOS, Node 24.19.0 and the existing Planetary dependencies. The following installs research libraries outside the repository. Review these development dependencies before use. At the EXP-141 baseline these were research-only dependencies. The subsequent Mac integration pins its runtime packages separately in the main lockfile.

```sh
umask 077
trial=$(mktemp -d /private/tmp/planetary-loops.XXXXXXXX)
(
  cd "$trial" || exit 1
  npm install --ignore-scripts --no-fund --no-audit --save-exact \
    @earendil-works/pi-agent-core@1.11.0 @earendil-works/pi-ai@1.11.0 \
    @deepseek-ai/dsh-agent-loop@0.3.0-rc.4 @deepseek-ai/dsh-agent-loop-testkit@0.3.0-rc.4 \
    @deepseek-ai/dsh-goal@0.3.0-rc.4 @deepseek-ai/dsh-goal-round-driver@0.3.0-rc.4 \
    @deepseek-ai/dsh-tools@0.3.0-rc.4 @deepseek-ai/dsh-tool-goal@0.3.0-rc.4
)
cp scripts/loops/goal-smoke.mjs "$trial/"
node --permission --allow-fs-read="$trial" "$trial/goal-smoke.mjs"
node --experimental-transform-types scripts/loops/compare.mjs smoke "$trial" --synthetic-only
```

The scheduler probe uses a deliberately incomplete model double. The execution probes exercise real read, calculation, save, duplicate refusal and withdrawal using scripted decisions. No real person is contacted. Runtime workers receive synthetic input and respond over pipes. Each exits after one case. Node permissions limit file access and spawning. Treat installed dependencies as trusted code, since these checks do not constitute an operating-system sandbox.

## Real local inference

Use the Mac's existing pinned [Gemma model and launcher](../../src/qwen.ts) outside the checkout. Run one local model at a time. No model is downloaded. The native diagnostic runs only the first eight original cases. The transfer control supplies the note when available and stores a one-shot answer in the same kind of disposable private file.

```sh
for mode in gemma bounded transfer; do
  node --experimental-transform-types scripts/loops/compare.mjs "$mode" "$trial" --synthetic-only > "$trial/$mode.jsonl" || break
done
node --experimental-transform-types scripts/loops/native.mjs --synthetic-only > "$trial/native.jsonl"
```

## Optional subscription comparison

Use only with explicit authorization for this fictional run. Save work and quit Planetary first to release the registration lock. Confirm the owner-selected personal plan, credits off and a usage limit below 100% in ChatGPT settings. Planetary cannot read those settings or establish the balance. Stop if uncertain. No personal project is opened. This is a separate foreground study using the existing adapter and its registered profile. It does not grant the Mac app new permissions.

The launcher requires the installed application's existing Planetary registration and a listed GPT-6.3-Astra model. The provider receives only the fictional inference prompts and associated connection information. The adapter can refresh its own registration. Up to 192 generation requests for the entire screen, with one catalog lookup, no retry after a provider failure, no background scheduler and no alternate provider. Do not run twice to recover a missing result. Review the [OpenAI preview conditions](https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations) and [terms](https://openai.com/policies/sign-in-with-chatgpt-terms/) before repeating.

```sh
PLANETARY_INCLUDED_TRIAL=confirmed node --experimental-transform-types scripts/loops/compare.mjs astra "$trial" --synthetic-only > "$trial/astra.jsonl"
```

Reopen Planetary. After the four local runs and the subscription run have completed, validate and aggregate the measurements separately from the original archive.

```sh
node scripts/loops/report.mjs "$trial" > "$trial/reproduction.json"
```

Per-case logs contain checks and resource counts. Worker messages and draft content are discarded. Keep the temporary directory private. Results depend on model revisions, sampling and machine load. The scripts pin direct package versions only.
