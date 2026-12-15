import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import { prepareDemo, loadIdentity } from '../src/identity.ts'
import { mkdtempSync, renameSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { advise, newAdvisor, organize } from '../src/workflow.ts'
import { incoming, parseResult } from '../src/transport.ts'
import { checkedConnection, reference } from '../src/connection.ts'
import { store } from '../src/storage.ts'
import { acceptVisit, frame, policy, contact, control, visit, stopChannel } from '../src/resonance-handoff.mjs'
import { trial, aggregate, load, observations, bind, deliver } from './resonance-fixture.mjs'

async function pendingClose(a, b, id, server) {
  const probe = frame(visit, 'CANCELED_PROBE')
  const expiry = Date.now() + 30000
  await assert.rejects(a.manager.sendApplication(id, probe, expiry))
  for (const p of [a, b]) p.manager.setApplicationPolicy(id, policy(visit))
  a.offline = true
  await assert.rejects(a.manager.sendApplication(id, probe, expiry), /offline fixture/)
  const pending = a.manager.getByChannelId(id).pendingOutbound
  assert.equal(pending.expiresAt, expiry)
  assert.equal(server.getStats().mailbox_envelopes, 0)
  const outcome = stopChannel(a.manager, id)
  assert.ok(['not-sent', 'unknown'].includes(outcome))
  a.stop()
  a.offline = false
  await a.open()
  await a.manager.syncMailboxes()
  await b.receive()
  assert.equal(b.manager.getByChannelId(id).status, 'closed')
  assert.equal(b.manager.listApplicationMessages(id).length, 0)
  assert.ok(b.history().every(row => row.kind === 'close'))
  observations.offlineCancellation = outcome
}

async function crossedClose(a, b, id) {
  for (const p of [a, b]) p.manager.setApplicationPolicy(id, policy(visit))
  await stopChannel(a.manager, id)
  a.stop()
  await b.manager.sendApplication(id, frame(visit, 'LATE_PROBE'), Date.now() + 30000)
  await a.open()
  await a.receive()
  assert.equal(a.manager.getByChannelId(id).status, 'closed')
  assert.equal(a.manager.listApplicationMessages(id).length, 0)
  await b.receive()
  assert.equal(b.manager.getByChannelId(id).status, 'closed')
  observations.lateSuppressed = true
}

async function expiry(a, b, id, server) {
  for (const p of [a, b]) p.manager.setApplicationPolicy(id, policy(visit))
  const deadline = Date.now() + 500
  a.offline = true
  await assert.rejects(a.manager.sendApplication(id, frame(visit, 'LATE_PROBE'), deadline), /offline fixture/)
  assert.equal(a.manager.getByChannelId(id).pendingOutbound.expiresAt, deadline)
  a.stop()
  await wait(Math.max(0, deadline - Date.now() + 5))
  a.offline = false
  await a.open()
  await a.manager.syncMailboxes()
  assert.equal(server.getStats().mailbox_envelopes, 0)
  await stopChannel(a.manager, id)
  await b.receive()
  assert.equal(b.manager.getByChannelId(id).status, 'closed')
  assert.deepEqual(b.manager.listApplicationMessages(id), [])
  observations.expiryPreserved = true
}

async function verify(a, b, id, server, core) {
  const identities = [loadIdentity('a'), loadIdentity('b')]
  const deadline = Date.now() + 30000
  assert.throws(() => contact(core, () => a.manager, id, { ...identities[0], allowed: false }, deadline))
  const x = contact(core, () => a.manager, id, identities[0], deadline)
  const y = contact(core, () => b.manager, id, identities[1], deadline)
  assert.throws(() => x.verify('counterfeit'))
  const replaced = contact(core, () => a.manager, id, { ...identities[0], peerHash: 'untrusted' }, deadline)
  const wrongKey = await y.answer(replaced.challenge)
  assert.throws(() => replaced.verify(wrongKey))
  // Each receiver is disconnected during deposit of all three control frames.
  const [left, right] = await bind(core, a, b, id, identities, deadline, true)
  observations.offlineProof = true
  assert.deepEqual(await deliver(a, b, id, visit, { test: 'Riverside' }, deadline, true), { test: 'Riverside' })
  for (const p of [a, b]) {
    p.stop()
    await p.open()
    await p.receive()
    assert.equal(p.manager.listApplicationMessages(id).length, 0)
    assert.equal(p.history().length, 0)
  }
  await stopChannel(a.manager, id)
  await b.receive()
  assert.throws(() => left.check())
  assert.throws(() => right.check())
  observations.pinnedContact = observations.handoffReleased = true
}


async function withdrawDuringProof(a, b, id, server, core) {
  const deadline = Date.now() + 30000
  for (const p of [a, b]) p.manager.setApplicationPolicy(id, policy(control))
  const x = contact(core, () => a.manager, id, loadIdentity('a'), deadline)
  const y = contact(core, () => b.manager, id, loadIdentity('b'), deadline)
  const challenge = await deliver(a, b, id, control, x.challenge, deadline, true)
  const proof = await y.answer(challenge)
  a.stop()
  await b.manager.sendApplication(id, frame(control, proof), deadline)
  await a.open()
  await stopChannel(a.manager, id)
  await a.receive()
  assert.deepEqual(a.manager.listApplicationMessages(id), [])
  assert.throws(() => x.verify(proof))
  await b.receive()
  assert.equal(b.manager.getByChannelId(id).status, 'closed')
  observations.withdrawDuringProof = true
}

async function restoredKey(a, b, id, server, core) {
  const identity = loadIdentity('a')
  const deadline = Date.now() + 30000
  const [left] = await bind(core, a, b, id, [identity, loadIdentity('b')], deadline)
  // This is the last trial in a disposable, freshly generated demo profile.
  const key = join(process.env.PLANETARY_RUNTIME, 'node-a', 'identity', 'private.json')
  renameSync(key, key + '.backup')
  try { assert.equal(identity.active(), false) }
  finally { renameSync(key + '.backup', key) }
  a.stop()
  await a.open()
  assert.equal(a.manager.getByChannelId(id).status, 'active')
  assert.equal(loadIdentity('a'), undefined)
  assert.throws(() => left.check())
  assert.throws(() => contact(core, () => a.manager, id, identity, deadline))
  observations.restoredKeyBlocked = true
}

async function restartHandoff(a, b, id, server, core) {
  const pair = [loadIdentity('a'), loadIdentity('b')]
  const deadline = Date.now() + 30000
  const [left, right] = await bind(core, a, b, id, pair, deadline)
  let sender = store('a'), receiver = store('b')
  try {
    receiver.bind(pair[1].binding)
    sender.bind(pair[0].binding)
    const draft = receiver.load()
    advise(draft.view, { action: 'publish', scope: 'full' }, Date.now())
    const offer = draft.view.offer
    const ref = { id: randomUUID(), offer: offer.id, expires: offer.expires }
    const ask = { id: randomUUID(), offer: offer.id, expires: offer.expires, size: 12, district: 'Riverside' }
    const request = { operation: 'exchange', ref, ask }
    incoming(draft.view, { operation: 'invite', ref }, Date.now())
    receiver.save(draft)
    const send = async (side, peer, proof, data) => {
      proof.check()
      const message = await side.manager.sendApplication(id, frame(visit, data), deadline)
      await peer.receive()
      const [row] = peer.manager.listApplicationMessages(id)
      assert.equal(row.messageId, message)
      return row
    }
    assert.throws(() => acceptVisit(receiver, right, randomUUID()))
    const approved = receiver.load()
    advise(approved.view, { action: 'acceptConnection', id: ref.id }, Date.now())
    receiver.save(approved)
    const state = sender.load()
    state.view.project = { id: randomUUID(), goal: 'GOAL_PRIVATE', question: 'fixture', offer,
      connection: { ...ref, status: 'connected' }, taskId: ask.id, ask, result: { status: 'pending' } }
    sender.save(state)
    const task = await send(a, b, left, request)
    assert.throws(() => acceptVisit(receiver, left, task.messageId))
    b.manager.setApplicationPolicy(id, null)
    assert.throws(() => acceptVisit(receiver, right, task.messageId))
    b.manager.setApplicationPolicy(id, policy(visit))
    assert.ok(acceptVisit(receiver, right, task.messageId))
    const revision = receiver.load().revision
    // Interrupt after the Planetary commit, before removal in Resonance.
    receiver.db.close()
    b.stop()
    receiver = store('b')
    await b.open()
    const [replay] = b.manager.listApplicationMessages(id)
    assert.equal(acceptVisit(receiver, right, replay.messageId), false)
    assert.equal(receiver.load().revision, revision)
    assert.ok(b.manager.removeApplicationMessage(id, replay.messageId))
    assert.throws(() => acceptVisit(receiver, right, replay.messageId))
    const review = receiver.load()
    assert.deepEqual(review.view.request, ask)
    advise(review.view, { action: 'evaluate' }, Date.now())
    advise(review.view, { action: 'share' }, Date.now())
    receiver.save(review)
    const response = await send(b, a, right, { ref, task: ask.id, result: review.view.result })
    assert.ok(acceptVisit(sender, left, response.messageId))
    sender.db.close()
    a.stop()
    sender = store('a')
    await a.open()
    const [repeated] = a.manager.listApplicationMessages(id)
    assert.equal(acceptVisit(sender, left, repeated.messageId), false)
    assert.deepEqual(sender.load().view.project.result, review.view.result)
    const cancelled = sender.load()
    cancelled.view.project.canceled = true
    sender.save(cancelled)
    assert.throws(() => acceptVisit(sender, left, repeated.messageId))
    assert.ok(a.manager.removeApplicationMessage(id, repeated.messageId))
    observations.idempotentReopen = true
  } finally { sender.db.close(); receiver.db.close() }
}

// Regression of the original 16-message request/reply workflow. The
// independent throughput benchmark uses default limits and fewer messages.
async function collaboration(a, b, id, server, core) {
  const organizer = { role: 'a' }, advisor = newAdvisor()
  advise(advisor, { action: 'publish', scope: 'full' }, Date.now())
  const ownerDeadline = advisor.offer.expires
  const pair = [loadIdentity('a'), loadIdentity('b')]
  let left, right, deadline, count = 0
  async function call(packet) {
    // All operations share one loopback IP. Respect ten deposits a minute,
    // including four for setup, three per proof and one for final closure.
    // Reauthenticate after each pause without renewing the task grant.
    if ([0, 2, 8, 14].includes(count)) {
      if (count) await wait(61000)
      deadline = Math.min(ownerDeadline, Date.now() + 60000)
      const verified = await bind(core, a, b, id, pair, deadline)
      left = verified[0]
      right = verified[1]
    }
    const nonce = randomUUID()
    const expires = Math.min(deadline, packet.ref?.expires ?? deadline)
    left.check()
    const received = await deliver(a, b, id, visit, { nonce, packet }, expires, packet.operation === 'exchange')
    right.check()
    assert.equal(received.nonce, nonce)
    const result = incoming(advisor, received.packet, Date.now())
    right.check()
    const reply = await deliver(b, a, id, visit, { nonce, result }, expires, result?.status === 'shared')
    left.check()
    assert.equal(reply.nonce, nonce)
    count += 2
    return reply.result
  }
  const peer = {
    discoverCollaborators: () => call({ operation: 'discover' }),
    connection: async (operation, ref) => checkedConnection(await call({ operation, ref: reference(ref) }), ref),
    exchangeTask: async (ref, ask) => parseResult(await call({ operation: 'exchange', ref, ask })),
    receiveResult: async (ref, id) => parseResult(await call({ operation: 'receive', ref, id }))
  }
  const act = (action, data) => organize(organizer, { action, ...data }, peer, undefined)
  await act('start', { goal: 'GOAL_PRIVATE repair cafe' })
  await act('clarify', { size: 12, district: 'Riverside' })
  await act('search')
  await assert.rejects(act('contact'))
  await act('connect')
  await assert.rejects(act('contact'))
  assert.ok(advisor.connection.status === 'pending' && !advisor.request)
  assert.throws(() => advise(advisor, { action: 'acceptConnection', id: randomUUID() }, Date.now()))
  advise(advisor, { action: 'acceptConnection', id: advisor.connection.id }, Date.now())
  await act('refresh')
  assert.ok(!advisor.request)
  assert.doesNotMatch(JSON.stringify(b.history()), /Riverside|size/)
  await act('contact')
  assert.ok(advisor.request.size === 12 && advisor.request.district === 'Riverside')
  advise(advisor, { action: 'evaluate' }, Date.now())
  await act('refresh')
  assert.deepEqual(organizer.project.result, { status: 'pending' })
  advise(advisor, { action: 'share' }, Date.now())
  await act('refresh')
  assert.equal(organizer.project.result.status, 'shared')
  assert.deepEqual(organizer.project.result, advisor.result)
  await act('cancel')
  assert.ok(!advisor.request && !advisor.draft && advisor.connection.status === 'withdrawn')
  await assert.rejects(act('contact'))
  assert.throws(() => advise(advisor, { action: 'share' }, Date.now()))
  for (const p of [a, b]) {
    assert.equal(p.history().length, 0)
    assert.equal(p.manager.listApplicationMessages(id).length, 0)
  }
  assert.equal(count, 16)
  observations.workflowMessages = count
  await stopChannel(a.manager, id)
  await b.receive()
  assert.equal(b.manager.getByChannelId(id).status, 'closed')
}

await aggregate(async () => {
  const args = process.argv.slice(2)
  const controls = args.at(-1) === '--controls'
  if (controls) args.pop()
  const api = await load(args)
  const root = mkdtempSync(join(tmpdir(), 'planetary-contact-'))
  process.env.PLANETARY_RUNTIME = root
  try {
    prepareDemo()
    for (const scenario of [pendingClose, crossedClose, expiry, verify, withdrawDuringProof, restartHandoff]) await trial(api, scenario)
    if (!controls) await trial(api, collaboration)
    await trial(api, restoredKey)
    return { revision: api.revision, ...observations }
  } finally { rmSync(root, { recursive: true, force: true }) }
})
