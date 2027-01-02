import { privateWindowsFiles } from './windows-private.ts'
import { spawnSync } from 'node:child_process'
import { createHash, createPrivateKey, generateKeyPairSync, randomUUID, X509Certificate } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createSigner, openSigner, commitment, platformProtection, type Protection } from './signer.ts'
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
  if(process.platform==='win32'){
    privateWindowsFiles([dir],!existsSync(dir))
    requireThat(realpathSync(dir)===dir&&lstatSync(dir).isDirectory())
  }else{
    mkdirSync(dir, { mode: 0o700, recursive: true })
    requireThat(realpathSync(dir) === dir && (lstatSync(dir).mode & 0o077) === 0, 'Protect the identity directory.')
  }
  return { dir, tpm: join(dir, 'tpm-required'), hardware: join(dir, 'enclave-required'), loss: join(dir, 'key-lost'), legacy: join(dir, 'private.pem'), key: join(dir, 'private.json'), cert: join(dir, 'public.pem'), trust: join(dir, 'trust.json') }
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
  if(privateOnly&&process.platform==='win32')privateWindowsFiles([path])
  requireThat(stat.isFile() && stat.nlink === 1 && stat.size <= 16384 && (!privateOnly || process.platform==='win32' || (stat.mode & 0o077) === 0),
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
  const tpm = existsSync(files.tpm), enclave = existsSync(files.hardware)
  requireThat(!(tpm && enclave), 'Conflicting protection requirements.')
  return tpm ? 'tpm' : enclave ? 'enclave' : 'software'
}

export function localProtection(role: PeerRole, name: string) {
  return policy(paths(role, name))
}

function unlock(role: PeerRole, record: string, local: X509Certificate, protection: Protection) {
  const hash = signingHash(local)
  const signer = openSigner(record, protection, role)
  requireThat(commitment(signer.publicKey) === hash && local.checkPrivateKey(createPrivateKey(signer.key)),
    'The local keys do not match the certificate.')
  return { ...signer, protection }
}

function current(cert: X509Certificate, now: number) {
  return cert.validFromDate.getTime() <= now && now < cert.validToDate.getTime()
}

// Only generation uses the installed OpenSSL CLI. No passwords, names or
// private key bytes in the command line, environment, launcher or log.
export function initialize(role: PeerRole, rotate = false, name = defaultPeer, protection: Protection = platformProtection) {
  return generate(role, name, rotate ? 'rotate' : 'init', protection)
}

// Losing a private key confers no right to resume a relationship. Keep
// the old public certificate as evidence of which workspace is being reset.
export function recover(role: PeerRole, name = defaultPeer, protection: Protection = platformProtection) {
  return generate(role, name, 'recover', protection)
}

function generate(role: PeerRole, name: string, operation: 'init' | 'rotate' | 'recover', protection: Protection) {
  const files = paths(role, name)
  requireThat(!existsSync(files.trust), 'Unpin this peer before replacing its identity.')
  const previous = policy(files)
  requireThat(previous === 'software' || protection === previous, 'Keep the original device protection for this identity.')
  requireThat(previous === protection || !lstatSync(join(nodeDirectory(role, name), 'memory-key.json'), { throwIfNoEntry: false }),
    'This workspace has an independent notebook key. Keep its protection or initialize a new workspace.')
  if (existsSync(files.key) && previous === 'software') {
    requireThat(JSON.parse(read(files.key, true)).protection === 'software',
      'A protected identity cannot be replaced without its original policy.')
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
    const { record, publicKey } = createSigner(protection, tls, role)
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
    // Linux Node subprocess stdin can be a socket. Convert it to an
    // anonymous pipe for OpenSSL. Only fixed code reaches the shell.
    const args = ['req', '-new', '-x509', '-sha256', '-days', '90', '-key', '/dev/stdin', '-config', config]
    const options = { input: tls, encoding: 'utf8' as const, timeout: 10000, env: { PATH: '/usr/bin:/bin' } }
    function windowsCertificate(){
      // Software-only loopback rehearsal. Git for Windows req cannot open
      // /dev/stdin. The same key already exists in this private staging
      // directory in private.json. Remove the PEM before installing the pair.
      requireThat(protection==='software')
      const git=join(process.env.ProgramFiles!,'Git')
      const bin=['mingw64','usr'].map(d=>join(git,d,'bin','openssl.exe')).find(path=>existsSync(path))
      requireThat(bin,'Install Git for Windows with OpenSSL to rehearse local pairing.')
      privateWindowsFiles([temp,key])
      const pem=join(temp,'local.pem')
      writeFileSync(pem,tls,privateFile)
      try{
        return spawnSync(bin,args.map(arg=>arg==='/dev/stdin'?'local.pem':arg===config?'request.cnf':arg),
          {cwd:temp,encoding:'utf8',timeout:10000,windowsHide:true,env:{SystemRoot:process.env.SystemRoot,
            PATH:join(process.env.SystemRoot!,'System32'),OPENSSL_CONF:'NUL'}})
      }finally{unlinkSync(pem)}
    }
    const result = process.platform==='win32'?windowsCertificate():process.platform === 'linux'
      ? spawnSync('/bin/sh', ['-c', '/usr/bin/cat | /usr/bin/openssl "$@"', 'planetary', ...args], options)
      : spawnSync('/usr/bin/openssl', args, options)
    requireThat(result.status === 0, 'Certificate generation requires a working OpenSSL installation.')
    const cert = certificate(result.stdout, role)
    requireThat(cert.checkPrivateKey(privateKey) && current(cert, Date.now()))
    unlock(role, record, cert, protection)
    if (protection !== 'software' && previous === 'software') {
      writeFileSync(protection === 'tpm' ? files.tpm : files.hardware, 'v1\n', privateFile)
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
  const protection = policy(files)
  requireThat(JSON.parse(read(files.key, true)).protection === protection,
    'Key protection changed during setup. Complete rotation before using this identity.')
  return { path, protection, fingerprint: cert.fingerprint256, expires: cert.validToDate.toISOString() }
}

// Pin only after an independent fingerprint comparison. Re-enrollment
// creates a new local generation, even for the same certificate.
export function pin(role: PeerRole, path: string, expected: string, name = defaultPeer, port?: number, address?: string) {
  const files = paths(role, name)
  const local = certificate(read(files.cert), role)
  requireThat(!lost(files), 'Check the local key before pairing.')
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
  unlock(role, read(files.key, true), local, policy(files))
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
    const { key, legacy, cert, trust, loss, hardware, tpm } = paths(role, defaultPeer)
    return ![key, legacy, cert, trust, loss, hardware, tpm].some(file => existsSync(file))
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
  // hardware. Private routes require local device signing. TPM sealing
  // protects keys only at rest and does not qualify for that policy.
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
  function open() {
    requireThat(active(), 'Pairing is no longer active.')
    const signer = unlock(role, record, local, protection)
    requireThat(active(), 'Pairing changed during unlock.')
    return { ...pairing, ...signer }
  }
  return { ...pairing, open }
}

export function loadIdentity(role: PeerRole, name = defaultPeer) {
  return readPairing(role, name)?.open()
}

export type Identity = NonNullable<ReturnType<typeof loadIdentity>>
