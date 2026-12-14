import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { chmodSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { initialize, loadIdentity, pin, prepareDemo, publicIdentity, unpin } from '../src/identity.ts'
import { runtime, writeLauncher } from '../src/runtime.ts'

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
