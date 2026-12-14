import { fork, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { runtime } from '../src/storage.ts'

process.umask(0o077)
const root = runtime()
const [checkout, dependencies] = process.argv.slice(2)
if (checkout) console.log('Resonance signed local index · fixture fingerprints · simulated task transport')
const base = Number(process.env.PLANETARY_PORT || 4730)
if (!Number.isInteger(base) || base < 1024 || base > 65532) throw new Error('Invalid base port')
const key = () => randomBytes(32).toString('hex')
const advisor = key(), mail = key()
const children: ChildProcess[] = []
const links: string[] = []
function stop(code: number) {
  for (const child of children) child.kill()
  process.exit(code)
}
process.on('SIGINT', () => stop(0))
process.on('SIGTERM', () => stop(0))
for (const [i, role] of ['a','b','c'].entries()) {
  const token = key()
  const child = fork(new URL('../src/server.ts', import.meta.url), [role], {
    env: { OWNER: token, BASE: String(base), PLANETARY_RUNTIME: root,
      RESONANCE_CHECKOUT: role === 'b' ? checkout : undefined,
      RESONANCE_DEPENDENCIES: role === 'b' ? dependencies : undefined,
      ADVISOR: role === 'c' ? undefined : advisor, MAIL: role === 'b' ? undefined : mail }
  })
  children.push(child)
  child.once('exit', () => stop(1))
  await new Promise<void>(ready => child.once('message', () => ready()))
  const label = ['Alex · Organize a visit', 'Lee · Offer venue advice', 'Sam · Open test mail'][i]
  links.push(`<p><a target="_blank" rel="noreferrer" href="http://127.0.0.1:${base + i}/#${token}">${label}</a></p>`)
}
const file = join(root, 'planetary-demo.html')
writeFileSync(file, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Planetary · Local rehearsal</title>
<style>body{background:#f5f5ee;color:#223a31;font:18px/1.6 system-ui;margin:10vh auto;max-width:36rem;padding:1rem}
a{display:block;color:white;background:#235849;border-radius:12px;padding:1rem;text-decoration:none}
a:hover,a:focus{background:#173830}</style>
<h1>Planetary</h1><p>Local rehearsal · Synthetic data only</p>
<p>Open each perspective in a separate tab. Publish Lee’s offer, then start a project as Alex.</p>
${links.join('')}<small>Developer access to all three roles. Keep this page private. Reopen it after each restart.</small></html>`,
  { mode: 0o600 })
console.log('Open the private local launcher:', pathToFileURL(file).href)
