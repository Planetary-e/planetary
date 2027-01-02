#!/bin/bash
set -euo pipefail
for script in packaging/mac/*.sh packaging/mac/*.command; do bash -n "$script"; done
read -r tag build < <(bash packaging/mac/version.sh)
[[ "$build" =~ ^[0-9]+$ ]]
bash packaging/mac/version.sh "$tag-rc.1"
for wrong in main "$tag-extra" "${tag}0" "$tag/other"; do
  if bash packaging/mac/version.sh "$wrong" 2>/dev/null; then exit 1; fi
done
# Keep the release trigger separate from branch and pull request events.
node --input-type=module <<'JS'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const workflow = name => readFileSync('.github/workflows/'+name+'.yml','utf8')
const release = workflow('release')
assert.equal(release.split('\non:\n')[1].split('\npermissions:')[0], '  release:\n    types: [published]')
assert.match(release,/node macos\/build.mjs --versioned --voice/)
assert.doesNotMatch(release,/--daily|--clobber/)
assert.doesNotMatch(workflow('local-network'),/build:mac|build:daily|prepare-speech|macos\/build|release upload/)
JS
# Exercise the exact directory selection lines, without credentials or publication.
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
for platform in mac windows; do
  select_dir=$(grep -F -A1 "latest=\$(find verified -mindepth 1 -maxdepth 1 -type d -name \"$platform-" .github/workflows/release.yml)
  for layout in flat attempts; do
    root="$work/$platform-$layout"
    mkdir -p "$root/verified"
    expected=verified
    if [[ "$layout" == attempts ]]; then
      expected="verified/$platform-42-10"
      mkdir "$root/$expected" "$root/verified/$platform-42-9" "$root/verified/$platform-43-11"
    fi
    touch "$root/$expected/selected"
    (cd "$root" && GITHUB_RUN_ID=42 bash -eu -o pipefail -c "$select_dir"$'\ntest -f selected')
  done
done
