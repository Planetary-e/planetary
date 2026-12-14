import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { request } from 'node:https'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { loadIdentity, prepareDemo, serverName, unpin, type Identity } from '../src/identity.ts'
import { peerListener, postPeer } from '../src/peer-tls.ts'

test('mutual TLS rejects unknown clients, counterfeit servers and live revocation before peer handling', async t => {
  const previous = process.env.PLANETARY_RUNTIME
  const root = mkdtempSync(join(tmpdir(), 'planetary-tls-'))
  t.after(() => {
    if (previous === undefined) delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME = previous
    rmSync(root, { recursive: true, force: true })
  })
  function pair(name: string) {
    process.env.PLANETARY_RUNTIME = join(root, name)
    prepareDemo()
    return { a: loadIdentity('a')!, b: loadIdentity('b')! }
  }
  const rogue = pair('rogue')
  const { a, b } = pair('real')
  let calls = 0
  async function listen(identity: Identity) {
    const server = peerListener(identity, (req, res) => {
      calls++
      assert.equal(req.headers.authorization, undefined)
      assert.equal(req.headers['planetary-enrollment'], a.generation)
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end('{"ok":true}')
    })
    t.after(() => { server.close() })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const address = server.address()
    assert.ok(address && typeof address !== 'string')
    return address.port
  }
  const port = await listen(b)
  const fake = await listen({ ...b, key: rogue.b.key, cert: rogue.b.cert })
  const packet = { operation: 'discover' }
  await assert.rejects(postPeer(port, undefined, packet))
  await assert.rejects(new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, ca: b.cert, servername: serverName,
      path: '/peer', method: 'POST', agent: false, signal: AbortSignal.timeout(3000) }, resolve)
    req.on('error', reject)
    req.end('{}')
  }))
  await assert.rejects(postPeer(port, { ...a, key: rogue.a.key, cert: rogue.a.cert }, packet))
  await assert.rejects(postPeer(fake, a, packet))
  await assert.rejects(postPeer(port, { ...a, fingerprint: rogue.a.fingerprint }, packet))
  const wrongPin = await listen({ ...b, fingerprint: rogue.b.fingerprint })
  await assert.rejects(postPeer(wrongPin, a, packet))
  assert.equal(calls, 0)
  assert.deepEqual(await postPeer(port, a, packet), { ok: true })
  unpin('b')
  await assert.rejects(postPeer(port, a, packet))
  unpin('a')
  await assert.rejects(postPeer(port, a, packet))
  assert.equal(calls, 1)
})

test('addressed peer transport interoperates only with a hybrid TLS 1.3 key exchange', async t => {
  const { createServer } = await import('node:https')
  const { connect } = await import('node:tls')
  const previous = process.env.PLANETARY_RUNTIME
  const root = mkdtempSync(join(tmpdir(), 'planetary-hybrid-'))
  process.env.PLANETARY_RUNTIME = root
  t.after(() => {
    if (previous === undefined) delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME = previous
    rmSync(root, { recursive: true, force: true })
  })
  prepareDemo()
  const a = loadIdentity('a')!, b = loadIdentity('b')!
  const address = '127.0.0.1'
  let calls = 0
  async function listen(server: ReturnType<typeof createServer>) {
    t.after(() => { server.close() })
    server.listen(0, address)
    await once(server, 'listening')
    const bound = server.address()
    assert.ok(bound && typeof bound !== 'string')
    return bound.port
  }
  const port = await listen(peerListener({ ...b, address }, (req, res) => {
    calls++
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end('true')
  }))
  const packet = { operation: 'discover' }
  const client = { ...a, address, port }
  assert.equal(await postPeer(port, client, packet), true)
  await assert.rejects(postPeer(port, client, packet, Date.now() - 1))
  const classic = { ecdhCurve: 'X25519', minVersion: 'TLSv1.3' as const, rejectUnauthorized: true }
  await assert.rejects(new Promise((resolve, reject) => {
    const socket = connect({ ...classic, host: address, port, cert: a.cert, key: a.key, ca: b.cert,
      servername: serverName }, () => { socket.destroy(); resolve(true) })
    socket.once('error', reject)
    socket.setTimeout(3000, () => { socket.destroy(); resolve(false) })
  }))
  const oldPort = await listen(createServer({ ...classic, key: b.key, cert: b.cert, ca: a.cert, requestCert: true },
    (req, res) => { calls++; res.end() }))
  await assert.rejects(postPeer(oldPort, { ...client, port: oldPort }, packet))
  assert.equal(calls, 1)
})
