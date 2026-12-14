import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { linkSync, chmodSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { initialize, loadIdentity, pin, prepareDemo, publicIdentity, unpin } from '../src/identity.ts'
import { nodeDirectory, peerNames, runtime, writeLauncher } from '../src/runtime.ts'

function isolated(t: TestContext) {
  const previous = process.env.PLANETARY_RUNTIME
  const root = mkdtempSync(join(tmpdir(), 'planetary-keys-'))
  process.env.PLANETARY_RUNTIME = root
  t.after(() => {
    if (previous === undefined) delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME = previous
    rmSync(root, { recursive: true, force: true })
  })
  return root
}

test('explicit reciprocal enrollment checks roles and fingerprints and never silently repairs trust', t => {
  const root = isolated(t)
  const a = initialize('a'), b = initialize('b')
  assert.notEqual(a.fingerprint, b.fingerprint)
  assert.throws(() => initialize('a'))
  assert.throws(() => pin('a', a.path, a.fingerprint))
  assert.throws(() => pin('a', b.path, a.fingerprint))
  const extra = join(root, 'extra.pem')
  writeFileSync(extra, readFileSync(b.path, 'utf8') + readFileSync(a.path, 'utf8'))
  assert.throws(() => pin('a', extra, b.fingerprint))
  assert.equal(loadIdentity('a'), undefined)
  pin('a', b.path, b.fingerprint)
  assert.equal(loadIdentity('b'), undefined)
  const old = loadIdentity('a')!
  assert.equal(old.active(), true)
  t.mock.method(Date, 'now', () => Date.parse(a.expires))
  assert.equal(old.active(), false)
  t.mock.restoreAll()
  assert.throws(() => pin('a', b.path, b.fingerprint))
  assert.throws(() => initialize('a', true))
  unpin('a')
  prepareDemo()
  assert.equal(loadIdentity('a'), undefined)
  pin('a', b.path, b.fingerprint)
  assert.equal(old.active(), false)
  const next = loadIdentity('a')!
  assert.notEqual(next.binding, old.binding)
  assert.notEqual(next.generation, old.generation)
  assert.deepEqual(publicIdentity('a'), a)
  const key = join(root, 'node-a', 'identity', 'private.pem')
  assert.equal(statSync(key).mode & 0o777, 0o600)
  chmodSync(key, 0o644)
  assert.equal(next.active(), false)
  assert.throws(() => loadIdentity('a'))
  chmodSync(key, 0o600)
  unpin('a')
  const rotated = initialize('a', true)
  assert.notEqual(rotated.fingerprint, a.fingerprint)
  assert.throws(() => pin('b', rotated.path, a.fingerprint))
  // Simulate interruption between the key and certificate replacements.
  unlinkSync(rotated.path)
  assert.throws(() => loadIdentity('a'))
  initialize('a', true)
  assert.equal(loadIdentity('a'), undefined)
})

test('launcher replaces an unsafe entry without writing through it', t => {
  const root = isolated(t)
  const old = join(root, 'existing'), link = join(root, 'launcher')
  writeFileSync(old, 'unchanged')
  symlinkSync(old, link)
  writeLauncher(link, 'new')
  assert.equal(readFileSync(old, 'utf8'), 'unchanged')
  chmodSync(link, 0o644)
  writeLauncher(link, 'updated')
  assert.equal(statSync(link).mode & 0o777, 0o600)
  chmodSync(root, 0o777)
  assert.throws(() => runtime())
  chmodSync(root, 0o700)
})

test('legacy approvals and offers do not survive initial pairing or a new identity', async t => {
  isolated(t)
  const { store } = await import('../src/storage.ts')
  const a = store('a'), b = store('b')
  t.after(() => { a.db.close(); b.db.close() })
  const offer = { id: 'legacy', summary: 'test', expires: Date.now() + 60000 }
  const connection = { id: 'old', offer: offer.id, status: 'connected' as const, expires: offer.expires }
  const ask = { id: 'request', offer: offer.id, district: 'Riverside' as const, size: 12, expires: offer.expires }
  const owner = a.load(), advisor = b.load()
  assert.ok(owner.view.role === 'a' && advisor.view.role === 'b')
  owner.view.project = { id: 'project', goal: 'synthetic', question: 'when?', offer, connection, contacting: true }
  advisor.view.connection = connection
  advisor.view.request = ask
  advisor.view.result = { status: 'pending' }
  a.save(owner)
  b.save(advisor)
  a.bind('new')
  b.bind('new')
  const organizer = a.load().view, recipient = b.load().view
  assert.ok(organizer.role === 'a' && recipient.role === 'b')
  assert.equal(organizer.project?.trustLost, true)
  assert.equal(organizer.project?.contacting, undefined)
  assert.equal(organizer.project?.offer, undefined)
  assert.equal(recipient.connection, undefined)
  assert.equal(recipient.request, undefined)
  assert.equal(recipient.result?.status, 'withdrawn')
  assert.throws(() => a.save(owner))
  const state = b.load()
  assert.ok(state.view.role === 'b')
  state.view.offer = offer
  b.save(state)
  assert.equal(b.bind('replacement'), true)
  const after = b.load().view
  assert.ok(after.role === 'b')
  assert.equal(after.offer, undefined)
})

test('named enrollment confines paths, ports, key reuse and the combined launcher', t => {
  isolated(t)
  initialize('a')
  for (const invalid of ['../b', 'Mixed', 'one/two', '', 'a'.repeat(32)]) {
    assert.throws(() => initialize('a', false, invalid))
  }
  const b = initialize('b', false, 'oak')
  assert.throws(() => prepareDemo())
  const b2 = initialize('b', false, 'elm')
  initialize('a', false, 'north')
  initialize('a', false, 'south')
  assert.deepEqual(peerNames('a'), ['default', 'north', 'south'])
  for (const port of [undefined, 0, 1023, 65536, 5555.5]) {
    assert.throws(() => pin('a', b.path, b.fingerprint, 'north', port))
  }
  pin('a', b.path, b.fingerprint, 'north', 5555)
  assert.throws(() => pin('a', b.path, b.fingerprint, 'south', 5556))
  assert.throws(() => pin('a', b2.path, b2.fingerprint, 'south', 5555))
  pin('a', b2.path, b2.fingerprint, 'south', 5556)
  const south = loadIdentity('a', 'south')!
  unpin('a', 'north')
  initialize('a', true, 'north')
  assert.equal(south.active(), true)
  assert.equal(loadIdentity('a', 'south')?.binding, south.binding)
  assert.equal(loadIdentity('a', 'north'), undefined)
})

test('a linked SQLite file cannot merge two peer histories', async t => {
  isolated(t)
  const { store } = await import('../src/storage.ts')
  const source = store('b', 'oak')
  source.db.close()
  const file = (name: string) => join(nodeDirectory('b', name), 'planetary-demo.sqlite')
  symlinkSync(file('oak'), file('elm'))
  assert.throws(() => store('b', 'elm'))
  unlinkSync(file('elm'))
  linkSync(file('oak'), file('elm'))
  assert.throws(() => store('b', 'elm'))
  assert.throws(() => store('b', 'oak'))
})

test('a conflicting default port fails before changing another workspace', async t => {
  const root = isolated(t)
  const { store } = await import('../src/storage.ts')
  const { spawnSync } = await import('node:child_process')
  prepareDemo()
  initialize('a', false, 'south')
  const b = initialize('b', false, 'oak')
  pin('a', b.path, b.fingerprint, 'south', 5574)
  const a = store('a')
  a.bind('previous')
  const before = a.load()
  a.db.close()
  const result = spawnSync(process.execPath, ['src/server.ts', 'a'], {
    env: { PLANETARY_RUNTIME: root, OWNER: 'synthetic', MAIL: 'fixture', BASE: '5570' },
    timeout: 3000, encoding: 'utf8'
  })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /Choose distinct peer ports/)
  const after = store('a')
  assert.deepEqual(after.load(), before)
  after.db.close()
})
