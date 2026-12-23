import { randomUUID } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readdirSync, realpathSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Role } from './contracts.ts'
import { requireThat } from './policy.ts'

export const repo = fileURLToPath(new URL('../', import.meta.url))
// Optional model assets stay outside both the app bundle and the private workspace.
export const modelDirectory = resolve(process.env.PLANETARY_MODELS || resolve(repo, '../models'))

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

export const defaultPeer = 'default'

export function checkPeerName(name: string) {
  requireThat(/^[a-z][a-z0-9-]{0,30}$/.test(name), 'Use a short lowercase local peer name.')
}

function directory(dir: string) {
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  requireThat(realpathSync(dir) === dir)
  ownerControlled(dir)
  return dir
}

// The original two-node profile keeps its paths. Never use a peer-supplied
// name to choose a directory. Only local enrollment creates a named workspace.
export function nodeDirectory(role: Role, name = defaultPeer) {
  checkPeerName(name)
  const root = directory(resolve(runtime(), 'node-' + role))
  if (name === defaultPeer) return root
  requireThat(role !== 'c')
  return directory(resolve(root, 'peer-' + name))
}

function hasProfile(dir: string) {
  return ['identity/tpm-required', 'identity/enclave-required', 'identity/key-lost', 'identity/private.json', 'identity/private.pem', 'identity/public.pem', 'identity/trust.json', 'planetary-demo.sqlite']
    .some(file => existsSync(resolve(dir, file)))
}

export function peerNames(role: Role) {
  if (role === 'c') return [defaultPeer]
  const root = nodeDirectory(role)
  const names: string[] = []
  if (hasProfile(root)) {
    names.push(defaultPeer)
  }
  for (const entry of readdirSync(root).sort()) {
    if (!entry.startsWith('peer-')) continue
    const name = entry.slice(5)
    checkPeerName(name)
    requireThat(name !== defaultPeer)
    const dir = nodeDirectory(role, name)
    if (hasProfile(dir)) names.push(name)
  }
  return names
}

// Replace the directory entry, never follow or reuse an old launcher's mode.
export function writeLauncher(file: string, html: string) {
  const temp = file + '.' + randomUUID()
  writeFileSync(temp, html, { flag: 'wx', mode: 0o600 })
  renameSync(temp, file)
}
