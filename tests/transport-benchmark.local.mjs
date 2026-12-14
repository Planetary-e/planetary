// One operator, synthetic data, loopback only. Deliberately use the real
// peer clients and stores. Only link availability and lost ACKs are injected.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { prepareDemo, loadIdentity, initialize, pin } from '../src/identity.ts'
import { collaboration, incoming, parseResult } from '../src/transport.ts'
import { advise, newAdvisor } from '../src/workflow.ts'
import { peerListener, authenticated } from '../src/peer-tls.ts'
import { frame, readFrame, visit, stopChannel } from '../src/resonance-handoff.mjs'
import { delayedStream, loopbackIce } from './loopback-ice.mjs'
import { aggregate, load, trial, bind } from './resonance-fixture.mjs'

const conditions = ['online', 'interrupted', 'lostAck', 'alternating', 'outboundOnly',
  'routeLostAfterTask', 'relayDown', 'partition']
const clock = () => performance.now()

// One owner decision, one task ID, one expiration for all attempts.
// Establish the exact same application precondition before both measured paths.
function episode() {
  const b = newAdvisor()
  advise(b, { action: 'publish', scope: 'full' }, Date.now())
  const ref = { id: randomUUID(), offer: b.offer.id, expires: b.offer.expires }
  const ask = { id: randomUUID(), offer: ref.offer, expires: ref.expires, size: 12, district: 'Riverside' }
  const packet = { operation: 'exchange', ref, ask }
  incoming(b, { operation: 'invite', ref }, Date.now())
  assert.deepEqual(incoming(b, packet, Date.now()), { status: 'withdrawn' })
  assert.ok(!b.request)
  advise(b, { action: 'acceptConnection', id: ref.id }, Date.now())
  assert.equal(incoming(b, { operation: 'check', ref }, Date.now()).status, 'connected')
  return { b, ref, ask, packet }
}

function review({ b, ask }) {
  assert.deepEqual(b.request, ask)
  assert.equal(b.result.status, 'pending')
  advise(b, { action: 'evaluate' }, Date.now())
  assert.equal(b.result.status, 'pending')
  advise(b, { action: 'share' }, Date.now())
  assert.equal(b.result.status, 'shared')
}

function score(setup, start, task, result, reviews, transfers) {
  assert.ok(reviews <= 1)
  if (result) {
    assert.equal(reviews, 1)
    assert.equal(result.status, 'shared')
    assert.deepEqual(result, task.b.result)
    assert.ok(Date.now() < task.ref.expires)
    assert.doesNotMatch(JSON.stringify(result), /PRIVATE/)
  }
  return { setup, ms: result ? clock() - start : null, reviews, transfers }
}

async function native(pair, condition, delay) {
  const setupStart = clock()
  const task = episode()
  let lost = false, transfers = 0, reviews = 0
  const server = peerListener(pair[1], async (req, res) => {
    try {
      assert.ok(authenticated(req.socket, pair[1]))
      assert.equal(req.headers['planetary-enrollment'], pair[0].generation)
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      const packet = JSON.parse(Buffer.concat(chunks).toString())
      if (packet.operation === 'exchange') assert.deepEqual(packet, task.packet)
      const result = incoming(task.b, packet, Date.now())
      if (condition === 'lostAck' && !lost && packet.operation === 'exchange') {
        lost = true
        res.destroy()
        return
      }
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(result))
    } catch { res.destroy() }
  })
  async function listen(port = 0) {
    server.listen(port, '127.0.0.1')
    await once(server, 'listening')
    return server.address().port
  }
  async function down() {
    if (server.listening) await new Promise(resolve => server.close(resolve))
  }
  const port = await listen()
  const stream = delay ? await delayedStream(port, delay) : undefined
  const peer = collaboration(stream?.port ?? port, pair[0])
  try {
    const blocked = ['outboundOnly', 'partition', 'alternating'].includes(condition)
    if (blocked || condition === 'interrupted') await down()
    const start = clock()
    const request = () => { transfers++; return peer.exchangeTask(task.ref, task.ask) }
    const fetch = () => { transfers++; return peer.receiveResult(task.ref, task.ask.id) }
    if (blocked || condition === 'interrupted') {
      await assert.rejects(request(), /delivery failed/)
      if (blocked) {
        // Both sender windows lack a reachable listener. The receiver can
        // come online between them, with no simultaneous sender.
        if (condition === 'alternating') { await listen(port); await down() }
        await assert.rejects(request(), /delivery failed/)
        assert.ok(!task.b.request)
        return score(start - setupStart, start, task, null, reviews, transfers)
      }
      await listen(port)
    }
    if (condition === 'lostAck') {
      await assert.rejects(request(), /delivery failed/)
      assert.ok(lost)
      assert.equal((await fetch()).status, 'pending')
    } else assert.equal((await request()).status, 'pending')
    review(task)
    reviews++
    if (condition === 'routeLostAfterTask') {
      await down()
      await assert.rejects(fetch(), /delivery failed/)
      await assert.rejects(fetch(), /delivery failed/)
      return score(start - setupStart, start, task, null, reviews, transfers)
    }
    return score(start - setupStart, start, task, await fetch(), reviews, transfers)
  } finally { stream?.close(); await down() }
}

async function mailbox(api, pair, condition, direct, delay) {
  let observation
  const setupStart = clock()
  await trial(api, async function exchange(a, b, id, server, core) {
    const task = episode()
    const deadline = Math.min(task.ref.expires, Date.now() + 60000)
    // Both owners explicitly allow loopback candidates for this synthetic
    // experiment. Establish the same path before applying any impairment.
    if (direct) a.link = await loopbackIce([a, b], id)
    const [left, right] = await bind(core, a, b, id, pair, deadline)
    if (direct) {
      for (const p of [a, b]) assert.equal(p.manager.getTransportQuality(id).lastMode, 'direct')
      a.link.delay = delay
      a.link.blocked = ['outboundOnly', 'partition'].includes(condition)
      a.link.loseAck = condition === 'lostAck'
    }
    const relayLost = ['relayDown', 'partition'].includes(condition)
    if (relayLost) {
      // Keep direct permission independent of relay availability.
      for (const p of [a, b]) {
        const refuse = async () => { throw Error('relay unavailable') }
        p.client.depositRelationshipMailboxEnvelope = refuse
        p.client.fetchRelationshipMailbox = refuse
        p.client.acknowledgeRelationshipMailbox = refuse
      }
    }
    const disconnected = condition === 'alternating'
    if (disconnected || condition === 'interrupted') b.stop()
    const start = clock()
    let transfers = 0, reviews = 0
    const send = async (side, binding, packet) => {
      binding.check()
      assert.doesNotMatch(JSON.stringify(packet), /PRIVATE/)
      transfers++
      return side.manager.sendApplication(id, frame(visit, packet), deadline)
    }
    if (relayLost && (!direct || condition === 'partition')) {
      await assert.rejects(send(a, left, task.packet), /relay unavailable/)
      const pending = a.manager.getByChannelId(id).pendingOutbound
      assert.equal(pending.expiresAt, deadline)
      transfers++
      await assert.rejects(a.manager.syncMailboxes({ publicationIds: [], relationshipIds: [a.relationship] }), /relay unavailable/)
      assert.equal(a.manager.getByChannelId(id).pendingOutbound.messageId, pending.messageId)
      stopChannel(a.manager, id)
      assert.equal(server.getStats().mailbox_envelopes, 0)
      observation = score(start - setupStart, start, task, null, reviews, transfers)
      return
    }
    const outgoing = await send(a, left, task.packet)
    const modeOut = a.manager.getTransportQuality(id)
    const connected = modeOut.lastMode === 'direct'
    assert.equal(connected, direct && ['online', 'relayDown', 'routeLostAfterTask'].includes(condition))
    if (direct && !connected) assert.equal(modeOut.directFailures, 1)
    if (direct && ['lostAck', 'outboundOnly'].includes(condition)) assert.ok(a.link.drops > 0)
    assert.equal(server.getStats().mailbox_envelopes, connected ? 0 : 1)
    assert.ok(!task.b.request)
    if (disconnected) a.stop()
    if (!b.store) await b.open()
    if (!direct && condition === 'lostAck') {
      const ack = b.client.acknowledgeRelationshipMailbox
      b.client.acknowledgeRelationshipMailbox = async () => { throw Error('lost ACK fixture') }
      await assert.rejects(b.receive(), /lost ACK fixture/)
      b.client.acknowledgeRelationshipMailbox = ack
      b.stop()
      await b.open()
    }
    if (!connected) await b.receive()
    right.check()
    const handoff = b.manager.listApplicationMessages(id)
    assert.equal(handoff.length, 1)
    assert.equal(handoff[0].messageId, outgoing)
    const packet = readFrame(handoff[0], id, visit, deadline)
    assert.deepEqual(packet, task.packet)
    assert.equal(incoming(task.b, packet, Date.now()).status, 'pending')
    assert.ok(b.manager.removeApplicationMessage(id, outgoing))
    review(task)
    reviews++
    const cut = connected && condition === 'routeLostAfterTask'
    if (cut) a.link.blocked = true
    const reply = await send(b, right, { task: packet.ask.id, ref: packet.ref, result: task.b.result })
    const mode = b.manager.getTransportQuality(id)
    if (disconnected) { b.stop(); await a.open() }
    assert.equal(mode.lastMode, connected && !cut ? 'direct' : 'relay-bridged')
    if (cut) { assert.equal(mode.directFailures, 1); assert.ok(a.link.drops > 0) }
    if (!connected || cut) await a.receive()
    left.check()
    const [answer] = a.manager.listApplicationMessages(id)
    assert.equal(answer.messageId, reply)
    const received = readFrame(answer, id, visit, deadline)
    assert.equal(received.task, task.ask.id)
    assert.deepEqual(received.ref, task.ref)
    const result = parseResult(received.result)
    assert.ok(a.manager.removeApplicationMessage(id, reply))
    observation = score(start - setupStart, start, task, result, reviews, transfers)
    if (direct) for (const p of [a, b]) p.manager?.disconnectDirect(id)
    if (!b.store) await b.open()
    for (const p of [a, b]) {
      if (condition !== 'relayDown') await p.receive()
      assert.deepEqual(p.manager.listApplicationMessages(id), [])
      assert.deepEqual(p.history(), [])
    }
    assert.equal(server.getStats().mailbox_envelopes, 0)
  })
  return observation
}

function summarize(rows) {
  const times = rows.map(r => r.ms).filter(n => n !== null).sort((a, b) => a - b)
  const percentile = (data, p) => data.length ? +data[Math.ceil(p * data.length) - 1].toFixed(1) : null
  return { successes: times.length, reviews: rows.reduce((a, r) => a + r.reviews, 0),
    applicationAttempts: rows.reduce((a, r) => a + r.transfers, 0),
    medianMs: percentile(times, .5), p95Ms: percentile(times, .95),
    setupMs: percentile(rows.map(r => r.setup).sort((a, b) => a - b), .5) }
}

await aggregate(async () => {
  const args = process.argv.slice(2)
  const latency = args.at(-1) === '--latency'
  if (latency) args.pop()
  const direct = args.at(-1) === '--direct'
  assert.ok(!latency || direct)
  if (direct) args.pop()
  const hardware = args.at(-1) === '--enclave'
  if (hardware) args.pop()
  const api = await load(args)
  const rounds = hardware ? 3 : 5
  const root = mkdtempSync(join(tmpdir(), 'planetary-transport-'))
  process.env.PLANETARY_RUNTIME = root
  const results = {}
  try {
    for (const label of latency ? [0, 25, 75] : conditions) {
      const condition = latency ? 'online' : label
      const delay = latency ? label : 0
      const left = [], right = []
      for (let i = 0; i < rounds; i++) {
        process.env.PLANETARY_RUNTIME = join(root, label + '-' + i)
        if (hardware) {
          const a = initialize('a', false, 'default', 'enclave')
          const b = initialize('b', false, 'default', 'enclave')
          pin('a', b.path, b.fingerprint)
          pin('b', a.path, a.fingerprint)
        } else prepareDemo()
        const pair = [loadIdentity('a'), loadIdentity('b')]
        if (i % 2 === 0) left.push(await native(pair, condition, delay))
        right.push(await mailbox(api, pair, condition, direct, delay))
        if (i % 2 !== 0) left.push(await native(pair, condition, delay))
      }
      results[label] = { native: summarize(left), resonance: summarize(right) }
    }
    const coverage = key => Object.values(results).filter(r => r[key].successes === rounds).length
    const completed = key => Object.values(results).reduce((sum, r) => sum + r[key].successes, 0)
    if (latency) {
      assert.equal(coverage('native'), 3)
      assert.equal(coverage('resonance'), 3)
      return { revision: api.revision, hardware, direct, rounds, oneWayMs: results }
    }
    const improved = coverage('resonance') > coverage('native') && completed('resonance') > completed('native') &&
      ['online', 'interrupted', 'lostAck'].every(c => results[c].resonance.successes === rounds)
    if (direct) assert.equal(coverage('resonance'), conditions.length - 1)
    if (!improved) process.exitCode = 2
    return { revision: api.revision, hardware, direct, rounds, results, improved }
  } finally { rmSync(root, { recursive: true, force: true }) }
})
