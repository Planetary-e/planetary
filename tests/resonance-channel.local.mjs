// Isolated compatibility experiment. Never attach these profiles to a running
// node. Only the test supervisor can see both owners and the loopback relay.
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { packages, desktopRevision } from '../src/resonance-loader.mjs'
import { advise, newAdvisor, organize } from '../src/workflow.ts'
import { incoming, parseResult } from '../src/transport.ts'
import { checkedConnection, reference } from '../src/connection.ts'
import { hour } from '../src/policy.ts'

const privateMarkers = /GOAL_PRIVATE|LEE_PRIVATE|RAW_PRIVATE/
const contentMarkers = /Riverside|CANCELED_PROBE|LATE_PROBE|planetary-trial/
const observations = {}
let phase = 'checkout'

function inspectFiles(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) inspectFiles(path)
    else {
      const text = readFileSync(path).toString('latin1')
      assert.doesNotMatch(text, privateMarkers)
      assert.doesNotMatch(text, contentMarkers)
    }
  }
}

async function trial({ core, node, relay }, scenario) {
  phase = 'relay'
  const root = mkdtempSync(join(tmpdir(), 'planetary-channel-test-'))
  const persistDir = join(root, 'relay')
  const peers = []
  let server
  try {
    const key = relay.loadOrCreateRelayIdentity(persistDir)
    const pin = { did: key.did, mlDsa65: core.hybridPublicKey(key) }
    key.secretKey.fill(0)
    server = relay.createRelayServer({ host: '127.0.0.1', port: 0, persistDir, hybridResponses: true })
    await server.start()
    const relayUrl = 'ws://127.0.0.1:' + server.getListeningPort()
    const now = Date.now()
    const fingerprint = new Uint8Array(64).fill(42)
    async function participant(type) {
      const db = join(root, type + '.sqlite')
      const secret = randomBytes(32)
      const peer = {
        stop() {
          peer.client?.disconnect()
          peer.store?.close()
          peer.store = peer.manager = peer.client = undefined
        },
        async open() {
          peer.store = await node.openStoreAsync(db, secret)
          peer.client = node.createRelayClient({ relayUrl, hybridResponsePins: new Map([[relayUrl, pin]]),
            assertDirectExchangeAllowed() { if (peer.offline) throw Error('offline fixture') } })
          peer.manager = node.createPairwiseChannelManagerV2(peer.store, peer.client)
        },
        receive() {
          return peer.manager.syncMailboxes({ publicationIds: [], relationshipIds: [peer.relationship], receiveOnly: true })
        }
      }
      peers.push(peer)
      await peer.open()
      const keys = core.generatePublicationKeyMaterial()
      const record = core.createPublicationRecord({ groupId: 'public', fingerprintEpoch: 'pilot-static-v1',
        fingerprint, itemType: type, createdAt: now, expiresAt: now + hour }, keys)
      peer.store.insertItem({ id: type, type, rawText: 'RAW_PRIVATE_' + type,
        embedding: new Float32Array([1, 0]), privacyLevel: 'medium' })
      peer.store.insertPublication(type, record, keys)
      await peer.client.submitPublicationOperation(record)
      peer.publication = record.publicationId
      return peer
    }

    phase = 'match'
    const a = await participant('need'), b = await participant('offer')
    for (const p of peers) await p.manager.syncMailboxes()
    const [match] = a.store.listMailboxMatches()
    assert.ok(match && match.partnerPublicationId === b.publication)
    assert.equal(b.store.listMailboxMatches()[0].matchId, match.matchId)
    phase = 'establishment'
    await a.manager.initiate(match.matchId)
    assert.equal(b.manager.list().length, 0)
    // An empty publication scope withholds the invitation. Including a
    // publication processes offers even when receiveOnly is set.
    await b.manager.syncMailboxes({ publicationIds: [], relationshipIds: [], receiveOnly: true })
    assert.equal(b.manager.list().length, 0)
    await b.manager.syncMailboxes({ publicationIds: [b.publication], relationshipIds: [], receiveOnly: true })
    await a.manager.syncMailboxes()
    const id = a.manager.getByMatchId(match.matchId)?.channelId
    assert.ok(id)
    for (const p of peers) {
      const channel = p.manager.getByChannelId(id)
      assert.ok(channel.status === 'active' && channel.offer.hybrid && channel.accept.hybrid)
      p.relationship = channel.localKeys.relationshipId
      p.history = () => p.manager.listMessages(id)
      assert.equal(p.history().length, 0)
    }
    assert.notEqual(a.relationship, b.relationship)
    observations.activatedOnPublicationSync = b.manager.getByChannelId(id).status === 'active'
    phase = scenario.name
    await scenario(a, b, id, server)
    for (const p of peers) assert.doesNotMatch(JSON.stringify(p.history()), privateMarkers)
    for (const p of peers) p.stop()
    await server.stop({ graceful: false })
    server = undefined
    inspectFiles(root)
  } finally {
    try {
      for (const p of peers) p.stop()
      await server?.stop({ graceful: false })
    } finally { rmSync(root, { recursive: true, force: true }) }
  }
}

// A fixed synthetic protocol over v2 text disclosures, one outstanding
// call at a time. Never use relay deposit as an application acknowledgement.
async function collaboration(a, b, id, server) {
  const organizer = { role: 'a' }, advisor = newAdvisor()
  advise(advisor, { action: 'publish', scope: 'full' }, Date.now())
  async function deliver(from, to, body, nonce, reopen = false) {
    const text = JSON.stringify({ protocol: 'planetary-trial', nonce, body })
    assert.doesNotMatch(text, privateMarkers)
    const before = to.history().length
    if (reopen) to.stop()
    const sent = await from.manager.sendDisclosure(id, text, 'specific')
    assert.equal(from.manager.getTransportQuality(id).lastMode, 'relay-bridged')
    assert.equal(server.getStats().mailbox_envelopes, 1)
    if (reopen) await to.open()
    assert.equal(to.history().length, before)
    await to.receive()
    if (reopen) await to.receive()
    const rows = to.history()
    assert.equal(rows.length, before + 1)
    const received = rows.at(-1)
    assert.ok(received.direction === 'received' && received.messageId === sent.messageId)
    assert.equal(server.getStats().mailbox_envelopes, 0)
    const packet = JSON.parse(received.content.text)
    assert.ok(packet.protocol === 'planetary-trial' && packet.nonce === nonce)
    return packet.body
  }
  async function call(packet) {
    const nonce = randomUUID()
    const request = await deliver(a, b, packet, nonce, packet.operation === 'exchange')
    const reply = incoming(advisor, request, Date.now())
    return deliver(b, a, reply, nonce, reply?.status === 'shared')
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
  // Both peers share one IP. Two publications, two consent deposits and
  // three round trips exhaust the default ten writes per minute.
  await wait(61000)
  phase = 'offline task'
  await act('contact')
  assert.ok(advisor.request.size === 12 && advisor.request.district === 'Riverside')
  advise(advisor, { action: 'evaluate' }, Date.now())
  await act('refresh')
  assert.deepEqual(organizer.project.result, { status: 'pending' })
  advise(advisor, { action: 'share' }, Date.now())
  phase = 'offline finding'
  await act('refresh')
  assert.equal(organizer.project.result.status, 'shared')
  assert.deepEqual(organizer.project.result, advisor.result)
  // Reserve room for cancellation in both directions and channel closure.
  await wait(61000)
  phase = 'cancel'
  await act('cancel')
  assert.ok(!advisor.request && !advisor.draft && advisor.connection.status === 'withdrawn')
  await assert.rejects(act('contact'))
  assert.throws(() => advise(advisor, { action: 'share' }, Date.now()))
  assert.equal(a.history().length, b.history().length)
  observations.workflowMessages = a.history().length
  await a.manager.close(id)
  await b.receive()
  assert.equal(b.manager.getByChannelId(id).status, 'closed')
}

// Counterexamples only. These disposable strings never represent a
// participant's task and never enter Planetary's workflow.
async function pendingClose(a, b, id, server) {
  a.offline = true
  await assert.rejects(a.manager.sendDisclosure(id, 'CANCELED_PROBE', 'general'), /offline fixture/)
  const pending = a.manager.getByChannelId(id).pendingOutbound
  assert.ok(pending && pending.kind === 'channel-message')
  observations.messageHours = (pending.expiresAt - pending.createdAt) / hour
  assert.equal(server.getStats().mailbox_envelopes, 0)
  await assert.rejects(a.manager.close(id), /offline fixture/)
  a.stop()
  a.offline = false
  await a.open()
  await a.receive()
  assert.equal(server.getStats().mailbox_envelopes, 0)
  assert.equal(a.manager.getByChannelId(id).pendingOutbound.messageId, pending.messageId)
  await a.manager.close(id)
  await b.receive()
  observations.pendingDeliveredBeforeClose = b.history().some(row => row.content?.text === 'CANCELED_PROBE')
  assert.equal(b.manager.getByChannelId(id).status, 'closed')
  b.stop()
  await b.open()
  observations.contentRetainedOnReopen = b.history().some(row => row.content?.text === 'CANCELED_PROBE')
}

async function crossedClose(a, b, id) {
  await a.manager.close(id)
  a.stop()
  // B has not synchronized the close. A has already recorded it locally.
  await b.manager.sendDisclosure(id, 'LATE_PROBE', 'general')
  await a.open()
  assert.equal(a.manager.getByChannelId(id).status, 'closed')
  await a.receive()
  observations.receivedAfterLocalClose = a.history().some(row => row.content?.text === 'LATE_PROBE')
  await b.receive()
  assert.equal(b.manager.getByChannelId(id).status, 'closed')
}

async function main() {
  const args = process.argv.slice(2)
  const controls = args.at(-1) === '--controls'
  if (controls) args.pop()
  assert.ok(args.length === 1 || args.length === 2)
  const [checkout, dependencies = checkout] = args
  process.env.RESONANCE_CHANNEL_PQ = 'require-hybrid'
  const api = await packages(realpathSync(checkout), realpathSync(dependencies), desktopRevision)
  for (const scenario of [pendingClose, crossedClose]) await trial(api, scenario)
  if (!controls) await trial(api, collaboration)
  const blockers = Object.entries(observations)
    .filter(([key, value]) => key === 'messageHours' ? value > 1 : value === true)
    .map(([key]) => key)
  return { revision: api.revision, ...observations, blockers }
}

// The upstream relay writes diagnostics directly to stdout. Only emit
// aggregate evidence from this dedicated process, even on assertion failure.
const output = process.stdout.write.bind(process.stdout)
let leaked = false
process.stdout.write = process.stderr.write = chunk => {
  leaked ||= privateMarkers.test(String(chunk)) || contentMarkers.test(String(chunk))
  return true
}
try {
  const report = await main()
  assert.ok(!leaked)
  output(JSON.stringify(report) + '\n')
  if (report.blockers.length) process.exitCode = 2
} catch (error) {
  const line = error.stack?.match(/(\w[\w.-]*\.(?:mjs|ts)):(\d+):\d+/)?.slice(1)
  output(JSON.stringify({ failed: phase, line, rateLimited: /rate_limited/.test(error.message) }) + '\n')
  process.exitCode = 1
}
