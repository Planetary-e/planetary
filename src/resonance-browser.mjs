import { strongMatch, weakMatch } from './team.ts'
import {attentionToday,availableToday,configureAttention,countInvitation} from './availability.ts'
import { matcher } from './offline-embedding.mjs'
import { begin, liveWork, text } from './collaboration.ts'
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
import { deferredProtocol, deferredRoute, pacedClient } from './resonance-deferred.mjs'

const load = (checkout, dependencies = checkout) =>
  packages(realpathSync(checkout), realpathSync(dependencies), desktopRevision)

export async function startRelay(root, checkout, dependencies, deferred = true, general = false) {
  const { core, relay } = await load(checkout, dependencies)
  const persistDir = join(root, 'relay')
  const key = relay.loadOrCreateRelayIdentity(persistDir)
  const pin = { did: key.did, mlDsa65: core.hybridPublicKey(key) }
  key.secretKey.fill(0)
  // Only the original interactive fixture overrides relay defaults.
  const server = relay.createRelayServer({ host: '127.0.0.1', port: 0, persistDir, hybridResponses: true,
    ...(deferred ? {} : { maxPublishesPerMin: 180, maxSearchesPerMin: 900 }) })
  await server.start()
  return { settings: JSON.stringify({ port: server.getListeningPort(), pin, deferred, general }), close: () => server.stop({ graceful: false }) }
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
  const { port, pin, deferred = false, general = false, team, reserve = false } = JSON.parse(settings)
  requireThat((role === 'a' || role === 'b') && !identity?.address)
  requireThat(team ? general && team === name && name !== 'default' : name === 'default')
  requireThat(!general || deferred)
  const routed = team && !!process.env.PLANETARY_SHARED_UNTIL
  const canReceive = () => !routed || role !== 'b' || Date.now() < state.receiveUntil
  const protocol = deferred ? deferredProtocol : 'planetary.browser'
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
  const relay = node.createRelayClient({ relayUrl, hybridResponsePins: new Map([[relayUrl, pin]]) })
  const alpha = general && !!process.env.PLANETARY_ALPHA_TWO
  const responsive = alpha && process.env.PLANETARY_LATENCY !== 'reference'
  const profile = alpha && ['reference','candidate'].includes(process.env.PLANETARY_LATENCY)
  // Aggregate synthetic timing only. No job, mailbox, message or identity fields.
  const metrics = profile ? {read:0,write:0,acks:0,relayMs:0,syncMs:0,polls:0,checks:0,
    queuedWriteWaitMs:0,readWaitMs:0,idlePollMs:0,sendOffsets:[],readOffsets:[]} : undefined
  let epoch, lastTick = 0, lastWait
  function measure(kind, ack, start, duration) {
    epoch ??= start
    metrics[kind]++
    if (ack) metrics.acks++
    const offsets = kind==='read' ? metrics.readOffsets : metrics.sendOffsets
    if (offsets.length<40) offsets.push(Math.round(start-epoch))
    metrics.relayMs += Math.round(duration)
  }
  function waitSample() {
    const now = Math.round(performance.now())
    if (lastWait) metrics[lastWait]+=now-lastTick
    lastTick=now
    lastWait=state.paused||state.stage==='idle'||state.stage==='stopped' ? undefined :
      state.outbox && budget.ready('write') ? 'queuedWriteWaitMs' :
      budget.ready('read',2) ? 'readWaitMs' : Date.now()<nextPoll ? 'idlePollMs' : undefined
  }
  const budget = deferred ? pacedClient(db, relay, undefined, profile ? measure : undefined) : undefined
  const client = budget?.client ?? relay
  const manager = node.createPairwiseChannelManagerV2(store, client)
  db.exec('CREATE TABLE IF NOT EXISTS browser_route (slot INTEGER PRIMARY KEY CHECK(slot=1), state TEXT NOT NULL) STRICT')
  const write = db.prepare('INSERT OR REPLACE INTO browser_route VALUES (1,?)')
  let state = JSON.parse(db.prepare('SELECT state FROM browser_route').get()?.state ?? '{"stage":"idle"}')
  if (state.stage !== 'idle') requireThat(!!state.deferred === deferred && !!state.general === general && state.team === team, 'Use the original channel mode.')
  let retryable, proof, verifiedUntil = 0, challenge, unavailable = false, nextPoll = 0
  const channel = () => state.id && manager.getByChannelId(state.id)
  const listing = () => state.item && store.getPublicationForItem(state.item)
  function persist(next, snapshot, receipt) {
    next = { attention:state.attention, ...next, deferred, general, team }
    if (next.stage === 'stopped') {
      delete next.outbox
      delete next.nonce
      delete next.authenticated
    }
    transaction(db, () => {
      write.run(JSON.stringify(next))
      if (snapshot) local.save(snapshot)
      if (receipt) db.prepare('INSERT INTO resonance_receipt VALUES (?)').run(receipt)
    })
    state = next
  }
  function trusted() {
    return !!identity?.allowed && identity.active() && (!state.binding || state.binding === identity.binding) &&
      db.prepare('SELECT binding FROM pairing WHERE role=?').get(role)?.binding === identity.binding
  }
  function allowed() {
    requireThat(trusted() && state.stage !== 'stopped' && (!state.expires || state.expires > Date.now()),
      'Check the original pairing and deadline. You can still stop locally.')
  }
  function active(allowPending = false) {
    allowed()
    const c = channel()
    const selected = db.prepare('SELECT * FROM resonance_session WHERE slot=1').get()
    requireThat(state.stage === 'active' && state.withdrawn && c?.status === 'active' && (allowPending || !c.pendingOutbound) &&
      selected?.channel === state.id && selected.enrollment === identity.binding && !selected.stopped)
  }
  function verified() {
    active()
    requireThat(proof && Date.now() < verifiedUntil, 'Verify the channel again.')
    proof.check()
  }
  function view() {
    return { stage: state.stage, expires: state.expires, deferred, general, ...(profile && {metrics}),
      ...(state.stage==='matched' && state.matchUntil && {matchUntil:state.matchUntil}),
      ...(state.stage==='listing' && state.receiveUntil && {receiveUntil:state.receiveUntil}),
      ...(team && role === 'b' && {attention:attentionToday(state.attention,Date.now()),offerPaused:!!state.offerPaused}),
      team, reserve: reserve && role === 'a', fit: state.fit, weak: !!team && weakMatch(state.fit),
      capabilitySearch: general && !!process.env.RESONANCE_MODELS,
      paused: !!state.paused, queued: !!state.outbox, awaitingOffer: !!state.nonce && !state.authenticated,
      // A new priority also revalidates the question before checking the
      // updated and original records. No extra quota is granted.
      priorityAt: general && role === 'a' ? budget?.ready('read', 7) : undefined,
      synthesisAt: general && role === 'a' ? budget?.ready('read', 5) : undefined,
      resumeAt: budget && Math.max(budget.ready('read', 2), state.outbox || state.closing ? budget.ready('write') : 0),
      verified: deferred ? !!state.authenticated && trusted() && state.expires > Date.now() : !!proof && trusted() && Date.now() < verifiedUntil,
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
      requireThat(!state.paused, 'Resume synchronization to send the withdrawal.')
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
    persist({ stage: 'stopped', offerPaused:state.offerPaused, offerBinding:state.offerBinding })
    unavailable = false
  }
  async function publish(snapshot, wording, receiveUntil) {
    requireThat(trusted() && ['idle', 'stopped'].includes(state.stage) && !state.closing)
    if (team && role === 'b') requireThat(availableToday(state.attention,Date.now()), 'Your invitation limit has been reached.')
    const type = role === 'a' ? 'need' : 'offer'
    const item = randomUUID()
    const now = Date.now()
    const expires = snapshot.view.work?.expires ?? snapshot.view.offer?.expires ?? now + visitWindow
    if(routed && role==='b')requireThat(receiveUntil>now && receiveUntil<=expires)
    let signature = { fingerprintEpoch: 'pilot-static-v1', fingerprint: new Uint8Array(64).fill(general ? 117 : 42) }
    if (wording !== undefined) {
      requireThat(general && process.env.RESONANCE_MODELS, 'Start with verified offline matching files to use capability discovery.')
      const engine = await matcher(core, realpathSync(checkout), realpathSync(deps ?? checkout), process.env.RESONANCE_MODELS)
      try { signature = await engine.signal(type, wording, now) }
      finally { await engine.close() }
      requireThat(trusted() && Date.now() < expires && core.currentFingerprintEpochV2() === signature.fingerprintEpoch)
    }
    const keys = core.generatePublicationKeyMaterial()
    const record = core.createPublicationRecord({ groupId: 'public', ...signature, itemType: type, createdAt: now, expiresAt: receiveUntil ?? expires }, keys)
    store.insertItem({ id: item, type, rawText: general ? 'Open collaboration' : 'Synthetic venue category',
      embedding: new Float32Array([1, 0]), privacyLevel: 'medium' })
    store.insertPublication(item, record, keys)
    manager.setInvitationPolicy(record.publicationId, 'review')
    persist({ stage: 'listing', item, expires, receiveUntil, binding: identity.binding, retry: 'publish' }, snapshot)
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
      const snapshot = local.load()
      if (general) snapshot.view.work.expires = next.expires
      local.save(snapshot)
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
      if (offer?.hybrid && state.stage === 'listing' && canReceive()) {
        // Charge once on first presentation, including requests later
        // declined. Reopening the browser or retrying never charges twice.
        const attention = team ? countInvitation(state.attention, Date.now()) : undefined
        persist({ ...state, attention, stage: 'review', match: offer.matchId, offer: offer.offerId }, local.load())
      }
    } else if (state.stage === 'requested') {
      const c = manager.getByMatchId(state.match)
      if (c?.status === 'active') await activate(c)
    } else {
      const matches = store.listMailboxMatches().filter(m => m.publicationId === publicationId &&
        m.notice.payload.expiresAt > Date.now())
      if (matches.length === 1) {
        const match = matches[0]
        const fit = match.notice.payload.similarity
        if (team && !strongMatch(fit) && !weakMatch(fit)) return
        persist({ ...state, stage: 'matched', match: match.matchId, ...(team ? { fit } : {}),
          ...(routed && {matchUntil:match.notice.payload.expiresAt}) }, local.load())
      }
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
  async function remoteStop(trustLost = false) {
    const snapshot = local.load()
    const { view: owner } = snapshot
    if (general) {
      owner.work = { id: owner.work.id, expires: owner.work.expires, closed: 'withdrawn' }
    } else if (role === 'b') {
      disconnect(owner, 'withdrawn')
      delete owner.offer
    } else if (owner.project && !owner.project.confirmed) {
      const p = owner.project
      if (trustLost) p.trustLost = true
      if (p.connection) p.connection.status = 'withdrawn'
      p.result = { status: 'withdrawn' }
      if (!p.sent && !p.mailUncertain) delete p.invitation
      if (!p.mailUncertain) delete p.confirmation
      delete p.contacting
    }
    persist({ ...state, stage: 'stopped', closing: true }, snapshot)
    for (const row of rows()) forget(row)
    await stop()
  }
  const delayed = deferred && deferredRoute({ core, identity, local, channel, current: () => state,
    persist, active, pull, rows, forget, stop, remoteStop, manager, budget })
  async function serve() {
    if (!await pull()) return remoteStop()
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

  async function requestChannel(weak = false) {
    allowed()
    requireThat(role === 'a' && state.stage === 'matched')
    if (reserve) requireThat(!weak && state.fit >= 0.80, 'Refine this backup search before requesting a channel.')
    requireThat(weak ? team && weakMatch(state.fit) : !team || strongMatch(state.fit))
    if (team) {
      const current = store.listMailboxMatches().filter(m => m.publicationId === listing().publicationId &&
        m.notice.payload.expiresAt > Date.now())
      requireThat(current.length === 1 && current[0].matchId === state.match &&
        current[0].notice.payload.similarity === state.fit, 'Match changed. Close this search and review again.')
    }
    persist({ ...state, retry: weak ? 'weakRequest' : 'request' }, local.load())
    await manager.initiate(state.match)
    persist({ ...state, stage: 'requested', retry: undefined })
  }
  async function decide(accept) {
    allowed()
    requireThat(role === 'b' && state.stage === 'review')
    if (!accept) {
      manager.declineInvitation(state.match, state.offer)
      const snapshot = local.load()
      if (general) snapshot.view.work = { id: snapshot.view.work.id, expires: state.expires, closed: 'withdrawn' }
      else delete snapshot.view.offer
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
    if (state.retry === 'publish') { requireThat(canReceive()); return submit() }
    if (state.retry === 'weakRequest') return requestChannel(true)
    if (state.retry === 'request') return requestChannel()
    if (state.retry === 'accept') return decide(true)
    if (state.stage !== 'active') return discover()
    if (delayed) {
      await withdraw()
      return delayed.sync()
    }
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
  async function checkWork() {
    if (metrics) metrics.checks++
    requireThat(general && !state.paused && state.authenticated)
    active()
    if (!await pull()) {
      await remoteStop()
      throw new Blocked('The other participant closed this collaboration.')
    }
    active()
  }

  async function generalCommand(cmd, snapshot, receiveUntil) {
    const owner = snapshot.view
    const w = owner.work
    const idle = ['idle', 'stopped'].includes(state.stage) && !state.closing
    if (team && !routed) requireThat(!['offerWork','findWork'].includes(cmd.action),'Use reviewed capability discovery for this group.')
    if (cmd.action === 'setAttention') {
      exact(cmd,'action,limit')
      requireThat(team && role === 'b' && idle && (!w || w.closed || state.offerPaused))
      persist({ ...state, attention:configureAttention(state.attention,cmd.limit,Date.now()) }, snapshot)
    } else if (cmd.action === 'pauseOffer') {
      exact(cmd,'action')
      requireThat(team && role === 'b' && w?.offer && !w.closed && !w.invitation &&
        state.stage === 'listing' && !state.id && !state.closing)
      // Stop locally before attempting a signed withdrawal. If offline,
      // normal paced closure retries must finish before another publication.
      persist({ ...state, stage:'stopped', retry:undefined, closing:true, offerPaused:true,
        offerBinding:state.binding },snapshot)
      try { await stop() } catch { unavailable=true }
    } else if (cmd.action === 'resumeOffer') {
      exact(cmd,'action,approved')
      liveWork(w,Date.now())
      requireThat(team && role === 'b' && idle && state.offerPaused && w.offer &&
        state.offerBinding && state.offerBinding === identity?.binding && !w.invitation && cmd.approved === true)
      await publish(snapshot,w.offer.text)
    } else if (cmd.action === 'offerSkill') {
      exact(cmd, 'action,approved,model,text')
      requireThat(role === 'b' && idle && !w && cmd.approved === true)
      owner.work = begin(role, { action:'offerWork', text:cmd.text, model:cmd.model }, Date.now())
      await publish(snapshot, owner.work.offer.text)
    } else if (cmd.action === 'withdrawSearch') {
      exact(cmd, 'action')
      liveWork(w, Date.now())
      requireThat(team && role === 'a' && !w.human && !w.offer && !w.invitation &&
        ['listing', 'matched'].includes(state.stage) && !state.id && !state.retry &&
        !state.closing && state.expires === w.expires)
      // Invalidate the old selection before attempting relay I/O. A new
      // publication requires another explicit findSkill after withdrawal.
      persist({ ...state, stage: 'stopped', closing: true }, snapshot)
      try { await stop() } catch { unavailable = true }
    } else if (cmd.action === 'findSkill') {
      exact(cmd, 'action,approved,wording')
      liveWork(w, Date.now())
      requireThat(role === 'a' && idle && !w.human && !w.offer && cmd.approved === true)
      await publish(snapshot, text(cmd.wording,240))
    } else if (['objective', 'offerWork'].includes(cmd.action)) {
      requireThat(idle && !w && !(reserve && role === 'a'))
      owner.work = begin(role, cmd, Date.now())
      if (process.env.PLANETARY_SHARED_UNTIL) {
        const deadline = Number(process.env.PLANETARY_SHARED_UNTIL)
        requireThat(Number.isSafeInteger(deadline) && Date.now()<deadline && deadline<=owner.work.expires)
        owner.work.shared = true
        owner.work.expires = Math.min(deadline,receiveUntil ?? deadline)
      }
      if (role === 'a') local.save(snapshot)
      else await publish(snapshot, undefined, receiveUntil)
    } else if (cmd.action === 'closeWork') {
      exact(cmd, 'action')
      requireThat(w && !w.human)
      owner.work = { id: w.id, expires: w.expires, closed: 'withdrawn' }
      if (idle) persist({ ...state, offerPaused:undefined, offerBinding:undefined },snapshot)
      else {
        persist({ ...state, stage: 'stopped', closing: true, offerPaused:undefined, offerBinding:undefined }, snapshot)
        try { await stop() } catch { unavailable = true }
      }
    } else if (cmd.action === 'clearWork') {
      exact(cmd, 'action')
      requireThat(idle && w?.closed && !w.human?.closing)
      delete owner.work
      if(state.offerPaused)persist({ ...state, offerPaused:undefined, offerBinding:undefined },snapshot)
      else local.save(snapshot)
    } else if (cmd.action === 'findWork') {
      exact(cmd, 'action')
      liveWork(w, Date.now())
      requireThat(role === 'a' && idle && !w.human && !w.offer)
      await publish(snapshot)
    } else {
      requireThat(state.stage === 'active')
      // Shared goal review checks the peer immediately before refreshing
      // the private inbox. Never interpret a plain review as a release.
      if (cmd.action === 'reviewWork' && !w?.shared) await checkWork()
      await delayed.command(cmd, snapshot)
      nextPoll = 0
    }
    return true
  }
  async function command(cmd, receiveUntil) {
    const snapshot = local.load()
    const { view: owner } = snapshot
    const action = cmd.action
    if (['requestWeakChannel', 'requestChannel', 'acceptChannel', 'declineChannel', 'verifyChannel', 'stopChannel', 'retryChannel'].includes(action)) {
      exact(cmd, 'action')
    }
    if (delayed && ['pauseSync', 'resumeSync'].includes(action)) {
      exact(cmd, 'action')
      const pause = action === 'pauseSync'
      requireThat(pause ? state.stage === 'active' && !state.paused : state.paused)
      persist({ ...state, paused: pause }, snapshot)
      nextPoll = 0
      return true
    }
    if (state.paused) requireThat(action !== 'retryChannel',
      'Resume synchronization to finish this operation.')
    if (general && !['retryChannel', 'requestWeakChannel', 'requestChannel', 'acceptChannel', 'declineChannel'].includes(action)) {
      return generalCommand(cmd, snapshot, receiveUntil)
    }
    if (delayed && role === 'b' && action === 'revoke') {
      advise(owner, cmd, Date.now())
      disconnect(owner, 'withdrawn')
      persist({ ...state, stage: 'stopped', closing: true }, snapshot)
      try { await stop() } catch { unavailable = true }
      return true
    }
    if (delayed && state.stage === 'active' && await delayed.command(cmd, snapshot)) {
      if (state.outbox || action === 'refresh') nextPoll = 0
      return true
    }
    if (action === 'stopChannel') {
      requireThat(role === 'b' && owner.connection?.status === 'declined')
      if (delayed) {
        persist({ ...state, stage: 'stopped', closing: true }, snapshot)
        try { await stop() } catch { unavailable = true }
        return true
      }
      await stop()
      local.save(snapshot)
    } else if (action === 'retryChannel') {
      await retry()
    } else if (action === 'requestChannel' || action === 'requestWeakChannel') {
      await requestChannel(action === 'requestWeakChannel')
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
  async function tick(reservedReads = 0) {
    if (metrics) waitSample()
    if (!general && delayed && state.stage === 'stopped' && !state.closing && role === 'a') {
      const snapshot = local.load()
      const p = snapshot.view.project
      if (p?.closePending && !['pending', 'connected'].includes(p.mailLink?.status)) {
        if (p.connection && ['pending', 'connected', 'inviting'].includes(p.connection.status)) {
          p.connection.status = 'withdrawn'
        }
        delete p.closePending
        local.save(snapshot)
      }
      return
    }
    if (delayed && !state.paused && state.closing && Date.now() >= nextPoll && !budget.ready('write')) {
      nextPoll = Date.now() + 10_000
      return stop()
    }
    if (state.stage === 'idle' || state.stage === 'stopped') return
    if (!trusted()) {
      if (delayed) return state.id ? remoteStop(true) : stop()
      return
    }
    if (state.expires <= Date.now() || (state.stage==='listing' && !canReceive())) {
      const snapshot = local.load()
      if (general) {
        snapshot.view.work = { id: snapshot.view.work.id, expires: state.expires, closed: 'expired' }
      } else if (role === 'b') {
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
    if (!general && delayed && role === 'a') {
      const p = local.load().view.project
      if (!p || p.canceled || p.ended || p.closePending) return stop()
    }
    // Preserve the remaining owner checks without deferring expiry,
    // pairing loss or cancellation handling above.
    if (state.paused || delayed && budget.ready('read', 2 + reservedReads)) return
    if (Date.now() < nextPoll || state.retry || (!delayed && channel()?.pendingOutbound) ||
      state.stage === 'active' && !state.withdrawn) return
    // After an extended quota wait the peer may also have just resumed.
    // Allow one early recheck. A send needs more time for the peer's UI
    // to refresh. Keep the read/ACK guard, idle pacing and failure backoff.
    const sent = !!state.outbox
    const resumed = responsive && nextPoll > 0 && Date.now() - nextPoll >= 5500
    const started = profile ? performance.now() : 0
    try {
      if (delayed && state.stage === 'active') await delayed.sync()
      else if (role === 'b' && state.stage === 'active') await serve()
      else if (state.stage === 'listing' || state.stage === 'requested') await discover()
      else return
      unavailable = false
      if (metrics) {metrics.polls++;metrics.syncMs += Math.round(performance.now()-started)}
      const interval = delayed ? 5500 : state.stage === 'active' ? 100 : 900
      // Stagger the first recheck of discovery. The person requesting a
      // channel needs to allow for an invitation and a separate approval.
      let after = interval
      if (responsive && !nextPoll && !sent && !state.outbox && ['listing','requested'].includes(state.stage))
        after = role === 'b' ? 2000 : 4500
      if (resumed && !state.outbox) after = sent ? 3500 : 1000
      nextPoll = Date.now() + after
    } catch {
      unavailable = true
      nextPoll = Date.now() + (delayed ? 10_000 : 2000)
    }
  }
  return { checkWork, peer: delayed ? delayed.peer : peer, view, command, tick, stop, stopped: () => ['idle', 'stopped'].includes(state.stage) && !state.closing }
}
