#!/bin/bash
# Run only inside a synthetic EXP-180 replay folder with disposable dependencies.
set -euo pipefail
bench="$(cd "$(dirname "$0")" && pwd)"
test -f continuous/turn-text.jsonl && test -f turn-text.jsonl || exit 1
export PYTHONDONTWRITEBYTECODE=1 HF_HUB_OFFLINE=1 HF_HUB_DISABLE_TELEMETRY=1
node --test "$bench/preview.test.mjs"
if [[ "${1:-}" != --rescore ]]; then
  mkdir namo
  base=https://huggingface.co/videosdk-live/Namo-Turn-Detector-v1-Multilingual/resolve/59245aac1f0a0f170277ebecc32ddaea418083b4
  for file in tokenizer.json model_quant.onnx config.json tokenizer_config.json special_tokens_map.json model.onnx; do
    curl -fsSL --retry 2 --proto '=https' "$base/$file" -o "namo/$file"
  done
  for spec in English:4dcc9713be5071ef43e510f72b1eefcb2f99cb04 Spanish:d6ec32aa1a39472ad6cd82681f458d18e9ea394e; do
    lang=${spec%:*}
    mkdir "$lang"
    for file in tokenizer.json model_quant.onnx; do
      curl -fsSL --retry 2 --proto '=https' "https://huggingface.co/videosdk-live/Namo-Turn-Detector-v1-$lang/resolve/${spec#*:}/$file" -o "$lang/$file"
    done
  done
  shasum -a 256 -c "$bench/preview_weights.sha256"
  for mode in "" "--plain" "--full" "--full --plain" "--specialists" "--specialists --plain" "--specialists --unpadded" "--pad128"; do
    env/bin/python "$bench/namo.py" $mode
  done
  swiftc -O -module-cache-path "$PWD/modules" "$bench/buffer.swift" -o buffer
  node "$bench/render.mjs"
fi
env/bin/python "$bench/preview_score.py" namo-plain namo-full namo-full-plain specialists specialists-plain specialists-unpadded namo-pad128
