#!/bin/bash
# Called only by the release runner. Never fall back after a partial setup.
set -euo pipefail
: "${CERT_P12:?}" "${CERT_PASSWORD:?}" "${ASC_KEY:?}" "${ASC_KEY_ID:?}" "${ASC_ISSUER:?}"
umask 077
app=$1
tmp=$(mktemp -d)
chain="$tmp/release.keychain-db"
trap 'security delete-keychain "$chain" >/dev/null 2>&1 || true; rm -rf "$tmp"' EXIT
printf %s "$CERT_P12" | base64 -D > "$tmp/sign.p12"
printf %s "$ASC_KEY" | base64 -D > "$tmp/key.p8"
unset CERT_P12 ASC_KEY
password=$(openssl rand -hex 32)
security create-keychain -p "$password" "$chain"
security unlock-keychain -p "$password" "$chain"
security import "$tmp/sign.p12" -k "$chain" -P "$CERT_PASSWORD" -T /usr/bin/codesign
unset CERT_PASSWORD
security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$password" "$chain" >/dev/null
identity=$(security find-identity -v -p codesigning "$chain" | awk '/Developer ID Application:/{print $2}')
[[ "$identity" =~ ^[0-9A-Fa-f]{40}$ ]]
sign=(codesign --force --keychain "$chain" --sign "$identity" --timestamp --options runtime)
cat > "$tmp/jit.plist" <<'PLIST'
<plist version="1.0"><dict><key>com.apple.security.cs.allow-jit</key><true/></dict></plist>
PLIST
cat > "$tmp/audio.plist" <<'PLIST'
<plist version="1.0"><dict><key>com.apple.security.device.audio-input</key><true/></dict></plist>
PLIST
find "$app/Contents/Resources" -type f \( -name '*.dylib' -o -name '*.so' -o -name '*.node' -o -perm -111 \) -print0 > "$tmp/files"
while IFS= read -r -d '' item; do
  if [[ $(file -b "$item") == *Mach-O* ]]; then "${sign[@]}" "$item"; fi
done < "$tmp/files"
"${sign[@]}" --entitlements "$tmp/jit.plist" "$app/Contents/Helpers/node"
"${sign[@]}" --entitlements "$tmp/audio.plist" "$app"
codesign --verify --deep --strict "$app"
ditto -c -k --keepParent "$app" "$tmp/submit.zip"
xcrun notarytool submit "$tmp/submit.zip" --key "$tmp/key.p8" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER" --wait
xcrun stapler staple "$app"
xcrun stapler validate "$app"
spctl -a -t exec "$app"
