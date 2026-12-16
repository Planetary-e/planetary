// One isolated owner workspace, one reviewed hybrid relationship and one
// visit. Serialize owner actions. Never run this alongside the native server.
import { checkedConnection, disconnect, exact, identifier, reference, same } from './connection.ts'
import { hour, requireThat } from './policy.ts'
import { acceptVisit, contact, control, frame, policy, readFrame, stopChannel, visit } from './resonance-handoff.mjs'
import { incoming } from './transport.ts'
import { suitableForVisit } from './venue.ts'
import { advise, organize } from './workflow.ts'

export function transaction(db, change) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = change()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

// End the public listing independently of any private task consent.
// Persist the signed withdrawal before dispatch so retries use the same record.
export async function withdrawListing(core, store, client, item) {
  const prior = store.getPublicationForItem(item)
  requireThat(prior)
  const tombstone = prior.tombstone ?? core.createPublicationTombstone(prior.record, 'withdrawn',
    prior.keys.signingKeyPair, Date.now())
  if (!prior.tombstone) store.setPublicationTombstone(item, tombstone)
  store.updateItemStatus(item, 'withdrawn')
  const ack = await client.submitPublicationOperation(tombstone)
  requireThat(ack.status === 'ok')
}

// Bind once, at explicit channel selection. A restored transport must never
// adopt a different enrollment, a different visit or an existing native grant.
export function selectRelationship(local, identity, manager, id) {
  const { db } = local
  const channel = manager.getByChannelId(id)
  const { view } = local.load()
  requireThat(identity.allowed && identity.active() && view.role === identity.role &&
    !view.connection && !view.request && !view.project?.connection && !view.project?.ask &&
    channel?.status === 'active' && !channel.pendingOutbound && channel.offer.hybrid && channel.accept?.hybrid &&
    channel.role === (identity.role === 'a' ? 'initiator' : 'responder'))
  requireThat(db.prepare('SELECT binding FROM pairing WHERE role=?').get(view.role)?.binding === identity.binding)
  db.exec(`CREATE TABLE IF NOT EXISTS resonance_session (
    slot INTEGER PRIMARY KEY CHECK(slot=1), channel TEXT NOT NULL, enrollment TEXT NOT NULL,
    stopped INTEGER NOT NULL DEFAULT 0) STRICT;
    CREATE TABLE IF NOT EXISTS resonance_receipt (message TEXT PRIMARY KEY) STRICT`)
  db.prepare('INSERT INTO resonance_session(slot,channel,enrollment) VALUES (1,?,?)').run(id, identity.binding)
}

export function session(core, local, identity, manager) {
  const { db } = local
  const role = identity.role
  const paired = db.prepare('SELECT binding FROM pairing WHERE role=?')
  const read = db.prepare('SELECT channel,enrollment,stopped FROM resonance_session WHERE slot=1')
  const id = read.get()?.channel
  const channel = () => manager.getByChannelId(id)
  const inbox = () => manager.listApplicationMessages(id)
  const committed = db.prepare('SELECT 1 FROM resonance_receipt WHERE message=?')
  const forget = row => requireThat(manager.removeApplicationMessage(id, row.messageId))
  let binding, until, busy = false, challenged = false
  function enrolled() {
    const record = read.get()
    requireThat(id && record.channel === id && record.enrollment === identity.binding &&
      identity.allowed && identity.active() && channel() &&
      paired.get(role)?.binding === identity.binding)
    return record
  }
  function live() {
    requireThat(!enrolled().stopped && channel().status === 'active' && !channel().pendingOutbound)
    requireThat(deadline() > Date.now())
  }
  function verified() {
    live()
    requireThat(binding && Date.now() < until)
    binding.check()
  }
  function save(current) {
    local.save(current)
    current.revision++
  }
  function markStopped(status = 'withdrawn') {
    transaction(db, () => {
      db.exec('UPDATE resonance_session SET stopped=1')
      const current = local.load()
      const v = current.view
      if (role === 'b') {
        disconnect(v, status)
        delete v.offer
      } else if (v.project) {
        const p = v.project
        p.canceled = true
        delete p.contacting
        if (p.connection) p.connection.status = status
        if (p.result) p.result = { status }
      }
      save(current)
    })
    binding = undefined
  }
  // Never perform an unrestricted startup sync. Only a durable close can
  // be flushed after cancellation, including after a crash between stores.
  async function stop() {
    if (!enrolled().stopped) markStopped()
    const outcome = await stopChannel(manager, id)
    if (channel().pendingOutbound) {
      requireThat(channel().pendingOutbound.kind === 'channel-close')
      await manager.close(id)
    }
    requireThat(channel().status === 'closed' && !channel().pendingOutbound)
    return typeof outcome === 'string' ? outcome : 'closed'
  }
  async function pull() {
    live()
    await manager.syncMailboxes({ publicationIds: [], relationshipIds: [channel().localKeys.relationshipId], receiveOnly: true })
    enrolled()
    if (channel().status === 'closed') {
      markStopped()
      return false
    }
    live()
    return true
  }
  function next(protocol) {
    const rows = inbox().filter(row => row.protocol === protocol)
    requireThat(rows.length === 1)
    return rows[0]
  }
  async function send(protocol, data, expires = until) {
    live()
    requireThat(Date.now() < expires && expires <= until)
    await manager.sendApplication(id, frame(protocol, data), expires)
    live()
  }
  function deadline() {
    const { view } = local.load()
    return (view.connection ?? view.offer ?? view.project?.connection ?? view.project?.offer)?.expires ?? Date.now() + 60000
  }
  async function begin() {
    binding = undefined
    challenged = false
    requireThat(await pull())
    // Release only previously committed rows, even if the process died
    // before acknowledgement. Never recover a challenge from disk.
    for (const row of inbox()) {
      if (committed.get(row.messageId) || row.protocol === control) forget(row)
    }
    manager.setApplicationPolicy(id, policy(control))
    binding = contact(core, () => manager, id, identity, deadline())
    until = binding.until
  }
  async function prove() {
    requireThat(binding && await pull())
    const row = next(control)
    const data = readFrame(row, id, control, Number.MAX_SAFE_INTEGER)
    until = Math.min(row.expiresAt, until)
    if (role === 'b' && typeof data === 'string' && /^[a-f0-9]{64}$/.test(data)) {
      const proof = await binding.answer(data)
      forget(row)
      return send(control, { challenge: binding.challenge, proof })
    }
    if (role === 'a') {
      requireThat(challenged)
      exact(data, 'challenge,proof')
      binding.verify(data.proof)
      const proof = await binding.answer(data.challenge)
      forget(row)
      await send(control, proof)
    } else {
      binding.verify(data)
      forget(row)
    }
    manager.setApplicationPolicy(id, policy(visit))
    verified()
  }
  // An inbound handoff and its opaque receipt commit in the same SQLite
  // transaction. The encrypted transport copy can be dropped afterwards.
  function apply(row, change) {
    verified()
    requireThat(row.expiresAt <= until && !committed.get(row.messageId))
    transaction(db, () => {
      change()
      verified()
      requireThat(Date.now() < row.expiresAt)
      db.prepare('INSERT INTO resonance_receipt VALUES (?)').run(row.messageId)
    })
    forget(row)
  }
  async function receive() {
    verified()
    requireThat(await pull())
    const row = next(visit)
    apply(row, () => acceptVisit(local, binding, row.messageId))
  }
  async function adviser(command) {
    requireThat(role === 'b')
    verified()
    requireThat(await pull())
    verified()
    const current = local.load()
    const b = current.view
    if (command.action === 'announce') {
      const offer = incoming(b, { operation: 'discover' }, Date.now())
      requireThat(offer)
      return send(visit, offer, Math.min(until, offer.expires))
    }
    if (command.action === 'invitation') {
      const row = next(visit)
      return apply(row, () => {
        const data = readFrame(row, id, visit, Math.min(until, b.offer.expires))
        requireThat(data.operation === 'invite' && incoming(b, data, Date.now()).status === 'pending')
        save(current)
      })
    }
    requireThat(['acceptConnection', 'declineConnection', 'evaluate', 'share'].includes(command.action))
    advise(b, command, Date.now())
    save(current)
    if (command.action === 'evaluate') return
    const ref = reference(b.connection)
    const body = command.action === 'share' ? { ref, task: b.request.id, result: b.result } : b.connection
    return send(visit, body, Math.min(until, ref.expires))
  }
  async function organizer(command) {
    requireThat(role === 'a' && ['search', 'connect', 'refresh', 'contact'].includes(command.action))
    verified()
    requireThat(await pull())
    verified()
    const current = local.load()
    const p = current.view.project
    requireThat(p && !p.contacting && !p.ask && !p.closePending && !p.trustLost)
    let row
    const peer = {
      async discoverCollaborators() {
        row = next(visit)
        const offer = readFrame(row, id, visit, until)
        exact(offer, 'expires,id,summary')
        identifier(offer.id)
        requireThat(suitableForVisit(offer) && Number.isSafeInteger(offer.expires) &&
          offer.expires >= row.expiresAt && offer.expires <= Date.now() + hour)
        return offer
      },
      async connection(operation, ref) {
        if (operation === 'invite') {
          await send(visit, { operation, ref }, Math.min(until, ref.expires))
          return { ...ref, status: 'pending' }
        }
        requireThat(operation === 'check' && same(p.connection, ref))
        if (p.connection.status === 'connected') return p.connection
        row = next(visit)
        return checkedConnection(readFrame(row, id, visit, Math.min(until, ref.expires)), ref)
      },
      async exchangeTask(ref, ask) {
        verified()
        requireThat(p.connection.status === 'connected' && same(p.connection, ref) && p.contacting &&
          p.taskId === ask.id && !p.canceled && !p.ended)
        await send(visit, { operation: 'exchange', ref, ask }, Math.min(until, ref.expires))
        return { status: 'pending' }
      }
    }
    await organize(current.view, command, peer, undefined, Date.now, () => save(current))
    verified()
    if (row) apply(row, () => save(current))
    else save(current)
  }
  return async function act(command) {
    if (busy && command.action === 'stop') {
      // A stalled network call cannot veto local revocation. Never start a
      // second manager operation while the first outcome is still unknown.
      if (!enrolled().stopped) markStopped()
      return 'close-pending'
    }
    requireThat(!busy)
    busy = true
    try {
      enrolled()
      switch (command.action) {
        case 'stop': return await stop()
        case 'poll': return await pull()
        case 'begin': return await begin()
        case 'challenge':
          requireThat(role === 'a' && binding && !challenged)
          challenged = true
          return await send(control, binding.challenge)
        case 'prove': return await prove()
        case 'receive': return await receive()
        default: return await (role === 'a' ? organizer(command) : adviser(command))
      }
    } finally {
      // Persist an observed expiry even if an asynchronous operation failed.
      // Rolling back the clock or restarting cannot revive the grant.
      try {
        const active = read.get()
        if (command.action !== 'stop' && active && !active.stopped && active.enrollment === identity.binding &&
          paired.get(role)?.binding === identity.binding && deadline() <= Date.now()) {
          markStopped('expired')
        }
      } finally { busy = false }
    }
  }
}
