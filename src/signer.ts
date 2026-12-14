import { execFile, spawnSync } from 'node:child_process'
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign, verify } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { requireThat } from './policy.ts'
import { repo } from './runtime.ts'
import type { PeerRole } from './identity.ts'
import { sealKeys, unsealKeys } from './tpm.ts'

export type Protection = 'enclave' | 'tpm' | 'software'
export const platformProtection: Protection = process.platform === 'linux' ? 'tpm' : 'enclave'
const hardwareError = 'Secure Enclave unavailable. Check this device, its lock state and the macOS 26+ Swift toolchain.'
let executable: string | undefined

// Compile trusted project source in a fresh private directory. Never run a
// helper supplied by a peer, restored profile, environment variable or PATH.
function helper() {
  if (executable) return executable
  requireThat(process.platform === 'darwin' && process.arch === 'arm64', hardwareError)
  const dir = mkdtempSync(join(tmpdir(), 'planetary-crypto-'))
  process.on('exit', () => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, 'enclave')
  const result = spawnSync('/usr/bin/swiftc', ['-target', 'arm64-apple-macosx26.0',
    join(repo, 'scripts/enclave.swift'), '-o', file], { timeout: 60000, stdio: 'ignore' })
  requireThat(result.status === 0, hardwareError)
  executable = file
  return file
}

function enclave(input: Record<string, string>): Record<string, string> {
  const request = Buffer.from(JSON.stringify(input))
  try {
    const result = spawnSync(helper(), [], { input: request, timeout: 4000, maxBuffer: 32768,
      env: { PATH: '/usr/bin:/bin' }, stdio: ['pipe', 'pipe', 'ignore'] })
    requireThat(result.status === 0, hardwareError)
    try { return JSON.parse(result.stdout.toString('utf8')) }
    finally { result.stdout.fill(0) }
  } finally { request.fill(0) }
}

export function enclaveMemory(request: { op: 'memory-seal', binding: string, key: string }
  | { op: 'memory-open', binding: string, sealed: string }) {
  const result = enclave(request)
  const value = request.op === 'memory-seal' ? result.sealed : result.key
  requireThat(typeof value === 'string' && value.length > 0, hardwareError)
  return value
}

// Once serving, signing runs asynchronously so an unavailable device
// cannot block the owner from cancelling or using another workspace.
function signHardware(sealed: string, message: Buffer) {
  requireThat(message.length === 32)
  return new Promise<Buffer>((resolve, reject) => {
    const fail = () => reject(new Error(hardwareError))
    const child = execFile(helper(), [], {
      timeout: 3500, maxBuffer: 32768, env: { PATH: '/usr/bin:/bin' }
    }, (error, output) => {
      if (error) return fail()
      try { resolve(Buffer.from(JSON.parse(output).signature, 'base64')) }
      catch { fail() }
    })
    child.stdin!.on('error', fail)
    child.stdin!.end(JSON.stringify({ op: 'sign', sealed, message: message.toString('base64') }))
  })
}

export const publicSize = 1952
export const signatureSize = 3309
// DER SubjectPublicKeyInfo header for id-ml-dsa-65 (2.16.840.1.101.3.4.3.18).
// CryptoKit supplies raw public keys. OpenSSL validates the SPKI and signature.
const spki = Buffer.from('308207b2300b0609608648016503040312038207a100', 'hex')

export function verifyProof(key: Buffer, message: Buffer, signature: Buffer) {
  requireThat(key.length === publicSize && message.length === 32 && signature.length === signatureSize)
  const publicKey = createPublicKey({ format: 'der', type: 'spki', key: Buffer.concat([spki, key]) })
  requireThat(publicKey.asymmetricKeyType === 'ml-dsa-65' && verify(null, message, publicKey, signature))
}

function softwarePublic(secret: string) {
  const der = createPublicKey(createPrivateKey(secret)).export({ format: 'der', type: 'spki' })
  requireThat(der.subarray(0, spki.length).equals(spki) && der.length === spki.length + publicSize)
  return der.subarray(spki.length)
}

export function commitment(publicKey: Buffer) {
  requireThat(publicKey.length === publicSize)
  return createHash('sha256').update(publicKey).digest('base64url')
}

export function createSigner(protection: Protection, tls: Buffer, role: PeerRole) {
  if (protection === 'enclave') {
    const { sealed, publicKey } = enclave({ op: 'create', tls: tls.toString('base64') })
    requireThat(sealed && publicKey, hardwareError)
    return { publicKey: Buffer.from(publicKey, 'base64'), record: JSON.stringify({ protection, sealed }) }
  }
  requireThat(protection === 'software' || protection === 'tpm')
  const secret = generateKeyPairSync('ml-dsa-65').privateKey.export({ format: 'pem', type: 'pkcs8' }).toString()
  const record = protection === 'tpm' ? sealKeys(role, tls.toString(), secret)
    : JSON.stringify({ protection, tls: tls.toString(), secret })
  return { publicKey: softwarePublic(secret), record }
}

export function openSigner(record: string, protection: Protection, role: PeerRole): {
  key: string, publicKey: Buffer, sign: (message: Buffer) => Buffer | Promise<Buffer>
} {
  const data = JSON.parse(record)
  requireThat(data.protection === protection)
  if (protection === 'enclave') {
    const { sealed } = data
    requireThat(typeof sealed === 'string' && Object.keys(data).sort().join() === 'protection,sealed')
    const { tls, publicKey } = enclave({ op: 'open', sealed })
    return { key: Buffer.from(tls, 'base64').toString(), publicKey: Buffer.from(publicKey, 'base64'),
      sign: (message: Buffer) => signHardware(sealed, message) }
  }
  requireThat(protection === 'software' || protection === 'tpm')
  const keys = protection === 'tpm' ? unsealKeys(role, data) : data
  requireThat(typeof keys.tls === 'string' && typeof keys.secret === 'string')
  const secret = createPrivateKey(keys.secret)
  return { key: keys.tls as string, publicKey: softwarePublic(keys.secret),
    sign: (message: Buffer) => sign(null, message, secret) }
}
