import { spawnSync } from 'node:child_process'
import { createHash, createPrivateKey, generateKeyPairSync, randomUUID, X509Certificate } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { identifier } from './connection.ts'
import { requireThat } from './policy.ts'
import { nodeDirectory } from './runtime.ts'

export type PeerRole = 'a' | 'b'
export const serverName = 'planetary-peer.invalid'
const usage = { a: '1.3.6.1.5.5.7.3.2', b: '1.3.6.1.5.5.7.3.1' }
const privateFile = { flag: 'wx', mode: 0o600 } as const

function paths(role: PeerRole) {
  requireThat(role === 'a' || role === 'b')
  const dir = join(nodeDirectory(role), 'identity')
  mkdirSync(dir, { mode: 0o700, recursive: true })
  requireThat(realpathSync(dir) === dir && (lstatSync(dir).mode & 0o077) === 0, 'Protect the identity directory.')
  return { dir, key: join(dir, 'private.pem'), cert: join(dir, 'public.pem'), trust: join(dir, 'trust.json') }
}

function read(path: string, privateOnly = false) {
  const stat = lstatSync(path)
  requireThat(stat.isFile() && stat.size <= 16384 && (!privateOnly || (stat.mode & 0o077) === 0),
    'Invalid identity file or permissions.')
  return readFileSync(path, 'utf8')
}

function certificate(pem: string, role: PeerRole) {
  const cert = new X509Certificate(pem)
  requireThat(cert.toString().trim() === pem.trim().replaceAll('\r\n', '\n') &&
    cert.subject === cert.issuer && cert.verify(cert.publicKey) && !cert.ca &&
    cert.publicKey.asymmetricKeyDetails?.namedCurve === 'prime256v1' &&
    cert.keyUsage?.join() === usage[role] && cert.subjectAltName === 'DNS:' + serverName,
    'Expected the other Planetary role and an unmodified public certificate.')
  return cert
}

function current(cert: X509Certificate, now: number) {
  return cert.validFromDate.getTime() <= now && now < cert.validToDate.getTime()
}

// Only generation uses the installed OpenSSL CLI. No passwords, names or
// private key bytes in the command line, environment, launcher or log.
export function initialize(role: PeerRole, rotate = false) {
  const files = paths(role)
  requireThat(!existsSync(files.trust), 'Unpin the peer before replacing this identity.')
  requireThat(rotate ? existsSync(files.key) : !existsSync(files.key) && !existsSync(files.cert),
    'Check the existing identity before continuing.')
  const temp = mkdtempSync(join(files.dir, 'new-'))
  try {
    const key = join(temp, 'private.pem'), config = join(temp, 'request.cnf')
    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
    writeFileSync(key, privateKey.export({ format: 'pem', type: 'pkcs8' }), privateFile)
    writeFileSync(config, `[req]
prompt=no
distinguished_name=subject
x509_extensions=ext
[subject]
CN=${serverName}
[ext]
basicConstraints=critical,CA:FALSE
keyUsage=critical,digitalSignature
extendedKeyUsage=${role === 'a' ? 'clientAuth' : 'serverAuth'}
subjectAltName=DNS:${serverName}
`, privateFile)
    const result = spawnSync('openssl', ['req', '-new', '-x509', '-sha256', '-days', '90',
      '-key', key, '-config', config], { encoding: 'utf8', timeout: 10000 })
    requireThat(result.status === 0, 'Certificate generation requires a working OpenSSL installation.')
    const cert = certificate(result.stdout, role)
    requireThat(cert.checkPrivateKey(privateKey) && current(cert, Date.now()))
    writeFileSync(join(temp, 'public.pem'), cert.toString(), privateFile)
    renameSync(key, files.key)
    renameSync(join(temp, 'public.pem'), files.cert)
    return publicIdentity(role)
  } finally { rmSync(temp, { recursive: true, force: true }) }
}

export function publicIdentity(role: PeerRole) {
  const { cert: path } = paths(role)
  const cert = certificate(read(path), role)
  return { path, fingerprint: cert.fingerprint256, expires: cert.validToDate.toISOString() }
}

// Pin only after an independent fingerprint comparison. Re-enrollment
// creates a new local generation, even for the same certificate.
export function pin(role: PeerRole, path: string, expected: string) {
  const files = paths(role)
  const local = certificate(read(files.cert), role)
  const peer = certificate(read(path), role === 'a' ? 'b' : 'a')
  requireThat(current(local, Date.now()) && current(peer, Date.now()) &&
    peer.fingerprint256 === expected && !peer.publicKey.equals(local.publicKey), 'Check the peer fingerprint and validity.')
  const record = { local: local.fingerprint256, peer: peer.toString(), generation: randomUUID() }
  writeFileSync(files.trust, JSON.stringify(record), privateFile)
}

export function unpin(role: PeerRole) {
  unlinkSync(paths(role).trust)
}

// The single-operator demo provisions its own pair only on a fresh install.
// A missing pin, changed certificate or partial setup must never self-heal.
export function prepareDemo() {
  const fresh = (['a', 'b'] as const).every(role => {
    const { key, cert, trust } = paths(role)
    return ![key, cert, trust].some(file => existsSync(file))
  })
  if (!fresh) return
  const a = initialize('a'), b = initialize('b')
  pin('a', b.path, b.fingerprint)
  pin('b', a.path, a.fingerprint)
}

export function loadIdentity(role: PeerRole) {
  const files = paths(role)
  const key = read(files.key, true), cert = read(files.cert)
  const local = certificate(cert, role)
  requireThat(local.checkPrivateKey(createPrivateKey(key)), 'The local identity does not match its key.')
  if (!existsSync(files.trust)) return undefined
  const trust = read(files.trust, true)
  const record = JSON.parse(trust)
  const peer = certificate(record.peer, role === 'a' ? 'b' : 'a')
  requireThat(record.local === local.fingerprint256 && typeof record.generation === 'string' &&
    !peer.publicKey.equals(local.publicKey), 'Pairing does not match this node.')
  const generation: string = record.generation
  identifier(generation)
  const binding = createHash('sha256').update(trust).digest('hex')
  function active() {
    try {
      const now = Date.now()
      return current(local, now) && current(peer, now) && read(files.trust, true) === trust &&
        read(files.cert) === cert && read(files.key, true) === key
    } catch { return false }
  }
  return { key, cert, ca: peer.toString(), fingerprint: peer.fingerprint256, binding, generation, active }
}

export type Identity = NonNullable<ReturnType<typeof loadIdentity>>
