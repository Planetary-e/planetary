import { existsSync, renameSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { defaultPeer, peerNames, runtime } from '../src/runtime.ts'

const root = runtime()
for (const role of ['a','b'] as const) {
  if (peerNames(role).some(name => name !== defaultPeer)) {
    throw Error('This reset is for the combined demo only. Leave independent peer histories and mail intact.')
  }
}
const archive = resolve(root, 'previous-demo-' + Date.now())
mkdirSync(archive, { mode: 0o700 })
for (const role of ['a', 'b', 'c']) {
  const file = resolve(root, 'node-' + role, 'planetary-demo.sqlite')
  if (existsSync(file)) renameSync(file, resolve(archive, role + '.sqlite'))
}
console.log('Archived local synthetic stores in', archive)
