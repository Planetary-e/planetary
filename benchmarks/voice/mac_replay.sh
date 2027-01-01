#!/bin/bash
set -euo pipefail
bench="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$bench/../.." && pwd)"
pack="$root/macos/dist/speech-1222"
tiny="$root/macos/dist/voice-82df8aaa266baacd80f54f80459028dd24e55b31"
test -f inputs.json && test -f turn-audio.json
swiftc -parse-as-library -O -import-objc-header "$tiny/tinyasr.h" "$root"/macos/{Voice,SpokenReply,SpeechWorker}.swift "$tiny/libtinyasr.a" "$bench/mac_replay.swift" -o replay
PYTHONPATH="$pack/packages" "$pack/python/bin/python3.12" -B "$bench/mac_replay.py" ./replay "$tiny" "$pack"
