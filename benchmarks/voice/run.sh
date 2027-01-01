#!/bin/bash
# Run in the disposable folder populated by prepare.sh.
set -euo pipefail
bench="$(cd "$(dirname "$0")" && pwd)"
export HF_HOME="$PWD/hf" HF_HUB_OFFLINE=1 HF_HUB_DISABLE_TELEMETRY=1 TRANSFORMERS_OFFLINE=1
export PYTHONDONTWRITEBYTECODE=1 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=4
export NUMBA_CACHE_DIR="$PWD/nb" MPLCONFIGDIR="$PWD/mpl" GRADIO_ANALYTICS_ENABLED=False
export PATH="$PWD/env/bin:$PATH"
shasum -a 256 -c "$bench/weights.sha256"
python "$bench/test_voice.py"
python "$bench/samples.py"
python "$bench/samples.py" --transfer
swiftc -O -module-cache-path "$PWD/modules" "$bench/apple.swift" -o apple
swiftc -O -module-cache-path "$PWD/modules" "$bench/native.swift" -o native-tts
./apple >apple.jsonl
asr() {
  local model=$1 suffix=$2 input=$3
  shift 3
  python "$bench/asr.py" "$model" "$input.json" "$@" >"$model$suffix.jsonl" 2>"$model$suffix.log"
}
for model in stream tiny parakeet whisper metal; do
  asr "$model" '' inputs
  asr "$model" -noise inputs --noise
done
grep 'using MTL0 backend' metal.log
for model in stream tiny; do
  asr "$model" -bias inputs --bias
  asr "$model" -noise-bias inputs --noise --bias
done
python "$bench/tts.py" native
./native-tts >native.jsonl
for model in kokoro pocketvoice chatter; do
  py=env/bin/python
  if [ "$model" = chatter ]; then py=cb-env/bin/python; fi
  HOME="$PWD" "$py" "$bench/tts.py" "$model" >"$model.jsonl" 2>"$model.log"
done
python "$bench/convert.py"
(cd noise && ../apple >../apple-noise.jsonl)
for model in tiny parakeet stream; do
  asr "$model" -transfer transfer
  if [ "$model" != stream ]; then asr "$model" -rendered rendered; fi
done
python "$bench/evaluate.py"
python "$bench/transfer.py"
python "$bench/listening.py"
python "$bench/pauses.py"
python "$bench/language.py"
