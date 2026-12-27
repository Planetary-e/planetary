#!/bin/bash
# Finder entry point for the disposable, public-only Simulator rehearsal.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
if ! command -v node >/dev/null || [[ ! -d node_modules/typescript ]]; then
  echo "This preview requires a prepared Planetary checkout with Node 24 and its development dependencies."
  exit 1
fi
echo "Planetary will open on a temporary simulated iPhone. Use fictional information only."
echo "This preview lasts five minutes. Its projects will be discarded when it ends."
exec /bin/bash scripts/seven-mobile-check.sh --interactive
