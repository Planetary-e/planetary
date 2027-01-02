#!/bin/bash
# Prepare the personal Apple Silicon speech runtime. Nothing downloads at launch.
set -euo pipefail
cd "$(dirname "$0")/.."
root=$PWD
bench="$root/benchmarks/voice"
dest="$root/macos/dist/speech-1222"
[[ $(uname -m) == arm64 && ! -e "$dest" ]] || exit 1
mkdir -p macos/dist
scratch=$(mktemp -d "$root/macos/dist/pack.XXXXXXXX")
trap 'rm -rf "$scratch"' EXIT
cd "$scratch"
export UV_CACHE_DIR="$scratch/cache" UV_PYTHON_INSTALL_DIR="$scratch/runtime"
uv python install 3.12.16 --no-bin
mkdir pack
cd pack
cp -R "$UV_PYTHON_INSTALL_DIR/cpython-3.12.16-macos-aarch64-none" python
uv pip install --python python/bin/python3.12 --target packages --only-binary=:all: -r "$root/macos/speech-requirements.txt"
verify_weights(){ shasum -c - -a 256; }
source "$root/packaging/speech-assets.sh"
python/bin/python3.12 -I -B "$root/macos/voice-config.py"
mv "$scratch/pack" "$dest"
