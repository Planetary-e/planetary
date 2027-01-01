// Private child of Planetary.app. Never print the owner link to a terminal.
import {existsSync,fstatSync, unlinkSync, lstatSync} from 'node:fs'
import {join} from 'node:path'
import {github} from '../src/eight/project-change.ts'
import {personalMail} from '../src/eight/project-tools.ts'
import {firstOwner} from '../scripts/first-owner.ts'
import {localOptions} from '../scripts/owner-connections.ts'
import {macPlan,occupiedPlan} from '../src/eight/mac-plan.ts'
import {runtime,nodeDirectory} from '../src/runtime.ts'

process.umask(0o077)
if (!fstatSync(0).isFIFO() || !fstatSync(1).isFIFO() || !process.env.PLANETARY_RUNTIME) process.exit(1)
const root = runtime()
if (lstatSync(root).mode & 0o077) process.exit(1)
process.env.PLANETARY_RECOVERY_DIR = join(root, 'recovery')
process.env.PLANETARY_RECOVERY_WITNESS_DIR = join(root, 'witness')
process.env.PLANETARY_RUNTIME = join(root, 'workspace')
const daily = process.argv.includes('--daily')
const connect = daily ? async()=>{throw Error('Public workspace only')} : localOptions().connect
const personal = process.argv.includes('--personal')
const setup = {}
if(personal&&!daily){
  const prior = join(root,'..','Mac Preview','workspace','node-a','peer-first-owner')
  if(existsSync(join(prior,'chatgpt','session')))setup.macConnection=()=>macPlan(prior)
}else{
  const owner=nodeDirectory('a','first-owner')
  try{setup.chat=macPlan(owner)}catch{setup.chat=occupiedPlan()}
}
const app = await firstOwner(undefined, true, {}, undefined, {connect,disableCompanion:true,developmentRoot:root}, undefined, setup, personal,daily?{daily:true}:{github:personal?github():undefined,outbox:()=>personalMail(root)})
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
