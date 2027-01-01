#!/bin/bash
# Optional personal Mac speech assets. Build time only. Requires Rust and Xcode.
set -euo pipefail
cd "$(dirname "$0")/.."
rev=82df8aaa266baacd80f54f80459028dd24e55b31
mkdir -p macos/dist
out="$PWD/macos/dist/voice-$rev"
if [[ -d "$out" ]]; then echo "Already prepared $out"; exit 0; fi
weights="$PWD/benchmarks/voice/weights.sha256"
scratch=$(mktemp -d "$PWD/macos/dist/speech.XXXXXXXX")
trap 'rm -rf "$scratch"' EXIT
cd "$scratch"
if [[ $# -eq 2 ]]; then
  cp "$1" src.tgz
  cp "$2" vad.LICENSE
else
  curl -fsSL "https://codeload.github.com/dkaraush/tinyasr/tar.gz/$rev" -o src.tgz
  curl -fsSL https://raw.githubusercontent.com/snakers4/silero-vad/master/LICENSE -o vad.LICENSE
fi
shasum -a 256 -c <<'HASH'
2b9c59f322ac7fb6e851d00553d8df66f75d425865f968f0066f3f63e6d9afd4  src.tgz
2e63e9a38b6e8fc0c7bc37ce174caca1862870856c6daf5697cfb785e925520b  vad.LICENSE
HASH
mkdir tiny pack
tar xzf src.tgz --strip-components=1 -C tiny
(cd tiny && MACOSX_DEPLOYMENT_TARGET=14.0 cargo build --offline --release --features c-api)
cp tiny/target/release/libtinyasr.a tiny/include/tinyasr.h tiny/LICENSE tiny/README.md vad.LICENSE pack/
gzip -dc tiny/models/en-ru-uk.tzf.gz >pack/en-ru.tzf
gzip -dc tiny/models/en-es-it-pt.tzf.gz >pack/en-es.tzf
gzip -dc tiny/models/silero_vad.onnx.gz >pack/vad.onnx
(cd pack && head -3 "$weights" | shasum -a 256 -c -)
mv pack "$out"
