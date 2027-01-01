#!/bin/bash
# Run only in a fresh temporary directory. Downloads public speech models.
set -eu
[ ! -e env ] && [ ! -e tiny ] || exit 1
export UV_CACHE_DIR="$PWD/cache" UV_PYTHON_INSTALL_DIR="$PWD/py"
uv venv --python 3.12 env
uv pip install --python env/bin/python onnx-asr==0.14.0 onnxruntime==1.32.0 numpy==2.6.0 scipy==1.18.1 soundfile \
  kokoro-onnx==0.7.0 pywhispercpp==1.5.3 pocket-tts==4.0.1 tokenizers==0.22.2 torch==2.16.0
uv venv --python 3.12 cb-env
uv pip install --python cb-env/bin/python --only-binary=:all: chatterbox-tts==0.1.7 setuptools==80.9.0
get() { curl --fail --location --silent --show-error --retry 2 --proto '=https' "$1" -o "$2"; }
mkdir tiny para pocket cb
get https://codeload.github.com/dkaraush/tinyasr/tar.gz/82df8aaa266baacd80f54f80459028dd24e55b31 src.tgz
tar -xzf src.tgz --strip-components=1 -C tiny
(cd tiny && cargo build --offline --release --features c-api &&
 cc -dynamiclib -o ../libtiny.dylib -Wl,-force_load,target/release/libtinyasr.a -framework Security -framework CoreFoundation -liconv)
gzip -dc tiny/models/en-ru-uk.tzf.gz >en-ru.tzf
gzip -dc tiny/models/en-es-it-pt.tzf.gz >en-es.tzf
gzip -dc tiny/models/silero_vad.onnx.gz >vad.onnx
for name in config.json encoder-model.int8.onnx decoder_joint-model.int8.onnx vocab.txt nemo128.onnx; do
  get "https://huggingface.co/istupakov/parakeet-tdt-0.6b-v3-onnx/resolve/14bad591109f9512ad41f964d38c55b3c5d4a67e/$name" "para/$name"
done
get https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo-q5_0.bin whisper.bin
for name in kokoro-v1.0.onnx voices-v1.0.bin; do
  get "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/$name" "$name"
done
base=https://huggingface.co/kyutai/pocket-tts-without-voice-cloning/resolve
for spec in english:a7056f505a4a8ca72d8b5fb1440071d6f1a35739:00eac05ed3d16bdc3f6b5d598874019c34a89214:alba spanish:1e08e6a23401048648a9fdcfde2f89348215c2a7:4e1e0a3e611c51c0b4ed8174fc10f32a54644303:lola; do
  IFS=: read -r lang weights tokens voice <<< "$spec"
  get "$base/$weights/languages/$lang/model.safetensors" "pocket/$lang.safetensors"
  get "$base/$tokens/languages/$lang/tokenizer.json" "pocket/$lang.json"
  get "$base/a7056f505a4a8ca72d8b5fb1440071d6f1a35739/languages/$lang/embeddings/$voice.safetensors" "pocket/$voice.safetensors"
done
for name in ve.pt t3_mtl23ls_v2.safetensors s3gen.pt grapheme_mtl_merged_expanded_v1.json conds.pt Cangjie5_TC.json; do
  get "https://huggingface.co/ResembleAI/chatterbox/resolve/5bb1f6ee58e50c3b8d408bc82a6d3740c2db6e18/$name" "cb/$name"
done
shasum -a 256 -c "$(dirname "$0")/weights.sha256"
mkdir -p .pkuseg && curl -fsSL --retry 2 https://github.com/explosion/spacy-pkuseg/releases/download/v0.0.26/spacy_ontonotes.zip -o .pkuseg/spacy_ontonotes.zip && echo "b216e7f92de7ae285aeab8feba2faa8ea8216e5995ff6fb3d391cc8356db1bfe  .pkuseg/spacy_ontonotes.zip" | shasum -a 256 -c - && unzip -oq .pkuseg/spacy_ontonotes.zip -d .pkuseg/spacy_ontonotes
