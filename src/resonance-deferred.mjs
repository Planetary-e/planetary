import { projectMessage, applyMessage, decide, liveWork } from './collaboration.ts'
import { createHash, randomUUID } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import { checkedConnection, exact, identifier, reference, same } from './connection.ts'
import { Blocked, requireThat } from './policy.ts'
import { commitment, publicSize, signatureSize, verifyProof } from './signer.ts'
import { collaborationOver, incoming, parseResult } from './transport.ts'
import { advise, organize } from './workflow.ts'
import { frame, readFrame } from './resonance-handoff.mjs'

export const deferredProtocol = 'planetary.deferred'

// Two owners on one loopback address. Each independently reserves at most
// half the default allowance, including failed attempts and mailbox ACKs.
// Persist before dispatch so restarting an owner cannot reset its allowance.
const steadyTime = () => Math.floor(performance.timeOrigin + performance.now())
export function pacedClient(db, client, clock = steadyTime, measured) {
  db.exec('CREATE TABLE IF NOT EXISTS relay_budget (kind TEXT, at INTEGER) STRICT')
  const prune = db.prepare('DELETE FROM relay_budget WHERE at < ?')
  const times = db.prepare('SELECT at FROM relay_budget WHERE kind=? ORDER BY at')
  const add = db.prepare('INSERT INTO relay_budget VALUES (?,?)')
  const window = 61_000
  function ready(kind, count = 1) {
    const live = times.all(kind).filter(row => row.at + window >= clock())
    const index = live.length + count - (kind === 'write' ? 5 : 15) - 1
    return index < 0 ? 0 : live[index].at + window + 1
  }
  const paced = {}
  for (const method of ['submitPublicationOperation', 'depositMailboxEnvelope', 'depositRelationshipMailboxEnvelope',
    'fetchMailbox', 'fetchRelationshipMailbox', 'acknowledgeMailbox', 'acknowledgeRelationshipMailbox']) {
    const kind = /^(fetch|acknowledge)/.test(method) ? 'read' : 'write'
    paced[method] = async (...args) => {
      requireThat(!ready(kind), 'Waiting for the local relay allowance. The deadline stays unchanged.')
      const now = clock()
      prune.run(now - window)
      add.run(kind, now)
      // Forward the original deadline, abort signal and beforeSend guard.
      if (!measured) return client[method](...args)
      const start = performance.now()
      try { return await client[method](...args) }
      finally { measured(kind, method.startsWith('acknowledge'), start, performance.now() - start) }
    }
  }
  return { client: paced, ready }
}

function digest(value) {
  return createHash('sha256').update(value).digest()
}

// A detached proof authorizes just this projection on this sequence, never
// an open-ended session. Both public keys were pinned before discovery.
export function statement(core, channel, role, sequence, expires, body) {
  const { offer, accept, application } = channel
  requireThat(offer.hybrid && accept.hybrid && application?.protocol === deferredProtocol &&
    application.version === 1 && application.retention === 'handoff' &&
    Number.isSafeInteger(sequence) && Number.isSafeInteger(expires) && expires <= offer.expiresAt &&
    expires > Date.now())
  const transcript = digest(core.hybridConsentTranscriptV1(offer, accept)).toString('hex')
  return digest(JSON.stringify([deferredProtocol, 1, transcript, accept.messageId, role, sequence, expires, body]))
}

export function authenticate(core, channel, identity, row, expires) {
  const message = readFrame(row, channel.channelId, deferredProtocol, expires)
  exact(message, 'body,proof')
  const { body, proof } = message
  requireThat(typeof proof === 'string' && identity.active() && identity.allowed)
  const bytes = Buffer.from(proof, 'base64')
  const key = bytes.subarray(0, publicSize)
  requireThat(bytes.length === publicSize + signatureSize && bytes.toString('base64') === proof &&
    commitment(key) === identity.peerHash)
  const other = identity.role === 'a' ? 'b' : 'a'
  verifyProof(key, statement(core, channel, other, row.sequence, row.expiresAt, body), bytes.subarray(publicSize))
  identifier(body.nonce)
  return body
}

function openProject(p) {
  requireThat(p && !p.ended && !p.canceled && !p.confirmed && !p.closePending && !p.trustLost)
  return p
}

function connected(link) {
  requireThat(link?.status === 'connected' && link.expires > Date.now())
  return reference(link)
}

// Store only intent and the transport slot. Reconstruct the approved wire
// projection from current local grants, even after a crash or an outage.
export function projection(owner, state) {
  const { kind } = state.outbox
  const { nonce } = state
  identifier(nonce)
  if (state.general) {
    requireThat(state.authenticated || kind === 'hello')
    return projectMessage(owner.work, owner.role, kind, nonce, Date.now())
  }
  const a = owner.role === 'a'
  const p = a ? openProject(owner.project) : owner
  if (a && kind === 'hello') {
    requireThat(!p.connection && !p.offer)
    return { kind, nonce }
  }
  if (!a && kind === 'offer') {
    const offer = incoming(owner, { operation: 'discover' }, Date.now())
    requireThat(offer)
    return { kind, nonce, offer: { id: offer.id, summary: offer.summary, expires: offer.expires } }
  }
  requireThat(state.authenticated && p.connection?.expires > Date.now())
  if (a && kind === 'invite') {
    requireThat(p.connection.status === 'pending')
    return { kind, nonce, ref: reference(p.connection) }
  }
  if (!a && kind === 'decision') {
    const { status } = p.connection
    requireThat(status === 'declined' || status === 'connected')
    return { kind, nonce, decision: { ...reference(p.connection), status } }
  }
  const ref = connected(p.connection)
  const ask = a ? p.ask : p.request
  requireThat(ask?.offer === ref.offer && ask.expires === ref.expires)
  if (a && kind === 'exchange') {
    const { id, offer, size, district, expires } = ask
    requireThat(id === p.taskId && p.result?.status === 'pending')
    return { kind, nonce, ref, ask: { id, offer, size, district, expires } }
  }
  requireThat(!a && kind === 'result' && ['shared', 'declined'].includes(p.result?.status))
  return { kind, nonce, ref, task: ask.id, result: parseResult(p.result) }
}

export function deferredRoute({ core, identity, local, channel, current, persist, active, pull, rows,
  forget, stop, remoteStop, manager, budget }) {
  // The owner must still be able to withdraw after removing a peer pin.
  const role = local.load().view.role
  const seen = id => local.db.prepare('SELECT 1 FROM resonance_receipt WHERE message=?').get(id)
  const queue = (state, kind) => {
    requireThat(!state.outbox && !channel().pendingOutbound)
    return { ...state, outbox: { kind, sequence: channel().nextOutboundSequence } }
  }

  async function send(body, deadline) {
    active()
    const c = channel()
    const hash = () => statement(core, channel(), role, c.nextOutboundSequence, deadline, body)
    const signed = hash()
    const signature = await identity.sign(signed)
    active()
    requireThat(signed.equals(hash()) && c.nextOutboundSequence === channel().nextOutboundSequence)
    const proof = Buffer.concat([identity.publicKey, signature]).toString('base64')
    await manager.sendApplication(c.channelId, frame(deferredProtocol, { body, proof }), deadline)
  }

  function acknowledge() {
    const state = current()
    const c = channel()
    // The transport can commit just before a process exit. Never allocate
    // another sequence for a disclosure that has already left this slot.
    if (state.outbox && !c.pendingOutbound && c.nextOutboundSequence === state.outbox.sequence + 1) {
      persist({ ...state, outbox: undefined })
    }
  }

  async function flush() {
    const state = current()
    const c = channel()
    if (!state.outbox || budget.ready('write')) return
    const body = projection(local.load().view, state)
    const expires = Math.min(state.expires, body.ref?.expires ?? body.decision?.expires ?? state.expires)
    active(true)
    if (c.pendingOutbound) {
      const op = c.pendingOutbound
      requireThat(op.kind === 'channel-message' && op.sequence === state.outbox.sequence &&
        op.expiresAt === expires && expires > Date.now())
      await manager.syncMailboxes({ publicationIds: [], relationshipIds: [c.localKeys.relationshipId] })
    } else {
      requireThat(c.nextOutboundSequence === state.outbox.sequence)
      await send(body, expires)
    }
    acknowledge()
  }

  async function receive(row, liveKey) {
    const state = current()
    const body = authenticate(core, channel(), identity, row, state.expires)
    const { kind, nonce } = body
    const snapshot = local.load()
    const owner = snapshot.view
    if (state.general) {
      requireThat(!state.outbox)
      let next = state
      if (kind === 'hello') {
        requireThat(!state.nonce && role === 'b')
        next = queue({ ...state, nonce, authenticated: true }, 'offer')
      } else {
        requireThat(state.nonce === nonce && (state.authenticated || kind === 'offer'))
        if (kind === 'offer') next = { ...state, authenticated: true }
      }
      applyMessage(owner.work, role, body, Date.now())
      active()
      requireThat(row.expiresAt === state.expires && Date.now() < row.expiresAt)
      persist(next, snapshot, row.messageId)
      return
    }
    const p = role === 'a' ? openProject(owner.project) : owner
    let next = state
    let reply
    if (role === 'b' && kind === 'hello') {
      exact(body, 'kind,nonce')
      requireThat(!state.nonce && owner.offer && !owner.connection)
      next = queue({ ...state, nonce, authenticated: true }, 'offer')
    } else {
      requireThat(nonce === state.nonce && (state.authenticated || kind === 'offer'))
      if (role === 'a' && kind === 'offer') {
        exact(body, 'kind,nonce,offer')
        exact(body.offer, 'expires,id,summary')
        identifier(body.offer.id)
        requireThat(!state.authenticated && !p.connection && !p.offer)
        p.offer = await collaborationOver(async () => body.offer).discoverCollaborators()
        next = { ...state, authenticated: true }
      } else if (role === 'b' && kind === 'invite') {
        exact(body, 'kind,nonce,ref')
        requireThat(!owner.connection && row.expiresAt <= body.ref.expires)
        const reply = incoming(owner, { operation: 'invite', ref: body.ref }, Date.now())
        requireThat(reply.status === 'pending')
      } else if (role === 'a' && kind === 'decision') {
        exact(body, 'decision,kind,nonce')
        requireThat(p.connection?.status === 'pending' && row.expiresAt <= p.connection.expires)
        const decision = checkedConnection(body.decision, p.connection)
        requireThat(['connected', 'declined'].includes(decision.status))
        p.connection = decision
        if (decision.status === 'declined') p.result = { status: 'declined' }
      } else {
        const ref = connected(p.connection)
        exact(body.ref, 'expires,id,offer')
        requireThat(same(ref, body.ref) && row.expiresAt <= ref.expires)
        if (role === 'b' && kind === 'exchange') {
          exact(body, 'ask,kind,nonce,ref')
          requireThat(!owner.request && !state.outbox)
          incoming(owner, { operation: 'exchange', ref, ask: body.ask }, Date.now())
        } else if (role === 'a' && kind === 'result') {
          exact(body, 'kind,nonce,ref,result,task')
          requireThat(p.taskId === body.task && p.ask?.id === body.task && p.result?.status === 'pending')
          p.result = parseResult(body.result)
          requireThat(['shared', 'declined'].includes(p.result.status))
        } else {
          // A check never releases a finding. Only confirm the digest of
          // an existing, still-authorized finding to a fresh challenge.
          const answering = role === 'b'
          exact(body, answering ? 'key,kind,nonce,ref,task' : 'hash,key,kind,nonce,ref,task')
          identifier(body.key)
          requireThat(kind === (answering ? 'check' : 'reply') && row.expiresAt <= Date.now() + 12_000 &&
            p.result?.status === 'shared' && (answering ? p.request : p.ask)?.id === body.task)
          const hash = digest(JSON.stringify(parseResult(p.result))).toString('hex')
          if (answering) reply = { ...body, kind: 'reply', hash }
          else if (body.key === liveKey && body.hash === hash) reply = p.result
        }
      }
    }
    active()
    requireThat(row.expiresAt > Date.now())
    const check = kind === 'check' || kind === 'reply'
    persist(next, check ? undefined : snapshot, row.messageId)
    if (role === 'a') return reply
    if (reply && !budget.ready('write')) await send(reply, row.expiresAt)
  }

  async function sync(liveKey) {
    // Receive-only first, including on restart. A close in the same mailbox
    // takes priority over all queued or locally staged application rows.
    if (!await pull()) return remoteStop()
    acknowledge()
    const c = channel()
    if (c.pendingOutbound) {
      if (current().outbox) await flush()
      else {
        // Never replay a live check or its answer. Retire only after expiry.
        requireThat(c.pendingOutbound.expiresAt <= Date.now())
        await manager.syncMailboxes({ publicationIds: [], relationshipIds: [c.localKeys.relationshipId] })
      }
      if (channel().status !== 'active') return remoteStop()
      if (channel().pendingOutbound) return
    }
    active()
    let reply
    for (const row of rows()) {
      if (row.expiresAt > Date.now() && !seen(row.messageId)) {
        try {
          const value = await receive(row, liveKey)
          if (value) reply = value
        } catch (error) {
          // A refused application frame cannot gain authority on a later
          // owner decision. Keep uncommitted storage failures recoverable.
          if (error instanceof Blocked || error instanceof TypeError || error instanceof SyntaxError) forget(row)
          throw error
        }
      }
      forget(row)
    }
    if (!liveKey) await flush()
    return reply
  }

  const peer = collaborationOver(async packet => {
    if (packet.operation === 'close') {
      await stop()
      return { ...packet.ref, status: 'withdrawn' }
    }
    // Only the existing live, owner-initiated mail workflow uses this port.
    requireThat(packet.operation === 'receive' && role === 'a')
    active()
    const state = current()
    requireThat(!state.paused && !budget.ready('write') && !budget.ready('read', 3),
      'Resume synchronization and wait for the local relay allowance.')
    if (!await pull()) {
      await remoteStop()
      throw new Blocked('The adviser closed this collaboration.')
    }
    active()
    const p = openProject(local.load().view.project)
    requireThat(state.authenticated && !state.outbox && same(connected(p.connection), packet.ref) &&
      p.ask?.id === packet.id && p.result?.status === 'shared')
    const key = randomUUID()
    const until = Math.min(Date.now() + 12_000, state.expires, packet.ref.expires)
    await send({ kind: 'check', nonce: state.nonce, key, ref: packet.ref, task: packet.id }, until)
    for (let i = 0; i < 5 && Date.now() < until; i++) {
      await wait(1900)
      const reply = await sync(key)
      if (reply && Date.now() < until) return reply
      if (current().stage !== 'active') break
    }
    throw new Blocked('No fresh confirmation. Wait for both agents and the relay allowance, then try again.')
  })

  async function command(cmd, snapshot) {
    const owner = snapshot.view
    const state = current()
    const { action } = cmd
    if (state.general) {
      active()
      liveWork(owner.work, Date.now())
      requireThat(!state.outbox)
      if (action === 'inspectWork') {
        exact(cmd, 'action')
        requireThat(role === 'a' && !state.nonce)
        persist(queue({ ...state, nonce: randomUUID() }, 'hello'), snapshot)
      } else {
        requireThat(state.authenticated)
        const kind = decide(owner.work, role, cmd, Date.now())
        persist(kind ? queue(state, kind) : state, snapshot)
      }
      return true
    }
    if (role === 'a' && ['search', 'verifyChannel', 'connect', 'contact'].includes(action)) {
      active()
      const p = openProject(owner.project)
      if (['search', 'verifyChannel'].includes(action)) {
        requireThat(p.size && p.district && !p.connection)
        if (!state.nonce) persist(queue({ ...state, nonce: randomUUID() }, 'hello'), snapshot)
        return true
      }
      requireThat(state.authenticated && !state.outbox)
      // The workflow checks both local decisions. No transport effect until
      // the owner change and its single outbox slot commit together.
      const intent = collaborationOver(async packet => {
        if (packet.operation === 'invite') return { ...packet.ref, status: 'pending' }
        requireThat(['check', 'exchange'].includes(packet.operation) && same(connected(p.connection), packet.ref))
        return packet.operation === 'check' ? p.connection : { status: 'pending' }
      })
      await organize(owner, cmd, intent)
      persist(queue(state, action === 'connect' ? 'invite' : 'exchange'), snapshot)
      return true
    }
    if (role === 'a' && action === 'refresh' && !owner.project?.sent) return true
    if (role === 'b' && ['acceptConnection', 'declineConnection', 'share', 'decline', 'evaluate', 'learn'].includes(action)) {
      active()
      requireThat(state.authenticated)
      advise(owner, cmd, Date.now())
      const next = ['evaluate', 'learn'].includes(action) ? state :
        queue(state, action.endsWith('Connection') ? 'decision' : 'result')
      persist(next, snapshot)
      return true
    }
    return false
  }
  return { peer, command, sync }
}
