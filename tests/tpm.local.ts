import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { initialize, loadIdentity, pin, readPairing, recover, unpin } from '../src/identity.ts'
import { peerListener, postPeer } from '../src/peer-tls.ts'
import { memoryKey } from '../src/memory-key.ts'
import { unsealKeys } from '../src/tpm.ts'
import { simulator } from './simulator.ts'

test('Linux TPM sealing, mutual proofs, device isolation, tamper rejection and recovery', async t => {
  assert.equal(process.platform, 'linux')
  const root = mkdtempSync(join(tmpdir(), 'planetary-tpm-'))
  const previous = process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME = root
  t.after(() => {
    if (previous === undefined) delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME = previous
    rmSync(root, { recursive: true, force: true })
  })
  // Only the disposable container calls this test with --simulate.
  const simulated = process.argv.includes('--simulate')
  if (simulated) {
    assert.equal(existsSync('/dev/tpmrm0'), false)
    process.env.TPM2TOOLS_TCTI = 'swtpm:path=/tmp/unused'
    assert.throws(() => initialize('a', false, 'north'), /TPM key unavailable/)
    assert.deepEqual(readdirSync(join(root, 'node-a', 'peer-north', 'identity')), [])
  }
  const devices = simulated ? await simulator() : undefined
  t.after(() => devices?.restore())
  const a = initialize('a', false, 'north')
  const b = initialize('b', false, 'oak')
  assert.equal(a.protection, 'tpm')
  assert.equal(b.protection, 'tpm')
  const dir = join(root, 'node-a', 'peer-north', 'identity')
  const file = join(dir, 'private.json')
  assert.deepEqual(readdirSync(dir).sort(), ['private.json', 'public.pem', 'tpm-required'])
  const stored = readFileSync(file, 'utf8')
  assert.ok(!stored.includes('PRIVATE KEY'))
  const record = JSON.parse(stored)
  assert.deepEqual(Object.keys(record).sort(), ['blob', 'box', 'protection', 'version'])
  assert.throws(() => unsealKeys('b', record))
  assert.throws(() => unsealKeys('a', { ...record, version: 2 }))
  const other = JSON.parse(readFileSync(join(root, 'node-b', 'peer-oak', 'identity', 'private.json'), 'utf8'))
  assert.throws(() => unsealKeys('a', { ...record, blob: other.blob }))
  pin('a', b.path, b.fingerprint, 'north', 5933)
  pin('b', a.path, a.fingerprint, 'oak', 5933)
  const open = () => loadIdentity('a', 'north')!
  const notebook = memoryKey('a', 'north', 'tpm', false)
  assert.ok(notebook.equals(memoryKey('a', 'north', 'tpm', true)))
  notebook.fill(0)
  if (devices) {
    devices.select('two')
    assert.throws(() => memoryKey('a', 'north', 'tpm', true))
    assert.throws(open)
    devices.select('one')
  }
  const captured = readPairing('a', 'north')!
  const start = devices?.calls()
  t.mock.method(Date, 'now', () => Date.parse(a.expires))
  assert.throws(captured.open, /no longer active/)
  t.mock.restoreAll()
  assert.equal(devices?.calls(), start)
  const client = open()
  for (const field of ['box', 'blob']) {
    const bytes = Buffer.from(record[field], 'base64')
    bytes[bytes.length - 1] ^= 1
    writeFileSync(file, JSON.stringify({ ...record, [field]: bytes.toString('base64') }))
    assert.equal(client.active(), false)
    assert.throws(open)
  }
  writeFileSync(file, stored)
  const server = peerListener(loadIdentity('b', 'oak')!, (_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end('true')
  })
  t.after(() => { server.close() })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  assert.equal(await postPeer(address.port, open(), { operation: 'discover' }), true)
  unpin('a', 'north')
  const before = devices?.calls()
  assert.throws(captured.open, /no longer active/)
  assert.equal(devices?.calls(), before)
  assert.throws(() => initialize('a', true, 'north', 'software'))
  assert.throws(() => initialize('a', true, 'north', 'enclave'))
  pin('a', b.path, b.fingerprint, 'north', 5933, '192.168.10.1')
  assert.equal(open().allowed, false)
  unpin('a', 'north')
  unlinkSync(file)
  assert.throws(() => recover('a', 'north', 'software'))
  const next = recover('a', 'north')
  assert.notEqual(next.fingerprint, a.fingerprint)
  assert.equal(next.protection, 'tpm')
  assert.ok(open() === undefined)
})
