#!/bin/bash
# Standalone public-corpus evaluation. Only run with explicit approval.
set -euo pipefail
umask 077
bench="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$bench/../../.." && pwd)"
pack="$root/macos/dist/speech-1222"
tiny="$root/macos/dist/voice-82df8aaa266baacd80f54f80459028dd24e55b31"
test -x "$pack/python/bin/python3.12" && test -f "$tiny/libtinyasr.a" || exit 1
[[ "$#" == 1 && "$1" == --public-recordings ]] || exit 2
work=$(mktemp -d)
echo "Temporary replay in $work"
cd "$work"
trap 'rm -rf -- "$work"' EXIT
mkdir ami confirm fresh refs
python3 -m venv env
py="$work/env/bin/python"
"$py" -m pip install --isolated --only-binary=:all: --disable-pip-version-check duckdb==2.0.1 soundfile==0.14.0 numpy==2.6.0
dataset=https://huggingface.co/datasets/livekit/eot-bench-data/resolve/ae834af9e9bddf73d1f550c190aaeb99bf31f523/data
refs=https://raw.githubusercontent.com/livekit/eot-bench/be223ce5cfcccf465f11e2a42f79da584406ca90/output/livekit__eot-bench-data__validation__min_silence_100ms
ami=https://groups.inf.ed.ac.uk/ami
fetch() { curl -qfsSL --proto '=https' --retry 2 "$1" -o "$2"; }
for file in es/validation-00000-of-00001 en/validation-00000-of-00002 en/validation-00001-of-00002; do
  fetch "$dataset/$file.parquet" "${file/\//-}.parquet"
done
for lang in en es; do
  fetch "$refs/$lang/live_kit_turn_detector_adapter__turn_detector_v1.1/predictions.parquet" "refs/$lang.parquet"
done
fetch "$ami/AMICorpusAnnotations/ami_public_manual_1.6.2.zip" ami/labels.zip
fetch "$ami/AMICorpusMirror/amicorpus/HeadsetAudio/EN2001a.Mix-Headset.wav" ami/meeting.wav
fetch "$ami/AMICorpusMirror/amicorpus/HeadsetAudio/EN2002a.Mix-Headset.wav" confirm/meeting.wav
fetch "$ami/AMICorpusMirror/amicorpus/HeadsetAudio/EN2002b.Mix-Headset.wav" fresh/meeting.wav
shasum -a 256 -c "$bench/inputs.sha256"
ln -s ../ami/labels.zip confirm/labels.zip
ln -s ../ami/labels.zip fresh/labels.zip
# Use the source worker with the same model files and relative paths as the app.
mkdir Speech
ln -s "$tiny" Voice
for item in python packages smart.onnx para English Spanish pocket; do
  ln -s "$pack/$item" Speech/
done
cp "$root"/macos/{speech.py,speech-profile.sb} Speech/
swiftc -parse-as-library -O -import-objc-header "$tiny/tinyasr.h" "$root"/macos/{Voice,SpokenReply,SpeechWorker}.swift "$tiny/libtinyasr.a" "$bench/capture.swift" -o capture
"$py" "$bench/extract.py"
./capture "$tiny" | "$py" "$bench/classify.py" "$work/Speech"
"$py" -B "$bench/score.py"
"$py" -B "$bench/diagnose.py"
swiftc -parse-as-library -O "$root/macos/SpeechWorker.swift" "$bench/pause.swift" -o pause
"$py" -B "$bench/compare.py" ./pause
for part in ami confirm fresh; do
  cd "$work/$part"
  meeting=EN2001a
  if [[ "$part" == confirm ]]; then meeting=EN2002a; fi
  if [[ "$part" == fresh ]]; then meeting=EN2002b; fi
  echo "$meeting"
  "$py" "$bench/meeting.py" "$meeting"
  ../capture "$tiny" | "$py" -B "$bench/compare.py" --timings | tee baseline.jsonl |
    "$pack/python/bin/python3.12" -I -S -B "$bench/interrupt.py" "$pack" "$tiny"
done
cd "$work"
swiftc -parse-as-library -O "$root/macos/SpeechWorker.swift" "$bench/interruption.swift" -o detect
./detect "$work/Speech" ami confirm fresh > detect.tsv
"$py" -B "$bench/compare.py"
