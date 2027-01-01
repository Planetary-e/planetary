#!/bin/bash
# New, private, disposable directory on Apple Silicon only. No account required.
set -euo pipefail
bench="$(cd "$(dirname "$0")" && pwd)"
if [ -n "$(ls -A)" ]; then echo "Use an empty disposable directory" >&2; exit 1; fi
export UV_CACHE_DIR="$PWD/cache" UV_PYTHON_INSTALL_DIR="$PWD/py"
export PYTHONDONTWRITEBYTECODE=1 HF_HUB_OFFLINE=1 HF_HOME="$PWD/hfcache"
export HF_HUB_DISABLE_TELEMETRY=1 TRANSFORMERS_OFFLINE=1
uv venv --python 3.12 env
uv pip install --python env/bin/python numpy==2.6.0 onnxruntime==1.32.0 soundfile==0.14.0 transformers==4.57.6 scipy==1.18.1
uv venv --python 3.12 decision
uv pip install --python decision/bin/python mlx-lm==0.31.3 mlx==0.33.0 transformers==5.27.1 pydantic==2.14.4
get() { curl --fail --location --silent --show-error --retry 2 --proto '=https' "$1" -o "$2"; }
mkdir tiny elephant
get https://codeload.github.com/dkaraush/tinyasr/tar.gz/82df8aaa266baacd80f54f80459028dd24e55b31 src.tgz
tar -xzf src.tgz --strip-components=1 -C tiny
(cd tiny && cargo build --offline --release --features c-api &&
 cc -dynamiclib -o ../libtiny.dylib -Wl,-force_load,target/release/libtinyasr.a -framework Security -framework CoreFoundation -liconv)
gzip -dc tiny/models/en-ru-uk.tzf.gz >en-ru.tzf
gzip -dc tiny/models/en-es-it-pt.tzf.gz >en-es.tzf
gzip -dc tiny/models/silero_vad.onnx.gz >vad.onnx
head -3 "$bench/weights.sha256" | shasum -a 256 -c -
get https://huggingface.co/pipecat-ai/smart-turn-v3/resolve/f766f81d3cfdf7737ac64aad813d91bbfd56bf93/smart-turn-v3.2-cpu.onnx smart.onnx
for file in decision_mlx.py readout.json config.json tokenizer.json tokenizer_config.json chat_template.jinja model.safetensors.index.json model.safetensors; do
  get "https://huggingface.co/0x36/elephant-1-9B-MLX-4bit/resolve/16de0e500eea4e44fc7db79928c03c53e324bcb0/$file" "elephant/$file"
done
shasum -a 256 -c "$bench/turn_weights.sha256"
env/bin/python "$bench/test_turns.py"
env/bin/python "$bench/turn_samples.py"
env/bin/python "$bench/turn_audio.py"
decision/bin/python "$bench/turn_decision.py" >turn-scores.jsonl
env/bin/python "$bench/turn_score.py"
env/bin/python "$bench/turn_playback.py"
env/bin/python "$bench/samples.py"
env/bin/python "$bench/turn_continuous.py"
for file in libtiny.dylib en-ru.tzf en-es.tzf vad.onnx smart.onnx elephant; do
  ln -s "../$file" "continuous/$file"
done
(cd continuous && ../env/bin/python "$bench/turn_audio.py" &&
 ../decision/bin/python "$bench/turn_decision.py" >turn-scores.jsonl)
env/bin/python "$bench/turn_score.py" --continuous
