import { spawnSync } from 'node:child_process'
import { createHash, createPrivateKey, generateKeyPairSync, randomUUID, X509Certificate } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { identifier } from './connection.ts'
import { requireThat } from './policy.ts'
import { defaultPeer, nodeDirectory, peerNames } from './runtime.ts'

export type PeerRole = 'a' | 'b'
export const serverName = 'planetary-peer.invalid'
const usage = { a: '1.3.6.1.5.5.7.3.2', b: '1.3.6.1.5.5.7.3.1' }
const privateFile = { flag: 'wx', mode: 0o600 } as const

function paths(role: PeerRole, name: string) {
  requireThat(role === 'a' || role === 'b')
  const dir = join(nodeDirectory(role, name), 'identity')
  mkdirSync(dir, { mode: 0o700, recursive: true })
  requireThat(realpathSync(dir) === dir && (lstatSync(dir).mode & 0o077) === 0, 'Protect the identity directory.')
  return { dir, key: join(dir, 'private.pem'), cert: join(dir, 'public.pem'), trust: join(dir, 'trust.json') }
}

function read(path: string, privateOnly = false) {
  const stat = lstatSync(path)
  requireThat(stat.isFile() && stat.nlink === 1 && stat.size <= 16384 && (!privateOnly || (stat.mode & 0o077) === 0),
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
export function initialize(role: PeerRole, rotate = false, name = defaultPeer) {
  const files = paths(role, name)
  requireThat(!existsSync(files.trust), 'Unpin this peer before replacing its identity.')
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
    return publicIdentity(role, name)
  } finally { rmSync(temp, { recursive: true, force: true }) }
}

export function publicIdentity(role: PeerRole, name = defaultPeer) {
  const { cert: path } = paths(role, name)
  const cert = certificate(read(path), role)
  return { path, fingerprint: cert.fingerprint256, expires: cert.validToDate.toISOString() }
}

// Pin only after an independent fingerprint comparison. Re-enrollment
// creates a new local generation, even for the same certificate.
export function pin(role: PeerRole, path: string, expected: string, name = defaultPeer, port?: number) {
  const files = paths(role, name)
  const local = certificate(read(files.cert), role)
  const peer = certificate(read(path), role === 'a' ? 'b' : 'a')
  requireThat(current(local, Date.now()) && current(peer, Date.now()) &&
    peer.fingerprint256 === expected && !peer.publicKey.equals(local.publicKey), 'Check the peer fingerprint and validity.')
  requireThat(name === defaultPeer ? port === undefined : validPort(port), 'Choose a dedicated peer port.')
  for (const other of peerNames(role)) {
    if (other === name) continue
    const existing = loadIdentity(role, other)
    if (!existing) continue
    requireThat(!new X509Certificate(existing.ca).publicKey.equals(peer.publicKey) &&
      !new X509Certificate(existing.cert).publicKey.equals(local.publicKey), 'Use separate keys for every pairing.')
    requireThat(port === undefined || existing.port !== port, 'This peer port is already in use.')
  }
  const record = { local: local.fingerprint256, peer: peer.toString(), generation: randomUUID(), port }
  writeFileSync(files.trust, JSON.stringify(record), privateFile)
}

function validPort(port: unknown): port is number {
  return typeof port === 'number' && Number.isInteger(port) && port >= 1024 && port <= 65535
}

export function unpin(role: PeerRole, name = defaultPeer) {
  unlinkSync(paths(role, name).trust)
}

// The single-operator demo provisions its own pair only on a fresh install.
// A missing pin, changed certificate or partial setup must never self-heal.
export function prepareDemo() {
  const roles = ['a', 'b'] as const
  for (const role of roles) {
    requireThat(peerNames(role).every(name => name === defaultPeer), 'Use independent launchers for named peers.')
  }
  const fresh = roles.every(role => {
    const { key, cert, trust } = paths(role, defaultPeer)
    return ![key, cert, trust].some(file => existsSync(file))
  })
  if (!fresh) return
  const a = initialize('a'), b = initialize('b')
  pin('a', b.path, b.fingerprint)
  pin('b', a.path, a.fingerprint)
}

export function loadIdentity(role: PeerRole, name = defaultPeer) {
  const files = paths(role, name)
  const key = read(files.key, true), cert = read(files.cert)
  const local = certificate(cert, role)
  requireThat(local.checkPrivateKey(createPrivateKey(key)), 'The local identity does not match its key.')
  if (!existsSync(files.trust)) return undefined
  const trust = read(files.trust, true)
  const record = JSON.parse(trust)
  const peer = certificate(record.peer, role === 'a' ? 'b' : 'a')
  requireThat(record.local === local.fingerprint256 && typeof record.generation === 'string' &&
    !peer.publicKey.equals(local.publicKey), 'Pairing does not match this node.')
  const port: number | undefined = record.port
  requireThat(name === defaultPeer ? port === undefined : validPort(port), 'Invalid peer port.')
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
  return { key, cert, port, ca: peer.toString(), fingerprint: peer.fingerprint256, binding, generation, active }
}

export type Identity = NonNullable<ReturnType<typeof loadIdentity>>
