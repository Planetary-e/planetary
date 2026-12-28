#!/bin/bash
# Finder entry point for the supervised, fictional device trial.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
if ! command -v node >/dev/null || [[ ! -d node_modules/typescript ]]; then
  echo "Use a prepared Planetary checkout with Node 24 and its development dependencies."
  exit 1
fi
/usr/bin/osascript -e 'display dialog "On the iPhone choose Connect to a Mac project, then Start pairing. Keep both devices on trusted private Wi-Fi. Use fictional messages only. This trial uses your existing Planetary ChatGPT connection. Confirm you have included personal usage, app credits off and a Planetary limit below 100%. The Mac will ask before granting a project." with title "Planetary · iPhone trial" buttons {"Cancel", "Review pairing"} default button "Cancel" cancel button "Cancel"' >/dev/null || exit 0
exec /bin/bash scripts/phone-device.sh --private-network --included-chatgpt
