import { randomUUID } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, realpathSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Role } from './contracts.ts'
import { requireThat } from './policy.ts'

export const repo = fileURLToPath(new URL('../', import.meta.url))
function ownerControlled(dir: string) {
  const stat = lstatSync(dir)
  requireThat(stat.isDirectory() && (!process.getuid || (stat.uid === process.getuid() &&
    (stat.mode & 0o022) === 0)), 'Choose a runtime writable only by its owner.')
}

export function runtime() {
  const root = resolve(process.env.PLANETARY_RUNTIME || resolve(repo, '../runtime'))
  let ancestor = root
  while (!existsSync(ancestor)) ancestor = dirname(ancestor)
  const canonical = resolve(realpathSync(ancestor), relative(ancestor, root))
  for (const project of [repo, resolve(repo, '../resonance')]) {
    const excluded = existsSync(project) ? realpathSync(project) : resolve(project)
    requireThat(!(canonical + sep).startsWith(excluded + sep), 'Choose a runtime outside the repositories.')
  }
  mkdirSync(root, { recursive: true, mode: 0o700 })
  requireThat(realpathSync(root) === canonical)
  ownerControlled(canonical)
  return canonical
}

export function nodeDirectory(role: Role) {
  const dir = resolve(runtime(), 'node-' + role)
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  requireThat(realpathSync(dir) === dir)
  ownerControlled(dir)
  return dir
}

// Replace the directory entry, never follow or reuse an old launcher's mode.
export function writeLauncher(file: string, html: string) {
  const temp = file + '.' + randomUUID()
  writeFileSync(temp, html, { flag: 'wx', mode: 0o600 })
  renameSync(temp, file)
}
