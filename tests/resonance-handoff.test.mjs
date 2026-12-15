import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { session, selectRelationship, withdrawListing } from '../src/resonance-session.mjs'
import { store } from '../src/storage.ts'
import { advise, organize } from '../src/workflow.ts'
import { commitment, publicSize } from '../src/signer.ts'
import { contact, frame, readFrame, stopChannel, policy, control, visit } from '../src/resonance-handoff.mjs'

test('only canonical, live, inbound handoffs for the selected channel and version can be read', () => {
  const expiry = Date.now() + 30000
  const body = { synthetic: true }
  const row = { ...frame(visit, body), expiresAt: expiry, channelId: 'selected',
    direction: 'received', retention: 'handoff' }
  assert.deepEqual(readFrame(row, 'selected', visit, expiry), body)
  for (const edit of [{ channelId: 'different' }, { protocol: control }, { version: 2 },
    { expiresAt: expiry + 1 }, { expiresAt: Date.now() }, { expiresAt: NaN }, { direction: 'sent' },
    { kind: 'disclosure' }, { retention: 'history' }, { payload: row.payload + ' ' },
    { payload: Buffer.from([255]).toString('base64') }]) {
    assert.throws(() => readFrame({ ...row, ...edit }, 'selected', visit, expiry))
  }
  assert.throws(() => frame(visit, 'x'.repeat(8192)))
})

test('offline stop cannot accidentally flush a pending message with ordinary close', () => {
  let operation = 'channel-message'
  const manager = {
    getByChannelId: () => ({ pendingOutbound: { kind: operation } }),
    cancelAndClose: () => 'cancelled',
    close: () => 'closed'
  }
  assert.equal(stopChannel(manager, 'one'), 'cancelled')
  operation = 'channel-close'
  assert.equal(stopChannel(manager, 'one'), 'closed')
})

// Unit fixture for the application signature boundary. The integration
// control separately exercises the real signed transcript and both managers.
function setup() {
  const core = { hybridConsentTranscriptV1: offer => Buffer.from(offer.value) }
  const channel = role => ({ status: 'active', role, application: policy(visit),
    offer: { hybrid: true, value: 'agreement' }, accept: { hybrid: true, messageId: 'acceptance' } })
  const a = channel('initiator'), b = channel('responder')
  function identity(role) {
    const { privateKey, publicKey } = generateKeyPairSync('ml-dsa-65')
    return { role, allowed: true, active: () => true, binding: 'local', generation: 'current',
      publicKey: publicKey.export({ format: 'der', type: 'spki' }).subarray(-publicSize),
      sign: message => sign(null, message, privateKey) }
  }
  const alice = identity('a'), bob = identity('b')
  alice.peerHash = commitment(bob.publicKey)
  bob.peerHash = commitment(alice.publicKey)
  const open = (view, key) => contact(core, () => ({ getByChannelId: () => view }), 'id', key, Date.now() + 60000)
  return { core, a, b, alice, bob, left: open(a, alice), right: open(b, bob) }
}

test('recheck enrollment, transcript, consent, active state and challenge use before release', async () => {
  for (const change of [
    ({ alice }) => { alice.allowed = false },
    ({ alice }) => { alice.active = () => false },
    ({ alice }) => { alice.generation = 'next' },
    ({ a }) => { a.offer.value = 'changed' },
    ({ a }) => { a.offer.hybrid = false },
    ({ a }) => { a.accept.messageId = 'changed' },
    ({ a }) => { a.status = 'closed' },
    ({ a }) => { a.application = null },
    ({ a }) => { a.pendingOutbound = {} }
  ]) {
    const pair = setup()
    const { left, right } = pair
    const reply = await right.answer(left.challenge)
    assert.throws(() => left.check())
    left.verify(reply)
    left.check()
    assert.throws(() => left.verify(reply))
    change(pair)
    assert.throws(() => left.check())
  }
  const { left, right, bob } = setup()
  const original = bob.sign
  bob.sign = message => {
    bob.allowed = false
    return original(message)
  }
  await assert.rejects(right.answer(left.challenge))
  const other = setup()
  const reflected = await other.left.answer(other.left.challenge)
  assert.throws(() => other.left.verify(reflected))
  const replaced = setup()
  const stale = await replaced.right.answer(replaced.left.challenge)
  replaced.a.accept.messageId = 'replacement'
  assert.throws(() => replaced.left.verify(stale))
})

test('a failed signed withdrawal reuses its local tombstone until the relay acknowledges it', async () => {
  const local = { record: {}, keys: {} }
  let signed = 0, deliveries = 0
  const listing = {
    getPublicationForItem: () => local,
    setPublicationTombstone: (_, record) => { local.tombstone = record },
    updateItemStatus: (_, value) => { local.status = value }
  }
  const client = {
    async submitPublicationOperation(record) {
      assert.equal(local.status, 'withdrawn')
      assert.equal(record, local.tombstone)
      return { status: ++deliveries === 1 ? 'rejected' : 'ok' }
    }
  }
  const withdraw = () => withdrawListing({ createPublicationTombstone: () => ({ id: ++signed }) }, listing, client, 'offer')
  await assert.rejects(withdraw())
  await withdraw()
  assert.equal(signed, 1)
  assert.equal(deliveries, 2)
})

// Exercise the real workflow, SQLite and ML-DSA proofs with a synchronous
// in-memory delivery queue. The cross-OS suite uses the actual relay.
async function sessions(t) {
  const former = process.env.PLANETARY_RUNTIME
  const root = mkdtempSync(join(tmpdir(), 'planetary-receipts-'))
  process.env.PLANETARY_RUNTIME = root
  t.after(() => {
    if (former) process.env.PLANETARY_RUNTIME = former
    else delete process.env.PLANETARY_RUNTIME
    rmSync(root, { force: true, recursive: true })
  })
  const { core, a, b, alice, bob } = setup()
  const queues = { a: [], b: [] }
  let sequence = 0
  async function owner(key, channel, other) {
    const { role } = key
    channel.localKeys = { relationshipId: role }
    const local = store(role)
    t.after(() => local.db.close())
    local.bind(key.binding)
    const current = local.load()
    if (role === 'a') {
      await organize(current.view, { action: 'start', goal: 'synthetic workshop' })
      await organize(current.view, { action: 'clarify', district: 'Old Town', size: 12 })
    } else advise(current.view, { action: 'publish', scope: 'full' }, Date.now())
    local.save(current)
    const manager = {
      getByChannelId: id => id === 'id' && channel,
      listApplicationMessages: () => queues[role],
      removeApplicationMessage(id, message) {
        const index = queues[role].findIndex(row => row.messageId === message)
        if (index < 0) return false
        queues[role].splice(index, 1)
        return true
      },
      setApplicationPolicy(id, value) { channel.application = value },
      async syncMailboxes(scope) {
        assert.deepEqual(scope, { publicationIds: [], relationshipIds: [role], receiveOnly: true })
      },
      async sendApplication(channelId, payload, expiresAt) {
        queues[other].push({ ...payload, channelId, expiresAt, direction: 'received',
          retention: 'handoff', messageId: String(++sequence) })
      }
    }
    selectRelationship(local, key, manager, 'id')
    const act = session(core, local, key, manager)
    return { local, manager, act: action => act({ action, id: local.load().view.connection?.id }) }
  }
  const left = await owner(alice, a, 'b')
  const right = await owner(bob, b, 'a')
  await left.act('begin')
  await right.act('begin')
  await left.act('challenge')
  await assert.rejects(left.act('challenge'))
  await right.act('prove')
  await left.act('prove')
  await right.act('prove')
  await right.act('announce')
  await left.act('search')
  await left.act('connect')
  await right.act('invitation')
  await assert.rejects(left.act('contact'))
  await right.act('acceptConnection')
  await left.act('refresh')
  return { left, right, queues, alice, bob }
}

test('receipt failure rolls back the task and preserves the transport copy for one retry', async t => {
  const { left, right, queues } = await sessions(t)
  await left.act('contact')
  const before = right.local.load()
  right.local.db.exec(`CREATE TRIGGER reject_receipt BEFORE INSERT ON resonance_receipt
    BEGIN SELECT RAISE(ABORT, 'receipt unavailable'); END`)
  await assert.rejects(right.act('receive'), /receipt unavailable/)
  assert.deepEqual(right.local.load(), before)
  assert.equal(queues.b.length, 1)
  right.local.db.exec('DROP TRIGGER reject_receipt')
  await right.act('receive')
  assert.equal(right.local.load().revision, before.revision + 1)
  assert.equal(queues.b.length, 0)
  await assert.rejects(right.act('receive'))
  await assert.rejects(right.act('share'))
  assert.equal(queues.a.length, 0)
})

test('losing enrollment during a mailbox read prevents disclosure and a concurrent release', async t => {
  const { left, queues, alice } = await sessions(t)
  let resume
  left.manager.syncMailboxes = () => new Promise(resolve => { resume = resolve })
  const pending = left.act('contact')
  await assert.rejects(left.act('contact'))
  alice.active = () => false
  resume()
  await assert.rejects(pending)
  assert.equal(queues.b.length, 0)
  assert.ok(!left.local.load().view.project.ask)
})

test('a stalled mailbox fetch cannot delay a local stop or let a pending release proceed', async t => {
  const { left, queues } = await sessions(t)
  let resume
  left.manager.syncMailboxes = () => new Promise(resolve => { resume = resolve })
  const pending = left.act('contact')
  assert.equal(await left.act('stop'), 'close-pending')
  assert.equal(left.local.load().view.project.canceled, true)
  resume()
  await assert.rejects(pending)
  await assert.rejects(left.act('begin'))
  assert.equal(queues.b.length, 0)
  left.manager.close = id => { left.manager.getByChannelId(id).status = 'closed' }
  assert.equal(await left.act('stop'), 'closed')
})

test('fresh proof cannot renew an expired deposit or cause a second release', async t => {
  const { left, right, queues } = await sessions(t)
  await left.act('contact')
  const [deposit] = queues.b
  deposit.expiresAt = Date.now()
  await left.act('begin')
  await right.act('begin')
  await left.act('challenge')
  await right.act('prove')
  await left.act('prove')
  await right.act('prove')
  await assert.rejects(right.act('receive'))
  await assert.rejects(left.act('contact'))
  assert.ok(!right.local.load().view.request)
  assert.deepEqual(queues.b, [deposit])
})
