#!/bin/bash
set -euo pipefail
metadata=$(sed -nE "s/^const version = '([^']+)', build = '([0-9]+)'$/\\1 \\2/p" macos/build.mjs)
[[ "$metadata" =~ ^([0-9]+\.[0-9]+\.[0-9]+)\ ([0-9]+)$ ]] || exit 1
version=${BASH_REMATCH[1]}
build=${BASH_REMATCH[2]}
tag=${1:-v$version}
if [[ "${tag%%-*}" != "v$version" || ! "$tag" =~ ^v[0-9]+\.[0-9]+\.[0-9]+(-(alpha|beta|rc)\.[0-9]+)?$ ]]; then
  echo "Expected v$version or a numbered alpha, beta or rc of that version" >&2
  exit 1
fi
printf '%s %s\n' "$tag" "$build"
