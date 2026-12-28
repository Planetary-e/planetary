#!/bin/bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
[[ $# == 2 && $1 == --private-network && $2 == --included-chatgpt ]] || exit 2
root=$(mktemp -d /private/tmp/planetary-device.XXXXXXXX)
trap 'rm -rf "$root"' EXIT
node_modules/.bin/vite build web
xcrun swiftc -parse-as-library -module-cache-path "$root/cache" -D DAILY -D PHONE_TRIAL macos/PublicInstall.swift macos/Planetary.swift -o "$root/PlanetaryTrial"
env -i HOME="$HOME" PATH="/usr/bin:/bin" "$(command -v node)" --experimental-transform-types scripts/phone-device.ts "$root/PlanetaryTrial" "$@"
