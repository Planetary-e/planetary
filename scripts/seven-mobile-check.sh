#!/bin/bash
# No developer accounts, signing identities or physical device tools.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
if [[ $# != 1 || ( "$1" != --compile && "$1" != --simulator ) ]]; then
  echo "Use --compile or --simulator" >&2
  exit 2
fi
root=$(mktemp -d /private/tmp/planetary-seven-mobile.XXXXXXXX)
udid=
sim() { xcrun simctl --set "$root/set" "$@"; }
cleanup() {
  if [[ -n "$udid" ]]; then
    sim shutdown "$udid" >/dev/null 2>&1 || true
    sim delete "$udid" >/dev/null 2>&1 || true
  fi
  rm -rf "$root"
}
trap cleanup EXIT
trap 'exit 1' INT TERM
compile() {
  local platform=$1 target=$2 output=$3
  shift 3
  xcrun --sdk "$platform" swiftc -swift-version 6 -module-cache-path "$root/cache" \
    -sdk "$(xcrun --sdk "$platform" --show-sdk-path)" -target "$target" \
    ios/Companion.swift ios/Planetary.swift "$@" -o "$output"
}
# The physical build contains only a locked screen, without the client.
compile iphoneos arm64-apple-ios17.0 "$root/locked" -Xlinker -no_adhoc_codesign
xcrun nm "$root/locked" > "$root/symbols"
if grep -E 'WorkshopPreview|ReviewPacket|WorkshopFixture|OwnerChoice|ProjectView' "$root/symbols"; then
  echo "Simulator code in physical build" >&2
  exit 1
fi
app="$root/Planetary.app"
mkdir "$app"
cp ios/Simulator.plist "$app/Info.plist"
compile iphonesimulator "$(uname -m)-apple-ios17.0-simulator" "$app/Planetary"
echo 'Physical target locked. Simulator target compiled.'
[[ "$1" == --simulator ]] || exit 0
mkdir "$root/set"
udid=$(sim create PlanetaryOffline com.apple.CoreSimulator.SimDeviceType.iPhone-18-Pro com.apple.CoreSimulator.SimRuntime.iOS-27-2)
sim boot "$udid"
sim bootstatus "$udid" -b > "$root/boot"
sim install "$udid" "$app"
sim launch "$udid" org.planetary.preview.offline
sleep 3
sim io "$udid" screenshot "$root/preview.png"
test -s "$root/preview.png"
sim terminate "$udid" org.planetary.preview.offline
echo 'The offline preview launched in a fresh simulator.'
PLANETARY_SIM_TEST_SET="$root/set" PLANETARY_SIM_TEST_ID="$udid" node --test tests/seven-mobile.local.ts
