#!/bin/bash
set -euo pipefail
umask 077
export PATH=/usr/bin:/bin:/usr/sbin:/sbin
if [[ ${1:-} == --verify-download ]]; then
  [[ ${GITHUB_ACTIONS:-} == true && "$HOME" == "$RUNNER_TEMP/"* ]] || exit 1
  choice=${2:?model}
else
  [[ "$(uname -m)" == arm64 && $(sysctl -n hw.memsize) -ge 12884901888 ]] || { echo "Local AI requires Apple silicon and at least 12 GiB of memory."; exit 1; }
  choice=$(osascript -e 'button returned of (display dialog "Quit Planetary first. Choose one local model to download with llama.cpp from Hugging Face and GitHub. Allow 5 GB free. The download providers can see your IP address. Review the model terms in Start Here before continuing." buttons {"Cancel", "Qwen", "Gemma"} default button "Gemma" cancel button "Cancel" with title "Planetary local AI")')
fi
root="$HOME/Library/Application Support/Planetary/Personal Node/models"
if [[ ! -e "$root" && -d "$HOME/Library/Application Support/Planetary/Mac Preview/models" ]]; then
  root="$HOME/Library/Application Support/Planetary/Mac Preview/models"
fi
mkdir -p "$root/exp030" "$root/exp041"
cd "$root"
tmp=$(mktemp -d .planetary-download.XXXXXXXX)
trap 'rm -rf "$tmp"' EXIT
get(){
  local path="$1" url="$2" hash="$3"
  if [[ ! -e "$path" && ! -L "$path" ]]; then
    curl -fL --retry 3 --proto '=https' --proto-redir '=https' "$url" -o "$tmp/item"
    echo "$hash  $tmp/item" | shasum -a 256 -c -
    ln "$tmp/item" "$path"
    rm "$tmp/item"
  fi
  echo "$hash  $path" | shasum -a 256 -c -
}
get exp030/runtime.tgz https://github.com/ggml-org/llama.cpp/releases/download/b13331/llama-b13331-bin-macos-arm64.tar.gz 70f1232461e26b002b1fe414e355fb4e5da89aac935632df3f035c683294881b
case "$choice" in
  Gemma) get exp041/gemma-4-E4B-it.gguf https://huggingface.co/unsloth/gemma-4-E4B-it-GGUF/resolve/bfc15c382204943c3a8fff0c750b94ae2364d7a3/gemma-4-E4B-it-Q4_K_M.gguf 85a896a047553e842f25297ee5b031d64ff30147d9c4af17b1e4b394cd1fab87 ;;
  Qwen) get exp030/Qwen3.5-4B-Q4_K_M.gguf https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/e87f176479d0855a907a41277aca2f8ee7a09523/Qwen3.5-4B-Q4_K_M.gguf 00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4 ;;
  *) exit 1 ;;
esac
echo "Verified $choice. Reopen Planetary. Choose Local AI for Gemma or Custom for Qwen."
