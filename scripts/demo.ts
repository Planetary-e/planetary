import { fork, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { runtime, writeLauncher } from '../src/runtime.ts'
import { prepareDemo } from '../src/identity.ts'

process.umask(0o077)
const args = process.argv.slice(2)
const general = args[0] === '--collaborate'
const deferred = general || args[0] === '--async'
const channel = deferred || args[0] === '--channel'
if (channel) {
  args.shift()
  if (!args[0]) throw Error('Supply the pinned Resonance checkout for this mode.')
  process.env.PLANETARY_RUNTIME = join(runtime(), general ? 'collaboration' : deferred ? 'resonance-async' : 'resonance-visit')
}
const independent = !channel && args[0] === '--node'
const selected = independent ? args[1] : undefined
if (independent && selected !== 'a' && selected !== 'b') throw Error('Choose a or b for an independent node.')
const privateNetwork = independent && args[2] === '--private-network'
if (privateNetwork) console.log('Private network enabled for explicitly enrolled peer routes only.')
const [checkout, dependencies] = args.slice(privateNetwork ? 3 : independent ? 2 : 0)
if (channel) console.log('Resonance · private peer channel · local synthetic rehearsal')
else if (checkout) console.log('Resonance signed local index · fixture fingerprints · mutually authenticated peer transport')
const base = Number(process.env.PLANETARY_PORT || 4730)
if (!Number.isInteger(base) || base < 1024 || base > 65531) throw new Error('Invalid base port')
const peerPort = Number(process.env.PLANETARY_PEER_PORT || base + 4)
if (!Number.isInteger(peerPort) || peerPort < 1024 || peerPort > 65535 ||
    (peerPort >= base && peerPort <= base + 3)) throw Error('Choose a separate peer port.')
if (independent && !process.env.PLANETARY_RUNTIME) throw Error('Set a separate PLANETARY_RUNTIME for this node.')
const root = runtime()
if (!independent) prepareDemo()
const relay = channel ? await (await import('../src/resonance-browser.mjs')).startRelay(root, checkout, dependencies, deferred, general) : undefined
const key = () => randomBytes(32).toString('hex')
const mail = key()
const children: ChildProcess[] = []
const links: string[] = []
let stopping = false
function stop(code: number) {
  if (stopping) return
  stopping = true
  for (const child of children) child.kill()
  if (relay) void relay.close().finally(() => process.exit(code))
  else process.exit(code)
}
process.on('SIGINT', () => stop(0))
process.on('SIGTERM', () => stop(0))
for (const [i, role] of ['a','b','c'].entries()) {
  if (independent && (selected === 'b' ? role !== 'b' : role === 'b')) continue
  const token = key()
  const child = fork(new URL('../src/server.ts', import.meta.url), [role], {
    env: { OWNER: token, PLANETARY_GENERAL: general ? '1' : undefined, BASE: String(base), PLANETARY_RUNTIME: root,
      PLANETARY_CHANNEL: role !== 'c' ? relay?.settings : undefined,
      RESONANCE_MODELS: general && role !== 'c' ? process.env.RESONANCE_MODELS : undefined,
      RESONANCE_CHECKOUT: role === 'b' || (channel && role === 'a') ? checkout : undefined,
      RESONANCE_DEPENDENCIES: role === 'b' || (channel && role === 'a') ? dependencies : undefined,
      PLANETARY_PRIVATE_NETWORK: privateNetwork && role !== 'c' ? '1' : undefined,
      PLANETARY_PEER_PORT: String(peerPort), MAIL: role === 'b' ? undefined : mail }
  })
  children.push(child)
  child.once('exit', () => stop(1))
  await new Promise<void>(ready => child.once('message', () => ready()))
  const label = general ? ['Alex · Start a collaboration', 'Lee · Offer knowledge', 'Sam · Open test mail'][i] : ['Alex · Organize a visit', 'Lee · Offer venue advice', 'Sam · Open test mail'][i]
  links.push(`<p><a target="_blank" rel="noreferrer" href="http://127.0.0.1:${base + i}/#${token}">${label}</a></p>`)
}
const file = join(root, selected ? 'planetary-' + selected + '.html' : 'planetary-demo.html')
writeLauncher(file, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Planetary · Local rehearsal</title>
<style>body{background:#f5f5ee;color:#223a31;font:18px/1.6 system-ui;margin:10vh auto;max-width:36rem;padding:1rem}
a{display:block;color:white;background:#235849;border-radius:12px;padding:1rem;text-decoration:none}
a:hover,a:focus{background:#173830}</style>
<h1>Planetary</h1><p>Local rehearsal · Synthetic data only${channel ? ' · Resonance channel' : ''}</p>
<p>${independent ? 'Select the intended peer workspace before publishing, connecting or sharing a task.' :
  general ? 'Use separate tabs. Set a private objective, offer knowledge or participate by test email.' :
  'Open each perspective in a separate tab. Publish Lee’s offer, then start a project as Alex.'}</p>
${links.join('')}<small>Developer access to the listed roles. Keep this page private. Reopen it after each restart.</small></html>`)
console.log('Open the private local launcher:', pathToFileURL(file).href)
