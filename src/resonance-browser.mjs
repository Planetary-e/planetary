// Synthetic loopback route. The supervisor supplies a public relay pin only.
// Owner commands, private snapshots and mail never pass through the relay.
import { randomBytes, randomUUID } from 'node:crypto'
import { existsSync, lstatSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { exact, disconnect, identifier } from './connection.ts'
import { Blocked, requireThat, visitWindow } from './policy.ts'
import { nodeDirectory } from './runtime.ts'
import { desktopRevision, packages } from './resonance-loader.mjs'
import { contact, frame, policy, readFrame, stopChannel } from './resonance-handoff.mjs'
import { selectRelationship, transaction, withdrawListing } from './resonance-session.mjs'
import { collaborationOver, incoming } from './transport.ts'
import { advise } from './workflow.ts'

const protocol = 'planetary.browser'
const load = (checkout, dependencies = checkout) =>
  packages(realpathSync(checkout), realpathSync(dependencies), desktopRevision)

export async function startRelay(root, checkout, dependencies) {
  const { core, relay } = await load(checkout, dependencies)
  const persistDir = join(root, 'relay')
  const key = relay.loadOrCreateRelayIdentity(persistDir)
  const pin = { did: key.did, mlDsa65: core.hybridPublicKey(key) }
  key.secretKey.fill(0)
  // Two interactive clients share one loopback address. Keep the upstream
  // default-quota qualification separate from this responsive UI fixture.
  const server = relay.createRelayServer({ host: '127.0.0.1', port: 0, persistDir, hybridResponses: true,
    maxPublishesPerMin: 180, maxSearchesPerMin: 900 })
  await server.start()
  return { settings: JSON.stringify({ port: server.getListeningPort(), pin }), close: () => server.stop({ graceful: false }) }
}

function privateKey(dir) {
  const path = join(dir, 'channel.key')
  if (!existsSync(path)) {
    requireThat(!existsSync(join(dir, 'channel.sqlite')), 'Missing local channel key.')
    writeFileSync(path, randomBytes(32), { flag: 'wx', mode: 0o600 })
  }
  const stat = lstatSync(path)
  requireThat(stat.isFile() && stat.nlink === 1 && stat.size === 32 && !(stat.mode & 0o077) &&
    (!process.getuid || stat.uid === process.getuid()))
  return readFileSync(path)
}

export async function browserRoute(local, identity, name, settings) {
  const { db } = local
  const role = local.load().view.role
  requireThat(name === 'default' && (role === 'a' || role === 'b') && !identity?.address)
  const { port, pin } = JSON.parse(settings)
  requireThat(Number.isInteger(port) && port > 0 && port <= 65535)
  const relayUrl = 'ws://127.0.0.1:' + port
  const { RESONANCE_CHECKOUT: checkout, RESONANCE_DEPENDENCIES: deps } = process.env
  process.env.RESONANCE_CHANNEL_PQ = 'require-hybrid'
  const { node, core } = await load(checkout, deps)
  const dir = nodeDirectory(role, name)
  const path = join(dir, 'channel.sqlite')
  const stat = lstatSync(path, { throwIfNoEntry: false })
  requireThat(!stat || stat.isFile() && stat.nlink === 1 && !(stat.mode & 0o077))
  const store = await node.openStoreAsync(path, privateKey(dir))
  const client = node.createRelayClient({ relayUrl, hybridResponsePins: new Map([[relayUrl, pin]]) })
  const manager = node.createPairwiseChannelManagerV2(store, client)
  db.exec('CREATE TABLE IF NOT EXISTS browser_route (slot INTEGER PRIMARY KEY CHECK(slot=1), state TEXT NOT NULL) STRICT')
  const write = db.prepare('INSERT OR REPLACE INTO browser_route VALUES (1,?)')
  let state = JSON.parse(db.prepare('SELECT state FROM browser_route').get()?.state ?? '{"stage":"idle"}')
  let retryable, proof, verifiedUntil = 0, challenge, unavailable = false, nextPoll = 0
  const channel = () => state.id && manager.getByChannelId(state.id)
  const listing = () => state.item && store.getPublicationForItem(state.item)
  function persist(next, snapshot) {
    transaction(db, () => {
      write.run(JSON.stringify(next))
      if (snapshot) local.save(snapshot)
    })
    state = next
  }
  function trusted() {
    return identity?.allowed && identity.active() && (!state.binding || state.binding === identity.binding) &&
      db.prepare('SELECT binding FROM pairing WHERE role=?').get(role)?.binding === identity.binding
  }
  function allowed() {
    requireThat(trusted() && state.stage !== 'stopped' && (!state.expires || state.expires > Date.now()),
      'Check the original pairing and deadline. You can still stop locally.')
  }
  function active() {
    allowed()
    const c = channel()
    const selected = db.prepare('SELECT * FROM resonance_session WHERE slot=1').get()
    requireThat(state.stage === 'active' && state.withdrawn && c?.status === 'active' && !c.pendingOutbound &&
      selected?.channel === state.id && selected.enrollment === identity.binding && !selected.stopped)
  }
  function verified() {
    active()
    requireThat(proof && Date.now() < verifiedUntil, 'Verify the channel again.')
    proof.check()
  }
  function view() {
    return { stage: state.stage, expires: state.expires, verified: !!proof && trusted() && Date.now() < verifiedUntil,
      pending: !!channel()?.pendingOutbound || !!state.retry || (state.stage === 'active' && !state.withdrawn),
      unavailable, closing: !!state.closing }
  }
  async function withdraw() {
    if (!listing() || state.withdrawn) return
    await withdrawListing(core, store, client, state.item)
    persist({ ...state, withdrawn: true })
  }
  async function stop() {
    if (state.stage === 'idle' || (state.stage === 'stopped' && !state.closing)) return
    proof = undefined
    verifiedUntil = 0
    persist({ ...state, stage: 'stopped', closing: true, retry: undefined })
    if (state.id) {
      db.exec('UPDATE resonance_session SET stopped=1')
      await stopChannel(manager, state.id)
      if (channel().pendingOutbound) {
        requireThat(channel().pendingOutbound.kind === 'channel-close')
        await manager.close(state.id)
      }
      requireThat(channel().status === 'closed' && !channel().pendingOutbound)
    } else if (state.match) {
      const prior = manager.getByMatchId(state.match)
      if (['offer-pending', 'offer-sent', 'accept-pending'].includes(prior?.status)) {
        manager.cancelPending(state.match)
      } else if (prior?.channelId && prior.status === 'active') {
        // Activation may have reached the transport store just before a
        // crash, without a corresponding application selection.
        await stopChannel(manager, prior.channelId)
      }
    }
    await withdraw()
    persist({ stage: 'stopped' })
    unavailable = false
  }
  async function publish(snapshot) {
    requireThat(trusted() && ['idle', 'stopped'].includes(state.stage) && !state.closing)
    const type = role === 'a' ? 'need' : 'offer'
    const item = randomUUID()
    const now = Date.now()
    const expires = snapshot.view.offer?.expires ?? now + visitWindow
    const keys = core.generatePublicationKeyMaterial()
    const record = core.createPublicationRecord({ groupId: 'public', fingerprintEpoch: 'pilot-static-v1',
      fingerprint: new Uint8Array(64).fill(42), itemType: type, createdAt: now, expiresAt: expires }, keys)
    store.insertItem({ id: item, type, rawText: 'Synthetic venue category',
      embedding: new Float32Array([1, 0]), privacyLevel: 'medium' })
    store.insertPublication(item, record, keys)
    manager.setInvitationPolicy(record.publicationId, 'review')
    persist({ stage: 'listing', item, expires, binding: identity.binding, retry: 'publish' }, snapshot)
    await submit()
  }
  async function submit() {
    allowed()
    const ack = await client.submitPublicationOperation(listing().record)
    requireThat(ack.status === 'ok')
    persist({ ...state, retry: undefined })
    await discover()
  }
  async function activate(c) {
    allowed()
    requireThat(c?.matchId === state.match && c.localPublicationId === listing().publicationId)
    const id = c.channelId
    manager.setApplicationPolicy(id, policy(protocol))
    transaction(db, () => {
      if (db.prepare("SELECT 1 FROM sqlite_master WHERE name='resonance_session'").get()) {
        db.exec('DELETE FROM resonance_session WHERE stopped=1')
      }
      selectRelationship(local, identity, manager, id)
      const next = { ...state, id, stage: 'active', retry: undefined, expires: Math.min(state.expires, c.offer.expiresAt) }
      write.run(JSON.stringify(next))
      local.save(local.load())
    })
    state = JSON.parse(db.prepare('SELECT state FROM browser_route').get().state)
    await withdraw()
  }
  async function discover() {
    allowed()
    const { publicationId } = listing()
    await manager.syncMailboxes({ publicationIds: [publicationId], relationshipIds: [], receiveOnly: true })
    allowed()
    if (role === 'b') {
      const [offer] = manager.listPendingInvitations(publicationId)
      if (offer?.hybrid && state.stage === 'listing') {
        persist({ ...state, stage: 'review', match: offer.matchId, offer: offer.offerId }, local.load())
      }
    } else if (state.stage === 'requested') {
      const c = manager.getByMatchId(state.match)
      if (c?.status === 'active') await activate(c)
    } else {
      const matches = store.listMailboxMatches().filter(m => m.publicationId === publicationId &&
        m.notice.payload.expiresAt > Date.now())
      if (matches.length === 1) persist({ ...state, stage: 'matched', match: matches[0].matchId }, local.load())
    }
  }

  const rows = () => manager.listApplicationMessages(state.id)
  const forget = row => requireThat(manager.removeApplicationMessage(state.id, row.messageId))
  async function pull() {
    allowed()
    const c = channel()
    await manager.syncMailboxes({ publicationIds: [], relationshipIds: [c.localKeys.relationshipId], receiveOnly: true })
    allowed()
    return channel().status === 'active'
  }
  async function send(body, deadline) {
    active()
    requireThat(Date.now() < deadline && deadline <= state.expires)
    const revision = local.load().revision
    try { await manager.sendApplication(state.id, frame(protocol, body), deadline) }
    catch (error) {
      const op = channel()?.pendingOutbound
      if (op) retryable = { id: op.messageId, revision }
      throw error
    }
    active()
  }
  // Request and response share only a fresh correlation ID. A relay ACK
  // cannot substitute for a reply from the enrolled application.
  async function roundTrip(data, deadline) {
    const key = randomUUID()
    await send({ key, ...data }, deadline)
    const end = Math.min(deadline, Date.now() + 4500)
    while (Date.now() < end) {
      requireThat(await pull())
      active()
      for (const row of rows()) {
        forget(row)
        if (row.expiresAt <= Date.now()) continue
        const msg = readFrame(row, state.id, protocol, state.expires)
        if (msg.key !== key) continue
        requireThat(row.expiresAt <= deadline)
        return { msg, expires: row.expiresAt }
      }
      await wait(100)
    }
    throw new Blocked('No verified reply yet. Check the other workspace before retrying.')
  }
  // A single browser protocol carries three disjoint, strictly checked
  // shapes. No task bytes are accepted during either proof step.
  async function verify() {
    active()
    verifiedUntil = 0
    proof = contact(core, () => manager, state.id, identity, state.expires, protocol)
    const { msg, expires } = await roundTrip({ challenge: proof.challenge }, proof.until)
    exact(msg, 'answer,challenge,key')
    proof.verify(msg.answer)
    const reply = await roundTrip({ answer: await proof.answer(msg.challenge) }, expires)
    exact(reply.msg, 'key,verified')
    requireThat(reply.msg.verified === proof.challenge)
    verifiedUntil = reply.expires
    verified()
  }
  async function respond(row) {
    active()
    const msg = readFrame(row, state.id, protocol, state.expires)
    const { key } = msg
    identifier(key)
    if ('challenge' in msg) {
      exact(msg, 'challenge,key')
      verifiedUntil = 0
      proof = contact(core, () => manager, state.id, identity, Math.min(state.expires, row.expiresAt), protocol)
      challenge = msg.challenge
      const answer = await proof.answer(challenge)
      return send({ key, challenge: proof.challenge, answer }, proof.until)
    }
    if ('answer' in msg) {
      exact(msg, 'answer,key')
      requireThat(proof && row.expiresAt <= proof.until)
      proof.verify(msg.answer)
      verifiedUntil = row.expiresAt
      verified()
      return send({ key, verified: challenge }, verifiedUntil)
    }
    exact(msg, 'key,packet,session')
    verified()
    requireThat(msg.session === challenge && row.expiresAt <= verifiedUntil)
    const packet = msg.packet
    requireThat(['discover', 'invite', 'check', 'receive', 'exchange'].includes(packet.operation))
    if (packet.operation !== 'discover') requireThat(row.expiresAt <= packet.ref.expires)
    const result = transaction(db, () => {
      const snapshot = local.load()
      const before = JSON.stringify(snapshot.view)
      const reply = incoming(snapshot.view, packet, Date.now())
      if (JSON.stringify(snapshot.view) !== before) local.save(snapshot)
      verified()
      requireThat(Date.now() < row.expiresAt)
      db.prepare('INSERT INTO resonance_receipt VALUES (?)').run(row.messageId)
      return reply
    })
    // Only the canonical result projected by incoming can leave this node.
    // The local note, method, draft, private goal and mailbox stay local.
    verified()
    await send({ key, reply: result }, row.expiresAt)
  }
  async function serve() {
    if (!await pull()) {
      const snapshot = local.load()
      disconnect(snapshot.view, 'withdrawn')
      delete snapshot.view.offer
      persist({ ...state, stage: 'stopped', closing: true }, snapshot)
      return stop()
    }
    for (const row of rows()) {
      if (row.expiresAt <= Date.now() || db.prepare('SELECT 1 FROM resonance_receipt WHERE message=?').get(row.messageId)) {
        forget(row)
        continue
      }
      // A stale or malformed request cannot become authorized by a later
      // proof. An unconfirmed sender reconciles via its original task ID.
      try { await respond(row) } finally { forget(row) }
    }
  }
  const peer = collaborationOver(async packet => {
    if (packet.operation === 'close') {
      await stop()
      return { ...packet.ref, status: 'withdrawn' }
    }
    requireThat(['active', 'stopped'].includes(state.stage))
    if (state.stage === 'stopped' || !await pull()) {
      verifiedUntil = 0
      if (packet.operation === 'discover') return null
      return packet.operation === 'invite' || packet.operation === 'check'
        ? { ...packet.ref, status: 'withdrawn' } : { status: 'withdrawn' }
    }
    if (!proof || Date.now() + 5000 >= verifiedUntil) await verify()
    verified()
    const until = Math.min(verifiedUntil, packet.ref?.expires ?? state.expires)
    try {
      const { msg } = await roundTrip({ session: proof.challenge, packet }, until)
      verified()
      exact(msg, 'key,reply')
      return msg.reply
    } catch (error) {
      verifiedUntil = 0
      throw error
    }
  })

  async function requestChannel() {
    allowed()
    requireThat(role === 'a' && state.stage === 'matched')
    persist({ ...state, retry: 'request' }, local.load())
    await manager.initiate(state.match)
    persist({ ...state, stage: 'requested', retry: undefined })
  }
  async function decide(accept) {
    allowed()
    requireThat(role === 'b' && state.stage === 'review')
    if (!accept) {
      manager.declineInvitation(state.match, state.offer)
      const snapshot = local.load()
      delete snapshot.view.offer
      persist({ ...state, stage: 'stopped', closing: true }, snapshot)
      return stop()
    }
    persist({ ...state, retry: 'accept' }, local.load())
    const c = manager.getByMatchId(state.match)
    const result = c?.status === 'active' ? c : c?.status === 'accept-pending'
      ? await manager.initiate(state.match) : await manager.acceptInvitation(state.match, state.offer)
    await activate(result)
  }
  async function retry() {
    if (state.closing) return stop()
    allowed()
    if (state.retry === 'publish') return submit()
    if (state.retry === 'request') return requestChannel()
    if (state.retry === 'accept') return decide(true)
    if (state.stage !== 'active') return discover()
    const c = channel()
    const op = c.pendingOutbound
    if (op) {
      // After a restart a previous proof is gone. Never flush a live
      // disclosure then, or when the owner's view has subsequently changed.
      requireThat(op.kind === 'channel-message')
      if (op.expiresAt > Date.now()) {
        requireThat(retryable?.id === op.messageId && retryable.revision === local.load().revision &&
          proof && Date.now() < verifiedUntil && op.expiresAt <= verifiedUntil,
          'Wait for the queued copy to expire or cancel. A previous attempt may have arrived.')
      }
      requireThat(await pull())
      await manager.syncMailboxes({ publicationIds: [], relationshipIds: [c.localKeys.relationshipId] })
      requireThat(!channel().pendingOutbound)
      retryable = undefined
    }
    await withdraw()
    if (role === 'a') await verify()
  }
  async function command(cmd) {
    const snapshot = local.load()
    const { view: owner } = snapshot
    const action = cmd.action
    if (['requestChannel', 'acceptChannel', 'declineChannel', 'verifyChannel', 'stopChannel', 'retryChannel'].includes(action)) {
      exact(cmd, 'action')
    }
    if (action === 'stopChannel') {
      requireThat(role === 'b' && owner.connection?.status === 'declined')
      await stop()
      local.save(snapshot)
    } else if (action === 'retryChannel') {
      await retry()
    } else if (action === 'requestChannel') {
      await requestChannel()
    } else if (action === 'acceptChannel' || action === 'declineChannel') {
      await decide(action === 'acceptChannel')
    } else if (action === 'verifyChannel') {
      requireThat(role === 'a' && state.stage === 'active')
      await verify()
    } else if (role === 'b' && action === 'publish') {
      advise(owner, cmd, Date.now())
      // The fixed need includes access. A capacity-only offer never
      // participates in that search or enables channel approval.
      if (cmd.scope === 'capacity') {
        requireThat(['idle', 'stopped'].includes(state.stage) && !state.closing)
        local.save(snapshot)
      } else await publish(snapshot)
    } else if (role === 'b' && ['disconnect', 'withdraw'].includes(action)) {
      advise(owner, cmd, Date.now())
      persist({ ...state, stage: 'stopped', closing: true }, snapshot)
      try { await stop() } catch { unavailable = true }
    } else if (role === 'a' && action === 'search' && state.stage !== 'active') {
      const p = owner.project
      requireThat(p?.size && p.district && !p.canceled && !p.ended && !p.connection && !p.ask && !state.closing)
      if (['idle', 'stopped'].includes(state.stage)) {
        p.searched = true
        delete p.offer
        await publish(snapshot)
      } else {
        requireThat(!state.retry && ['requested', 'listing'].includes(state.stage))
        await discover()
      }
    } else {
      if (role === 'b' && ['acceptConnection', 'share', 'evaluate', 'learn'].includes(action)) {
        active()
        requireThat(await pull(), 'The peer closed this channel.')
        active()
      }
      if (role === 'a' && ['clarify', 'start'].includes(action)) {
        requireThat(['idle', 'stopped'].includes(state.stage) && !state.closing)
      }
      return false
    }
    unavailable = false
    return true
  }
  async function tick() {
    if (state.stage === 'idle' || state.stage === 'stopped' || !trusted()) return
    if (state.expires <= Date.now()) {
      const snapshot = local.load()
      if (role === 'b') {
        disconnect(snapshot.view, 'expired')
        delete snapshot.view.offer
      } else if (snapshot.view.project && !snapshot.view.project.confirmed) {
        const p = snapshot.view.project
        if (p.connection) p.connection.status = 'expired'
        p.result = { status: 'expired' }
        delete p.contacting
      }
      persist({ ...state, stage: 'stopped', closing: true }, snapshot)
      return stop()
    }
    if (Date.now() < nextPoll || state.retry || channel()?.pendingOutbound ||
      state.stage === 'active' && !state.withdrawn) return
    try {
      if (role === 'b' && state.stage === 'active') await serve()
      else if (state.stage === 'listing' || state.stage === 'requested') await discover()
      else return
      unavailable = false
      nextPoll = Date.now() + (state.stage === 'active' ? 100 : 900)
    } catch {
      unavailable = true
      nextPoll = Date.now() + 2000
    }
  }
  return { peer, view, command, tick, stop, stopped: () => ['idle', 'stopped'].includes(state.stage) && !state.closing }
}
