import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer, request } from 'node:https'
import { TLSSocket } from 'node:tls'
import { loadIdentity, prepareDemo, serverName, unpin, type Identity } from '../src/identity.ts'
import { hybridGroup, peerListener, postPeer } from '../src/peer-tls.ts'
import { proofSize, prove } from '../src/channel-proof.ts'

test('pinned TLS alone, substituted signers and replayed proofs cannot reach the peer handler', async t => {
  const previous = process.env.PLANETARY_RUNTIME
  const root = mkdtempSync(join(tmpdir(), 'planetary-channels-'))
  t.after(() => {
    if (previous === undefined) delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME = previous
    rmSync(root, { force: true, recursive: true })
  })
  function pair(name: string) {
    process.env.PLANETARY_RUNTIME = join(root, name)
    prepareDemo()
    return { a: loadIdentity('a')!, b: loadIdentity('b')! }
  }
  const other = pair('other')
  const { a, b } = pair('peers')
  let operations = 0
  async function listen(server: ReturnType<typeof createServer>) {
    t.after(() => { server.close() })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const address = server.address()
    assert.ok(address && typeof address !== 'string')
    return address.port
  }
  const serve = (who: Identity) => listen(peerListener(who, (req, res) => {
    operations++
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end('true')
  }))
  const port = await serve(b)
  const packet = { operation: 'discover' }
  const credentials = { cert: a.cert, key: a.key, ca: b.cert, servername: serverName,
    ecdhCurve: hybridGroup, host: '127.0.0.1', port }
  // Exercise an actual mutually authenticated TLS socket with no PQ proof,
  // then reflection of a signature made for the opposite protocol role.
  for (const direct of [true, false]) {
    let secured = false
    await assert.rejects(new Promise((resolve, reject) => {
      const req = request({ ...credentials, agent: false, method: 'POST', signal: AbortSignal.timeout(3000),
        path: direct ? '/peer' : '/identity', headers: { 'Content-Type': 'application/octet-stream',
          'Content-Length': direct ? 2 : proofSize } }, resolve)
      req.on('error', reject)
      req.once('socket', socket => socket.once('secureConnect', async () => {
        if (!(socket instanceof TLSSocket && socket.authorized)) return req.destroy()
        secured = true
        req.end(direct ? '{}' : await prove(a, socket, 'adviser'))
      }))
    }))
    assert.ok(secured)
  }
  await assert.rejects(postPeer(port, { ...a, sign: other.a.sign }, packet))
  await assert.rejects(postPeer(port, { ...a, publicKey: other.a.publicKey, sign: other.a.sign }, packet))
  await assert.rejects(postPeer(port, { ...a, localFingerprint: other.a.localFingerprint }, packet))
  await assert.rejects(postPeer(port, { ...a, sign: () => Buffer.alloc(3309) }, packet))
  const fake = await serve({ ...b, sign: other.b.sign })
  await assert.rejects(postPeer(fake, a, packet))
  assert.equal(operations, 0)
  let earlier: Buffer | undefined
  const recording = { ...a, sign: async (message: Buffer) => {
    earlier = await a.sign(message)
    return earlier
  } }
  assert.equal(await postPeer(port, recording, packet), true)
  assert.ok(earlier)
  await assert.rejects(postPeer(port, { ...a, sign: () => earlier! }, packet))
  assert.equal(operations, 1)

  // A new connection cannot inherit proof from the previous TLS session.
  // The client must withhold both the enrollment ID and the task body.
  const paths: string[] = []
  let disclosed = false
  const closing = await listen(createServer({ key: b.key, cert: b.cert, ca: a.cert, requestCert: true,
    rejectUnauthorized: true, minVersion: 'TLSv1.3', ecdhCurve: hybridGroup }, async (req, res) => {
    paths.push(req.url!)
    if (req.headers['planetary-enrollment']) disclosed = true
    const chunks: Buffer[] = []
    for await (const chunk of req) chunks.push(chunk)
    if (Buffer.concat(chunks).includes('PRIVATE_TASK')) disclosed = true
    assert.ok(req.socket instanceof TLSSocket)
    const proof = await prove(b, req.socket, 'adviser')
    res.writeHead(200, { 'Content-Type': 'application/octet-stream', Connection: 'close' })
    res.end(proof)
  }))
  await assert.rejects(postPeer(closing, a, { payload: 'PRIVATE_TASK' }))
  assert.deepEqual(paths, ['/identity'])
  assert.equal(disclosed, false)

  const revoking = { ...a, sign: async (message: Buffer) => {
    const sig = await a.sign(message)
    unpin('a')
    return sig
  } }
  await assert.rejects(postPeer(port, revoking, packet))
  assert.equal(operations, 1)
})
