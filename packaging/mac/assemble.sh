#!/bin/bash
set -euo pipefail
read -r tag build < <(bash packaging/mac/version.sh "${TAG:?}")
mkdir delivery
archive="Planetary-$tag-macOS-arm64.zip"
source_zip=(macos/dist/*-personal.zip)
[[ ${#source_zip[@]} == 1 ]]
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
ditto -x -k "${source_zip[0]}" "$work"
app="$work/Planetary.app"
test -f "$app/Contents/Resources/Speech/speech.py"
test -f "$app/Contents/Resources/Voice/vad.onnx"
test "$(/usr/libexec/PlistBuddy -c 'Print :CFBundleVersion' "$app/Contents/Info.plist")" = "$build"
notice="Ad hoc signature only. This build has no Apple notarization."
if [[ -n "${CERT_P12:-}${CERT_PASSWORD:-}${ASC_KEY:-}${ASC_KEY_ID:-}${ASC_ISSUER:-}" || ${REQUIRE_SIGNING:-} == true ]]; then
  bash packaging/mac/sign.sh "$app"
  notice="Developer ID signed and notarized."
fi
codesign --verify --deep --strict "$app"
ditto -c -k --zlibCompressionLevel 1 --sequesterRsrc --keepParent "$app" "delivery/$archive"
cp LICENSE delivery/Planetary-LICENSE.txt
cp packaging/mac/install-models.command 'delivery/Install Local AI.command'
chmod 755 'delivery/Install Local AI.command'
{ echo "Planetary $tag · Build $build · Apple silicon Mac"; echo "$notice"; cat packaging/mac/start.txt; } > 'delivery/Start Here.txt'
cd delivery
curl -fsSL --retry 3 "https://raw.githubusercontent.com/nodejs/node/$(node -v)/LICENSE" -o Node-LICENSE.txt
zip -qm "$archive" *.txt 'Install Local AI.command'
unzip -tq "$archive"
test "$(stat -f %z "$archive")" -lt 2147483648
shasum -a 256 "$archive" > SHA256SUMS.txt
