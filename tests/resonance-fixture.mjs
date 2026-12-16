// Isolated compatibility experiment. Never attach these profiles to a running
// node. Only the test supervisor can see both owners and the loopback relay.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { contact, frame, readFrame, control, policy, visit } from '../src/resonance-handoff.mjs'
import { packages, desktopRevision } from '../src/resonance-loader.mjs'
import { hour } from '../src/policy.ts'

const privateMarkers = /GOAL_PRIVATE|LEE_PRIVATE|RAW_PRIVATE/
const contentMarkers = /Riverside|CANCELED_PROBE|LATE_PROBE|planetary-trial/
export const observations = {}
export let phase = 'checkout'

export function inspectFiles(dir) {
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

export async function trial({ core, node, relay }, scenario) {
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
          if (peer.channelId) peer.manager?.disconnectDirect(peer.channelId)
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
      peer.manager.setInvitationPolicy(record.publicationId, 'review')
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
    // The publication policy requires a separate owner decision.
    await b.manager.syncMailboxes({ publicationIds: [], relationshipIds: [], receiveOnly: true })
    assert.equal(b.manager.list().length, 0)
    await b.manager.syncMailboxes({ publicationIds: [b.publication], relationshipIds: [], receiveOnly: true })
    assert.equal(b.manager.list().length, 0)
    const [review] = b.manager.listPendingInvitations(b.publication)
    assert.ok(review?.hybrid && review.matchId === match.matchId && review.partnerPublicationId === a.publication)
    await assert.rejects(b.manager.acceptInvitation(review.matchId, 'wrong-offer'))
    assert.equal(b.manager.list().length, 0)
    await b.manager.acceptInvitation(review.matchId, review.offerId)
    await a.manager.syncMailboxes()
    const id = a.manager.getByMatchId(match.matchId)?.channelId
    assert.ok(id)
    for (const p of peers) {
      const channel = p.manager.getByChannelId(id)
      assert.ok(channel.status === 'active' && channel.offer.hybrid && channel.accept.hybrid)
      p.channelId = id
      p.relationship = channel.localKeys.relationshipId
      p.history = () => p.manager.listMessages(id)
      assert.equal(p.history().length, 0)
    }
    assert.notEqual(a.relationship, b.relationship)
    observations.reviewBeforeActivation = true
    phase = scenario.name
    await scenario(a, b, id, server, core)
    for (const p of peers) assert.doesNotMatch(JSON.stringify(p.history()), privateMarkers)
    for (const p of peers) p.stop()
    await server.stop({ graceful: false })
    server = undefined
    inspectFiles(root)
  } finally {
    try {
      for (const p of peers) { p.stop(); p.link?.close() }
      await server?.stop({ graceful: false })
    } finally { rmSync(root, { recursive: true, force: true }) }
  }
}


export async function load(args) {
  assert.ok(args.length === 1 || args.length === 2)
  const [checkout, dependencies = checkout] = args
  process.env.RESONANCE_CHANNEL_PQ = 'require-hybrid'
  return packages(realpathSync(checkout), realpathSync(dependencies), desktopRevision)
}

export async function deliver(from, to, id, protocol, data, deadline, reopen = false) {
  const serialized = JSON.stringify(data)
  assert.doesNotMatch(serialized, privateMarkers)
  if (reopen) to.stop()
  const message = await from.manager.sendApplication(id, frame(protocol, data), deadline)
  if (reopen) await to.open()
  if (from.manager.getTransportQuality(id).lastMode !== 'direct') await to.receive()
  const [row] = to.manager.listApplicationMessages(id)
  assert.ok(row && row.messageId === message && row.expiresAt === deadline)
  const received = readFrame(row, id, protocol, deadline)
  assert.ok(to.manager.removeApplicationMessage(id, message))
  assert.equal(to.manager.listApplicationMessages(id).length, 0)
  return received
}

// Two independent local pins. Even the fresh challenges and proofs use the
// encrypted application path. No access to anyone else's private key.
export async function bind(core, a, b, id, identities, deadline, reopen = false) {
  const [x, y] = [a, b].map((p, i) => {
    p.manager.setApplicationPolicy(id, policy(control))
    return contact(core, () => p.manager, id, identities[i], deadline)
  })
  const until = Math.min(x.until, y.until)
  assert.throws(() => x.check())
  const q = await deliver(a, b, id, control, x.challenge, until, reopen)
  const reply = await deliver(b, a, id, control, { challenge: y.challenge, proof: await y.answer(q) }, until, reopen)
  x.verify(reply.proof)
  assert.throws(() => x.verify(reply.proof))
  y.verify(await deliver(a, b, id, control, await x.answer(reply.challenge), until, reopen))
  for (const p of [a, b]) p.manager.setApplicationPolicy(id, policy(visit))
  x.check()
  y.check()
  return [x, y]
}

export async function aggregate(main) {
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
  } catch (error) {
    const lines = error.stack?.split('\n').filter(l => /\.(mjs|ts):\d+/.test(l)).slice(0, 5)
      .map(l => l.match(/([\w.-]+\.(?:mjs|ts):\d+):/)?.[1])
    output(JSON.stringify({ failed: phase, lines, rateLimited: /rate_limited/.test(error.message) }) + '\n')
    process.exitCode = 1
  }
}
