import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto'
import { closeSync, constants, fstatSync, fsyncSync, lstatSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync, type Stats } from 'node:fs'
import { join } from 'node:path'
import type { PeerRole } from './identity.ts'
import { Blocked, requireThat } from './policy.ts'
import { nodeDirectory } from './runtime.ts'
import { enclaveMemory, type Protection } from './signer.ts'
import { sealKeys, unsealKeys } from './tpm.ts'

const unavailable = 'Notebook key unavailable. Check the original workspace, device and key protection.'
const limit = 32768

function privateFile(stat: Stats) {
  requireThat(stat.isFile() && stat.nlink === 1 && stat.size > 0 && stat.size <= limit &&
    (stat.mode & 0o7777) === 0o600 && process.getuid && stat.uid === process.getuid())
}

function read(file: string, entry: Stats) {
  privateFile(entry)
  const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const stat = fstatSync(fd)
    privateFile(stat)
    requireThat(stat.dev === entry.dev && stat.ino === entry.ino)
    return readFileSync(fd, 'utf8')
  } finally { closeSync(fd) }
}

// Each provider wraps an independent random seed. The TPM helper seals a pair
// of strings in a fresh authenticated box. Here they are a domain-bound
// workspace digest and the seed, never a TLS key or signing credential.
function wrap(role: PeerRole, protection: Protection, binding: string, key: string) {
  if (protection === 'enclave') return enclaveMemory({ op: 'memory-seal', binding, key })
  if (protection === 'tpm') return sealKeys(role, binding, key)
  return key // Synthetic loopback only. The file itself is sufficient to derive the notebook key.
}

function unwrap(role: PeerRole, protection: Protection, binding: string, sealed: string) {
  if (protection === 'enclave') return enclaveMemory({ op: 'memory-open', binding, sealed })
  if (protection === 'tpm') {
    const pair = unsealKeys(role, JSON.parse(sealed))
    requireThat(pair.tls === binding && typeof pair.secret === 'string')
    return pair.secret as string
  }
  return sealed
}

// The notebook holds the SQLite writer lock from before the existence
// check through publication. A crash can strand a private staging file,
// never a partially written key under the active name.
function publish(dir: string, file: string, serialized: string) {
  const temp = file + '.' + randomUUID() + '.tmp'
  const fd = openSync(temp, 'wx', 0o600)
  try {
    try {
      writeFileSync(fd, serialized)
      fsyncSync(fd)
      privateFile(fstatSync(fd))
    } finally { closeSync(fd) }
    requireThat(!lstatSync(file, { throwIfNoEntry: false }))
    renameSync(temp, file)
  } catch (error) {
    unlinkSync(temp)
    throw error
  }
  const folder = openSync(dir, constants.O_RDONLY | constants.O_DIRECTORY)
  try { fsyncSync(folder) } finally { closeSync(folder) }
}

// Only call on first write, migration or unlock. A missing key for an
// existing encrypted book is a loss, never permission to start over.
export function memoryKey(role: PeerRole, name: string, protection: Protection, existing: boolean): Buffer {
  try {
    requireThat((role === 'a' || role === 'b') && typeof existing === 'boolean' &&
      (protection === 'software' || protection === 'enclave' || protection === 'tpm'))
    const dir = nodeDirectory(role, name)
    const identity = join(dir, 'identity')
    const folder = lstatSync(identity, { throwIfNoEntry: false })
    requireThat(!folder || folder.isDirectory())
    for (const device of ['enclave', 'tpm']) {
      if (lstatSync(join(identity, device + '-required'), { throwIfNoEntry: false })) requireThat(device === protection)
    }
    const binding = createHash('sha256').update('Planetary/notebook/v1/' + role + '/' + name + '/' + protection).digest('base64')
    const file = join(dir, 'memory-key.json')
    const entry = lstatSync(file, { throwIfNoEntry: false })
    requireThat(entry || !existing)
    const raw = entry ? read(file, entry) : undefined
    let seed: Buffer | undefined
    try {
      let sealed: string
      if (raw !== undefined) {
        const record = JSON.parse(raw)
        requireThat(record.version === 1 && record.protection === protection && typeof record.sealed === 'string')
        sealed = record.sealed
      } else {
        seed = randomBytes(32)
        sealed = wrap(role, protection, binding, seed.toString('base64'))
      }
      // Check the device can recover the seed before publishing a new record.
      const encoded = unwrap(role, protection, binding, sealed)
      if (seed) requireThat(seed.toString('base64') === encoded)
      else seed = Buffer.from(encoded, 'base64')
      requireThat(seed.length === 32 && seed.toString('base64') === encoded)
      const check = createHmac('sha256', seed).update('check/' + binding + '/' + sealed).digest('base64')
      const serialized = JSON.stringify({ version: 1, protection, sealed, check })
      requireThat(serialized.length <= limit)
      if (raw !== undefined) requireThat(serialized === raw)
      else publish(dir, file, serialized)
      return createHmac('sha256', seed).update('key/' + binding).digest()
    } finally { seed?.fill(0) }
  } catch {
    // Neither malformed JSON fragments nor local key paths should reach a client.
    throw new Blocked(unavailable)
  }
}
