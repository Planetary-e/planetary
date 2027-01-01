#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
pack=macos/dist/voice-82df8aaa266baacd80f54f80459028dd24e55b31
test -d "$pack" || { echo "Run bash macos/prepare-voice.sh first."; exit 1; }
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
say -v Samantha --data-format=LEI16@44100 -o "$scratch/en.wav" "Can you help me plan a new project for next week?"
say -v Mónica --data-format=LEI16@48000 -o "$scratch/es.wav" "Puedes ayudarme con el proyecto de la semana que viene."
swiftc -parse-as-library -import-objc-header "$pack/tinyasr.h" macos/Voice.swift macos/SpeechWorker.swift macos/SpokenReply.swift macos/VoiceSmoke.swift "$pack/libtinyasr.a" -o "$scratch/check"
runtime=${1:-macos/dist/speech-1222}
models="$pack"
if [[ $# == 0 ]]; then
  # Match the bundle layout without editing the existing speech pack.
  mkdir "$scratch/Speech"
  for item in python packages smart.onnx para English Spanish pocket; do
    ln -s "$PWD/$runtime/$item" "$scratch/Speech/$item"
  done
  ln -s "$PWD/$pack" "$scratch/Voice"
  runtime="$scratch/Speech"
  cp macos/speech.py macos/speech-profile.sb "$runtime/"
else
  # Test the resources that will actually ship, including the sibling Silero file.
  models="$(dirname "$runtime")/Voice"
fi
"$scratch/check" "$models" "$scratch/en.wav" "$scratch/es.wav" "$runtime"
