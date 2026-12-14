import childProcess from 'node:child_process'
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { join } from 'node:path'
import { requireThat } from './policy.ts'
import { repo } from './runtime.ts'
import type { PeerRole } from './identity.ts'

const failure = 'TPM key unavailable. Check Linux TPM 2.0 access, Python system bindings and the original device.'

// One random key per relationship. The TPM protects the key at rest.
// Linux signs in software after unlock. No provider or device override.
function transform(operation: 1 | 2, bytes: Buffer) {
  requireThat(process.platform === 'linux' && bytes.length > 0 && bytes.length < 4096, failure)
  const input = Buffer.concat([Buffer.from([operation]), bytes])
  try {
    const result = childProcess.spawnSync('/usr/bin/python3', ['-I', '-B', join(repo, 'scripts/tpm.py')], {
      env: { PATH: '/usr/bin:/bin' }, input, stdio: ['pipe', 'pipe', 'ignore'], timeout: 5000, maxBuffer: 4096
    })
    requireThat(result.status === 0 && (operation === 1 ? result.stdout.length > 32 : result.stdout.length === 32), failure)
    return result.stdout
  } finally { input.fill(0) }
}

function context(role: PeerRole, blob: Buffer) {
  return Buffer.concat([Buffer.from('Planetary/tpm2/aes256gcm/v1/' + role + '\0'), blob])
}

export function sealKeys(role: PeerRole, tls: string, secret: string) {
  const key = randomBytes(32)
  const plaintext = Buffer.from(JSON.stringify({ tls, secret }))
  try {
    const blob = transform(1, key)
    const iv = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', key, iv)
    cipher.setAAD(context(role, blob))
    const box = Buffer.concat([iv, cipher.update(plaintext), cipher.final(), cipher.getAuthTag()])
    return JSON.stringify({ protection: 'tpm', version: 1, blob: blob.toString('base64'), box: box.toString('base64') })
  } finally { key.fill(0); plaintext.fill(0) }
}

function decode(value: unknown) {
  requireThat(typeof value === 'string' && value.length < 16384, failure)
  const bytes = Buffer.from(value, 'base64')
  requireThat(bytes.toString('base64') === value && bytes.length > 32, failure)
  return bytes
}

export function unsealKeys(role: PeerRole, record: Record<string, unknown>) {
  requireThat(record.version === 1 && record.protection === 'tpm' &&
    Object.keys(record).sort().join() === 'blob,box,protection,version', failure)
  const blob = decode(record.blob), box = decode(record.box)
  const key = transform(2, blob)
  try {
    const cipher = createDecipheriv('aes-256-gcm', key, box.subarray(0, 12))
    cipher.setAAD(context(role, blob))
    cipher.setAuthTag(box.subarray(-16))
    const plaintext = cipher.update(box.subarray(12, -16))
    try {
      cipher.final()
      return JSON.parse(plaintext.toString())
    } finally { plaintext.fill(0) }
  } finally { key.fill(0) }
}
