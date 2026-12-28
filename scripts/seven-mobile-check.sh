#!/bin/bash
# No developer accounts, signing identities or physical device tools.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
if [[ $# != 1 || ! "$1" =~ ^--(compile|simulator|development|interactive|projects|agent)$ ]]; then
  echo "Use --compile, --simulator, --development, --projects, --agent or --interactive" >&2
  exit 2
fi
root=$(mktemp -d /private/tmp/planetary-seven-mobile.XXXXXXXX)
udid=
hub=
if [[ "$1" == --interactive ]]; then
  developer=$(xcode-select -p)
  if [[ -d "$developer/../Applications/DeviceHub.app" ]]; then
    hub="$developer/../Applications/DeviceHub.app"
  elif [[ ! -d "$developer/Applications/Simulator.app" ]]; then
    echo "Select Xcode with Device Hub or Simulator before running this preview." >&2
    exit 1
  fi
fi
sim() {
  if [[ -n "$hub" ]]; then
    xcrun simctl "$@"
  else
    xcrun simctl --set "$root/set" "$@"
  fi
}
cleanup() {
  if [[ "$udid" =~ ^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$ ]]; then
    sim shutdown "$udid" >/dev/null 2>&1 || true
    sim delete "$udid" >/dev/null 2>&1 || true
  fi
  rm -rf "$root"
}
trap cleanup EXIT
trap 'exit 1' INT TERM
if [[ "$1" == --interactive || "$1" == --projects || "$1" == --agent || "$1" == --compile ]]; then
  host=(-D DAILY -D PHONE_TRIAL macos/PublicInstall.swift macos/Planetary.swift)
  if [[ "$1" == --projects || "$1" == --agent ]]; then host+=(-D PHONE_TEST tests/phone-host.swift); fi
  if [[ "$1" == --agent ]]; then host+=(-D AGENT_TEST); fi
  xcrun swiftc -parse-as-library -module-cache-path "$root/cache" "${host[@]}" -o "$root/PlanetaryTrial"
  if [[ "$1" != --compile ]]; then node_modules/.bin/vite build web; fi
fi
if [[ "$1" == --projects || "$1" == --agent || "$1" == --compile ]]; then
  xcrun swiftc -swift-version 6 -module-cache-path "$root/cache" ios/Companion.swift ios/PhoneStore.swift tests/phone-store.swift -o "$root/store"
  "$root/store"
fi
compile() {
  local platform=$1 target=$2 output=$3
  shift 3
  xcrun --sdk "$platform" swiftc -swift-version 6 -module-cache-path "$root/cache" \
    -sdk "$(xcrun --sdk "$platform" --show-sdk-path)" -target "$target" \
    ios/Companion.swift ios/Planetary.swift ios/Development.swift ios/PhoneStore.swift ios/Projects.swift "$@" -o "$output"
}
# The physical build contains only a locked screen, without the client.
compile iphoneos arm64-apple-ios17.0 "$root/locked" -Xlinker -no_adhoc_codesign
xcrun nm "$root/locked" > "$root/symbols"
if grep -E 'NativeTrial|MacAgentView|HostedProject|DevelopmentView|SourceReview|WorkshopPreview|ReviewPacket|WorkshopFixture|OwnerChoice|ProjectView' "$root/symbols"; then
  echo "Simulator code in physical build" >&2
  exit 1
fi
compile iphoneos arm64-apple-ios17.0 "$root/local" -D PHONE_LOCAL_ONLY -Xlinker -no_adhoc_codesign
xcrun nm "$root/local" > "$root/local-symbols"
grep -q PhoneStore "$root/local-symbols"
if grep -E 'NativeTrial|MacAgentView|HostedProject|DevelopmentView|SourceReview|WorkshopPreview|ReviewPacket|WorkshopFixture|OwnerChoice|ProjectView' "$root/local-symbols"; then
  echo "Remote control in local build" >&2
  exit 1
fi
if [[ "$1" == --compile ]]; then
  compile iphoneos arm64-apple-ios26.0 "$root/controller" -D PHONE_LOCAL_ONLY -D PHONE_CONTROLLER ios/PhoneChannel.swift ios/DeviceIdentity.swift -Xlinker -no_adhoc_codesign
  xcrun nm "$root/controller" > "$root/controller-symbols"
  grep -q PhoneChannel "$root/controller-symbols"
  if grep -E 'DevelopmentView|WorkshopFixture|WorkshopPreview|Transmission' "$root/controller-symbols"; then
    echo "Simulator fixture in controller build" >&2
    exit 1
  fi
fi
app="$root/Planetary.app"
mkdir "$app"
cp ios/Simulator.plist "$app/Info.plist"
if [[ "$1" == --development ]]; then
  compile iphonesimulator "$(uname -m)-apple-ios17.0-simulator" "$app/Planetary" -D PHONE_EXERCISE
elif [[ "$1" == --agent ]]; then
  compile iphonesimulator "$(uname -m)-apple-ios26.0-simulator" "$app/Planetary" -D PROJECT_EXERCISE -D AGENT_TEST -D PHONE_CONTROLLER ios/PhoneChannel.swift ios/DeviceIdentity.swift
elif [[ "$1" == --projects ]]; then
  compile iphonesimulator "$(uname -m)-apple-ios17.0-simulator" "$app/Planetary" -D PROJECT_EXERCISE
else
  compile iphonesimulator "$(uname -m)-apple-ios17.0-simulator" "$app/Planetary"
fi
echo 'Physical target locked. Simulator target compiled.'
[[ "$1" != --compile ]] || exit 0
mkdir "$root/set"
name="Planetary Trial ${root##*.}"
created=$(sim create "$name" com.apple.CoreSimulator.SimDeviceType.iPhone-18-Pro com.apple.CoreSimulator.SimRuntime.iOS-27-2)
[[ "$created" =~ ^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$ ]]
udid="$created"
sim boot "$udid"
sim bootstatus "$udid" -b > "$root/boot"
sim install "$udid" "$app"
if [[ "$1" == --development || "$1" == --interactive || "$1" == --projects || "$1" == --agent ]]; then
  if [[ "$1" == --interactive ]]; then
    if [[ -n "$hub" ]]; then
      # Device Hub presents the standard simulator set. Only use the exact
      # new device created above, never a selected or previously booted one.
      printf '%s' "$udid" > "$root/set/created"
      echo "In Device Hub select $name under Simulators."
      open -a "$hub"
    else
      open -na "$developer/Applications/Simulator.app" --args -DeviceSetPath "$root/set" -CurrentDeviceUDID "$udid"
    fi
  fi
  node scripts/phone-session.ts "$root/set" "$udid" "$1"
  exit 0
fi
sim launch "$udid" org.planetary.preview.offline --workshop
sleep 3
sim io "$udid" screenshot "$root/preview.png"
test -s "$root/preview.png"
sim terminate "$udid" org.planetary.preview.offline
echo 'The offline preview launched in a fresh simulator.'
PLANETARY_SIM_TEST_SET="$root/set" PLANETARY_SIM_TEST_ID="$udid" node --test tests/seven-mobile.local.ts
