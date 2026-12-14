import { existsSync, renameSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { runtime } from '../src/storage.ts'

const root = runtime()
const archive = resolve(root, 'previous-demo-' + Date.now())
mkdirSync(archive, { mode: 0o700 })
for (const role of ['a', 'b', 'c']) {
  const file = resolve(root, 'node-' + role, 'planetary-demo.sqlite')
  if (existsSync(file)) renameSync(file, resolve(archive, role + '.sqlite'))
}
console.log('Archived local synthetic stores in', archive)
