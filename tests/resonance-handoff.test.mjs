import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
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
  return { a, b, alice, bob, left: open(a, alice), right: open(b, bob) }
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
