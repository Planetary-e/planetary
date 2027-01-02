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
