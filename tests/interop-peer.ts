// One synthetic operation. Both OSes use the production peer TLS stack.
// The byte bridge only carries the encrypted connection between loopbacks.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { createServer, connect, type Server } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Readable, Writable } from 'node:stream'
import { initialize, loadIdentity, pin, type PeerRole, type Identity } from '../src/identity.ts'
import { peerListener, postPeer } from '../src/peer-tls.ts'
import { simulator } from './simulator.ts'

const host = '127.0.0.1'

export function provision(role: PeerRole) {
  const local = initialize(role)
  assert.equal(local.protection, process.platform === 'linux' ? 'tpm' : 'enclave')
  const card = JSON.stringify({ cert: readFileSync(local.path, 'utf8'), pin: local.fingerprint })
  function enroll(remote: string) {
    // The test harness owns both disposable endpoints. Real operators
    // verify fingerprints independently and never import a test card.
    const peer = JSON.parse(remote)
    const path = join(process.env.PLANETARY_RUNTIME!, 'peer.pem')
    writeFileSync(path, peer.cert, { mode: 0o600, flag: 'wx' })
    pin(role, path, peer.pin)
    return loadIdentity(role)!
  }
  return { card, enroll }
}

async function listen(server: Server) {
  server.listen(0, host)
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  return address.port
}

export async function exchange(identity: Identity, input: Readable, output: Writable, ready: () => void) {
  const bridge = (socket: ReturnType<typeof connect>) => {
    input.pipe(socket).pipe(output)
    socket.once('close', () => { input.unpipe(socket); input.pause() })
  }
  if (identity.role === 'a') {
    const proxy = createServer(bridge)
    const port = await listen(proxy)
    try {
      ready()
      assert.deepEqual(await postPeer(port, identity, { operation: 'discover' }), { available: false })
    } finally { proxy.close() }
  } else {
    let calls = 0
    const server = peerListener(identity, async (req, res) => {
      const parts: Buffer[] = []
      for await (const chunk of req) parts.push(chunk)
      assert.deepEqual(JSON.parse(Buffer.concat(parts).toString()), { operation: 'discover' })
      calls++
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end('{"available":false}')
    })
    const port = await listen(server)
    try {
      const socket = connect(port, host)
      bridge(socket)
      ready()
      await once(socket, 'close')
      assert.equal(calls, 1)
    } finally { server.close() }
  }
}

if (process.platform === 'linux' && process.argv[2] === '--container') {
  await simulator()
  process.env.PLANETARY_RUNTIME = mkdtempSync(join(tmpdir(), 'linux-'))
  const role = process.argv[3]
  assert.ok(role === 'a' || role === 'b')
  const { card, enroll } = provision(role)
  const identity = enroll(readFileSync('/tmp/peer', 'utf8'))
  // Wait for the host to pin us before initiating a connection.
  if (role === 'a') {
    process.stdout.write(card + '\n')
    await once(process.stdin, 'data')
    process.stdin.pause()
  }
  await exchange(identity, process.stdin, process.stdout, () => {
    if (role === 'b') process.stdout.write(card + '\n')
  })
}
