import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, randomUUID, sign } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { authenticate, deferredProtocol, pacedClient, projection, statement } from '../src/resonance-deferred.mjs'
import { frame, policy } from '../src/resonance-handoff.mjs'
import { commitment, publicSize } from '../src/signer.ts'

test('both local budgets count ACKs, failures, retries and restarts without sharing state', async () => {
  let now = 1, reads = 0, writes = 0
  for (const role of ['a', 'b']) {
    const db = new DatabaseSync(':memory:')
    const client = {
      async submitPublicationOperation() { writes++ },
      async depositMailboxEnvelope() { writes++ },
      async depositRelationshipMailboxEnvelope() { writes++; throw Error('lost receipt') },
      async fetchRelationshipMailbox() { reads++ },
      async acknowledgeRelationshipMailbox() { reads++ }
    }
    const reopen = () => pacedClient(db, client, () => now)
    const paced = reopen().client
    await paced.submitPublicationOperation()
    await paced.depositMailboxEnvelope()
    for (let i = 0; i < 3; i++) await assert.rejects(paced.depositRelationshipMailboxEnvelope(), /lost receipt/)
    for (let i = 0; i < 7; i++) {
      await paced.fetchRelationshipMailbox()
      await paced.acknowledgeRelationshipMailbox()
    }
    assert(reopen().ready('read', 2))
    await paced.fetchRelationshipMailbox()
    await assert.rejects(reopen().client.fetchRelationshipMailbox(), /allowance/)
    await assert.rejects(reopen().client.submitPublicationOperation(), /allowance/)
    now += 60_000
    assert(reopen().ready('write'))
    now += 1002
    assert.equal(reopen().ready('read'), 0)
    assert.equal(reopen().ready('write'), 0)
    db.close()
  }
  assert.equal(writes, 10)
  assert.equal(reads, 30)
})

test('a joint check can reserve four reads without borrowing the next window or delaying withdrawal',async()=>{
  const db=new DatabaseSync(':memory:')
  let now=1000
  const {client,ready}=pacedClient(db,{async fetchRelationshipMailbox(){},async depositRelationshipMailboxEnvelope(){}},()=>now)
  try {
    for(let i=0;i<11;i++) await client.fetchRelationshipMailbox()
    assert.equal(ready('read',4),0)
    for(let remaining=4;remaining>0;remaining--) {
      assert(ready('read',remaining+2)>now)
      assert.equal(ready('read',remaining),0)
      await client.fetchRelationshipMailbox()
    }
    await assert.rejects(client.fetchRelationshipMailbox(),/allowance/)
    await client.depositRelationshipMailboxEnvelope()
    now+=61001
    assert.equal(ready('read',4),0)
  } finally {db.close()}
})

test('the delayed proof binds participant, payload, channel, sequence, deadline and enrollment', () => {
  const { privateKey, publicKey } = generateKeyPairSync('ml-dsa-65')
  const key = publicKey.export({ format: 'der', type: 'spki' }).subarray(-publicSize)
  const expires = Date.now() + 120000
  const channel = { channelId: randomUUID(), application: policy(deferredProtocol),
    offer: { hybrid: true, expiresAt: expires }, accept: { hybrid: true, messageId: randomUUID() } }
  const core = { hybridConsentTranscriptV1: offer => Buffer.from(JSON.stringify(offer)) }
  const identity = { allowed: true, active: () => true, role: 'b', peerHash: commitment(key) }
  const body = { kind: 'hello', nonce: randomUUID() }
  const hash = statement(core, channel, 'a', 1, expires, body)
  const proof = Buffer.concat([key, sign(null, hash, privateKey)]).toString('base64')
  const row = { ...frame(deferredProtocol, { body, proof }), channelId: channel.channelId,
    retention: 'handoff', direction: 'received', sequence: 1, expiresAt: expires }
  const read = (op = {}, peer = {}, relationship = {}) => authenticate(core,
    { ...channel, ...relationship }, { ...identity, ...peer }, { ...row, ...op }, expires)
  assert.deepEqual(read(), body)
  for (const override of [{ sequence: 2 }, { expiresAt: expires - 1 }, { expiresAt: Date.now() },
    { channelId: randomUUID() }, { protocol: 'planetary.browser' },
    frame(deferredProtocol, { body: { ...body, kind: 'invite' }, proof })]) {
    assert.throws(() => read(override))
  }
  for (const peer of [{ active: () => false }, { allowed: false }, { role: 'a' }, { peerHash: '' }]) {
    assert.throws(() => read({}, peer))
  }
  assert.throws(() => read({}, {}, { accept: { ...channel.accept, messageId: randomUUID() } }))
  assert.throws(() => read({}, {}, { offer: { ...channel.offer, other: true } }))
})

test('only the authorized task projection survives restart and only while live', () => {
  const connection = { id: randomUUID(), offer: randomUUID(), expires: Date.now() + 60000, status: 'connected' }
  const ask = { id: randomUUID(), offer: connection.offer, expires: connection.expires, size: 12, district: 'Old Town' }
  const state = { authenticated: true, nonce: randomUUID(), outbox: { kind: 'exchange', sequence: 3 } }
  const project = { connection, goal: 'PRIVATE', taskId: ask.id, ask: { ...ask, extra: 'PRIVATE' },
    result: { status: 'pending' } }
  const projectWire = changes => projection({ role: 'a', project: { ...project, ...changes } }, state)
  assert.deepEqual(projectWire().ask, ask)
  assert(!JSON.stringify(projectWire()).includes('PRIVATE'))
  for (const changes of [{ taskId: randomUUID() }, { closePending: true }, { canceled: true },
    { ended: true }, { trustLost: true }, { confirmed: true }, { connection: { ...connection, expires: Date.now() } },
    { connection: { ...connection, status: 'withdrawn' } }, { result: { status: 'expired' } }]) {
    assert.throws(() => projectWire(changes))
  }
  const adviser = { role: 'b', connection, request: ask, result: { status: 'withdrawn' } }
  assert.throws(() => projection(adviser, { ...state, outbox: { kind: 'result' } }))
})
