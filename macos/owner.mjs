// Private child of Planetary.app. Never print the owner link to a terminal.
import {fstatSync, unlinkSync, lstatSync} from 'node:fs'
import {join} from 'node:path'
import {firstOwner} from '../scripts/first-owner.ts'
import {localOptions} from '../scripts/owner-connections.ts'
import {runtime} from '../src/runtime.ts'

process.umask(0o077)
if (!fstatSync(0).isFIFO() || !fstatSync(1).isFIFO() || !process.env.PLANETARY_RUNTIME) process.exit(1)
const root = runtime()
if (lstatSync(root).mode & 0o077) process.exit(1)
process.env.PLANETARY_RECOVERY_DIR = join(root, 'recovery')
process.env.PLANETARY_RECOVERY_WITNESS_DIR = join(root, 'witness')
process.env.PLANETARY_RUNTIME = join(root, 'workspace')
const {connect} = localOptions()
const app = await firstOwner(undefined, true, {}, undefined, {connect,disableCompanion:true}, undefined, {}, process.argv.includes('--personal'))
// The private pipe replaces the browser launcher. No reusable URL on disk.
unlinkSync(app.launcher)
let stopping = false
async function stop() {
  if (stopping) return
  stopping = true
  await app.close()
  process.exit(0)
}
process.once('SIGTERM', stop)
process.stdin.once('end', stop).resume()
process.stdout.once('error', stop)
process.stdout.write(app.url + '\n')
