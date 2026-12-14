import { spawnSync } from 'node:child_process'
import { createHash, createPrivateKey, generateKeyPairSync, randomUUID, X509Certificate } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createSigner, openSigner, commitment, type Protection } from './signer.ts'
import { checkAddress, loopback } from './peer-route.ts'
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
  return { dir, hardware: join(dir, 'enclave-required'), loss: join(dir, 'key-lost'), legacy: join(dir, 'private.pem'), key: join(dir, 'private.json'), cert: join(dir, 'public.pem'), trust: join(dir, 'trust.json') }
}

// A restored file must not silently revive a pairing after observed loss.
// Clear this marker only after generating a fresh key without any pin.
function lost(files: ReturnType<typeof paths>) {
  if (existsSync(files.loss)) return true
  if (lstatSync(files.key, { throwIfNoEntry: false }) || !existsSync(files.cert)) return false
  try { writeFileSync(files.loss, 'New key required.\n', privateFile) }
  catch (error) { if (!existsSync(files.loss)) throw error }
  return true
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

// Commit to the second public key inside the pinned, signed certificate.
// No second fingerprint or public key lookup is needed.
function optionalHash(cert: X509Certificate) {
  return /^OU=planetary1-([A-Za-z0-9_-]{43})$/m.exec(cert.subject)?.[1]
}

function signingHash(cert: X509Certificate) {
  const match = optionalHash(cert)
  requireThat(match, 'Legacy certificate. Unpin and rotate both identities before pairing.')
  return match
}

// The local protection policy survives key loss. Never disclose a device
// type in a certificate or trust a peer to attest its own hardware.
function policy(files: ReturnType<typeof paths>): Protection {
  return existsSync(files.hardware) ? 'enclave' : 'software'
}

function unlock(record: string, local: X509Certificate, protection: Protection) {
  const hash = signingHash(local)
  const signer = openSigner(record, protection)
  requireThat(commitment(signer.publicKey) === hash && local.checkPrivateKey(createPrivateKey(signer.key)),
    'The local keys do not match the certificate.')
  return { ...signer, protection }
}

function current(cert: X509Certificate, now: number) {
  return cert.validFromDate.getTime() <= now && now < cert.validToDate.getTime()
}

// Only generation uses the installed OpenSSL CLI. No passwords, names or
// private key bytes in the command line, environment, launcher or log.
export function initialize(role: PeerRole, rotate = false, name = defaultPeer, protection: Protection = 'enclave') {
  return generate(role, name, rotate ? 'rotate' : 'init', protection)
}

// Losing a private key confers no right to resume a relationship. Keep
// the old public certificate as evidence of which workspace is being reset.
export function recover(role: PeerRole, name = defaultPeer, protection: Protection = 'enclave') {
  return generate(role, name, 'recover', protection)
}

function generate(role: PeerRole, name: string, operation: 'init' | 'rotate' | 'recover', protection: Protection) {
  const files = paths(role, name)
  requireThat(!existsSync(files.trust), 'Unpin this peer before replacing its identity.')
  requireThat(protection === 'enclave' || policy(files) === 'software',
    'An enclave identity cannot be replaced with a software key.')
  if (existsSync(files.key) && protection === 'software') {
    requireThat(JSON.parse(read(files.key, true)).protection === 'software',
      'An enclave identity cannot be replaced with a software key.')
  }
  const hasKey = existsSync(files.key) || existsSync(files.legacy)
  if (operation === 'recover') {
    requireThat(!hasKey && existsSync(files.cert),
      'Recovery requires a missing private key and the original public certificate.')
    certificate(read(files.cert), role)
  } else {
    requireThat(operation === 'rotate' ? hasKey : !hasKey && !existsSync(files.cert),
      'Check the existing identity before continuing.')
  }
  const temp = mkdtempSync(join(files.dir, 'new-'))
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
  const tls = Buffer.from(privateKey.export({ format: 'pem', type: 'pkcs8' }))
  try {
    const key = join(temp, 'private.json'), config = join(temp, 'request.cnf')
    const { record, publicKey } = createSigner(protection, tls)
    writeFileSync(key, record, privateFile)
    writeFileSync(config, `[req]
prompt=no
distinguished_name=subject
x509_extensions=ext
[subject]
CN=${serverName}
OU=planetary1-${commitment(publicKey)}
[ext]
basicConstraints=critical,CA:FALSE
keyUsage=critical,digitalSignature
extendedKeyUsage=${role === 'a' ? 'clientAuth' : 'serverAuth'}
subjectAltName=DNS:${serverName}
`, privateFile)
    // On Linux a child process's stdin may be a socket that OpenSSL
    // cannot reopen. The portable synthetic profile already stores this key.
    const pipe = protection === 'enclave' || process.platform === 'darwin'
    const source = pipe ? '/dev/stdin' : join(temp, 'test-key.pem')
    if (!pipe) writeFileSync(source, tls, privateFile)
    const result = spawnSync('openssl', ['req', '-new', '-x509', '-sha256', '-days', '90',
      '-key', source, '-config', config], { input: pipe ? tls : undefined, encoding: 'utf8', timeout: 10000 })
    requireThat(result.status === 0, 'Certificate generation requires a working OpenSSL installation.')
    const cert = certificate(result.stdout, role)
    requireThat(cert.checkPrivateKey(privateKey) && current(cert, Date.now()))
    unlock(record, cert, protection)
    if (protection === 'enclave' && !existsSync(files.hardware)) {
      writeFileSync(files.hardware, 'v1\n', privateFile)
    }
    writeFileSync(join(temp, 'public.pem'), cert.toString(), privateFile)
    renameSync(key, files.key)
    renameSync(join(temp, 'public.pem'), files.cert)
    if (existsSync(files.legacy)) unlinkSync(files.legacy)
    if (existsSync(files.loss)) unlinkSync(files.loss)
    return publicIdentity(role, name)
  } finally { tls.fill(0); rmSync(temp, { recursive: true, force: true }) }
}

export function publicIdentity(role: PeerRole, name = defaultPeer) {
  const files = paths(role, name)
  const path = files.cert
  const cert = certificate(read(path), role)
  signingHash(cert)
  return { path, protection: policy(files), fingerprint: cert.fingerprint256, expires: cert.validToDate.toISOString() }
}

// Pin only after an independent fingerprint comparison. Re-enrollment
// creates a new local generation, even for the same certificate.
export function pin(role: PeerRole, path: string, expected: string, name = defaultPeer, port?: number, address?: string) {
  const files = paths(role, name)
  const local = certificate(read(files.cert), role)
  requireThat(!lost(files), 'Check the local key before pairing.')
  unlock(read(files.key, true), local, policy(files))
  if (address !== undefined) {
    requireThat(name !== defaultPeer, 'Use a named workspace for explicit network routes.')
    checkAddress(address)
  }
  const peer = certificate(read(path), role === 'a' ? 'b' : 'a')
  requireThat(signingHash(local) !== signingHash(peer), 'Choose independent signing keys.')
  requireThat(current(local, Date.now()) && current(peer, Date.now()) &&
    peer.fingerprint256 === expected && !peer.publicKey.equals(local.publicKey), 'Check the peer fingerprint and validity.')
  requireThat(name === defaultPeer ? port === undefined : validPort(port), 'Choose a dedicated peer port.')
  for (const other of peerNames(role)) {
    if (other === name) continue
    const previous = paths(role, other)
    if (!existsSync(previous.trust)) continue
    const original = certificate(read(previous.cert), role)
    const existing = enrollment(role, other, previous, original)
    // An inactive legacy pairing still reserves its port and EC keys.
    requireThat(optionalHash(existing.peer) !== signingHash(peer) && optionalHash(original) !== signingHash(local) &&
      !existing.peer.publicKey.equals(peer.publicKey) &&
      !original.publicKey.equals(local.publicKey), 'Use separate keys for every pairing.')
    requireThat(port === undefined || existing.port !== port, 'This peer port is already in use.')
  }
  const record = { local: local.fingerprint256, peer: peer.toString(), generation: randomUUID(), port, address }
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
    const { key, legacy, cert, trust, loss, hardware } = paths(role, defaultPeer)
    return ![key, legacy, cert, trust, loss, hardware].some(file => existsSync(file))
  })
  if (!fresh) return
  const a = initialize('a', false, defaultPeer, 'software')
  const b = initialize('b', false, defaultPeer, 'software')
  pin('a', b.path, b.fingerprint)
  pin('b', a.path, a.fingerprint)
}

function enrollment(role: PeerRole, name: string, files: ReturnType<typeof paths>, local: X509Certificate) {
  const trust = read(files.trust, true)
  const record = JSON.parse(trust)
  const peer = certificate(record.peer, role === 'a' ? 'b' : 'a')
  requireThat(record.local === local.fingerprint256 && typeof record.generation === 'string' &&
    !peer.publicKey.equals(local.publicKey), 'Pairing does not match this node.')
  const port: number | undefined = record.port
  requireThat(name === defaultPeer ? port === undefined : validPort(port), 'Invalid peer port.')
  const address: string | undefined = record.address
  if (address !== undefined) {
    requireThat(name !== defaultPeer)
    checkAddress(address)
  }
  const generation: string = record.generation
  identifier(generation)
  const binding = createHash('sha256').update(trust).digest('hex')
  return { peer, port, address, generation, binding, trust }
}

export function readPairing(role: PeerRole, name = defaultPeer) {
  const files = paths(role, name)
  // A missing key disables this workspace without blocking unrelated peers.
  if (existsSync(files.legacy) || lost(files)) return undefined
  const record = read(files.key, true), cert = read(files.cert)
  const local = certificate(cert, role)
  if (!existsSync(files.trust)) return undefined
  const { peer, port, address, generation, binding, trust } = enrollment(role, name, files, local)
  const protection = policy(files)
  const peerHash = signingHash(peer)
  const physical = address !== undefined && address !== loopback
  // A certificate can commit to a public key, but cannot attest the peer's
  // hardware. Each node enforces hardware use locally on private routes.
  const allowed = !physical || protection === 'enclave'
  function active() {
    try {
      const now = Date.now()
      return policy(files) === protection && !lost(files) && current(local, now) && current(peer, now) && read(files.trust, true) === trust &&
        read(files.cert) === cert && read(files.key, true) === record
    } catch { return false }
  }
  const pairing = { role, localFingerprint: local.fingerprint256, protection, allowed,
    peerHash, cert, port, address, ca: peer.toString(),
    fingerprint: peer.fingerprint256, binding, generation, active }
  return { ...pairing, open: () => ({ ...pairing, ...unlock(record, local, protection) }) }
}

export function loadIdentity(role: PeerRole, name = defaultPeer) {
  return readPairing(role, name)?.open()
}

export type Identity = NonNullable<ReturnType<typeof loadIdentity>>
