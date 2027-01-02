#!/usr/bin/env bash
# Git Bash. Only the release runner prepares a redistributable speech runtime.
set -euo pipefail
[[ "$GITHUB_EVENT_NAME" == release && "$RUNNER_OS" == Windows ]]
root=$PWD
bench="$root/benchmarks/voice"
dest=$(cygpath -u "$1")
mkdir "$dest/Speech" "$dest/Voice"
cd "$dest/Speech"
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
export UV_PYTHON_INSTALL_DIR
UV_PYTHON_INSTALL_DIR=$(cygpath -w "$scratch/runtime")
uv python install 3.12.16 --no-bin
cp -R "$scratch/runtime/cpython-3.12.16-windows-x86_64-none" python
test -f python/python.exe
uv pip install --python python/python.exe --target packages --only-binary=:all: -r "$root/macos/speech-requirements.txt"
verify_weights(){ tr -d '\r' | sha256sum --strict -c -; }
source "$root/packaging/speech-assets.sh"
python/python.exe -I -B "$root/macos/voice-config.py"
cp "$root/macos/speech.py" .
cd ../Voice
get https://raw.githubusercontent.com/snakers4/silero-vad/master/LICENSE vad.LICENSE
get https://codeload.github.com/dkaraush/tinyasr/tar.gz/82df8aaa266baacd80f54f80459028dd24e55b31 "$scratch/src.tgz"
echo "2b9c59f322ac7fb6e851d00553d8df66f75d425865f968f0066f3f63e6d9afd4  $scratch/src.tgz" | verify_weights
echo "2e63e9a38b6e8fc0c7bc37ce174caca1862870856c6daf5697cfb785e925520b  vad.LICENSE" | verify_weights
mkdir "$scratch/tiny"
tar -xzf "$scratch/src.tgz" --strip-components=1 -C "$scratch/tiny"
(cd "$scratch/tiny" && cargo rustc --release --lib --features c-api --crate-type cdylib)
cp "$scratch/tiny/target/release/tinyasr.dll" "$scratch/tiny/LICENSE" "$scratch/tiny/README.md" .
cp "$root/packaging/windows/captions.py" ../Speech/
gzip -dc "$scratch/tiny/models/en-ru-uk.tzf.gz" > en-ru.tzf
gzip -dc "$scratch/tiny/models/en-es-it-pt.tzf.gz" > en-es.tzf
gzip -dc "$scratch/tiny/models/silero_vad.onnx.gz" > vad.onnx
head -3 "$bench/weights.sha256" | verify_weights
