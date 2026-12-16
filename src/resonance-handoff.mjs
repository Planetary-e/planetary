// Experimental application boundary. Never derive a peer pin from a match,
// challenge, proof, relay, or the channel whose owner we are checking.
import { createHash, randomBytes } from 'node:crypto'
import { commitment, publicSize, signatureSize, verifyProof } from './signer.ts'
import { exact, same } from './connection.ts'
import { incoming, parseResult } from './transport.ts'
import { requireThat } from './policy.ts'

export const control = 'planetary.contact'
export const visit = 'planetary.visit'
export const policy = protocol => ({ protocol, version: 1, retention: 'handoff' })

export function frame(protocol, value) {
  const bytes = Buffer.from(JSON.stringify(value))
  requireThat(bytes.length > 0 && bytes.length <= 8192)
  return { kind: 'application', protocol, version: 1, payload: bytes.toString('base64') }
}

export function readFrame(row, channelId, protocol, deadline) {
  requireThat(row.channelId === channelId && row.protocol === protocol && row.kind === 'application' &&
    row.version === 1 && row.retention === 'handoff' && row.direction === 'received' &&
    Number.isSafeInteger(row.expiresAt) && row.expiresAt <= deadline && Date.now() < row.expiresAt)
  const bytes = Buffer.from(row.payload, 'base64')
  requireThat(bytes.length <= 8192 && bytes.toString('base64') === row.payload)
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
}

export function stopChannel(manager, id) {
  // Normal close can flush live data. Replace a pending message with a
  // durable close before letting the client reconnect or sync.
  const current = manager.getByChannelId(id)
  if (current?.pendingOutbound?.kind === 'channel-message' || current?.cancelledDisclosure) {
    return manager.cancelAndClose(id)
  }
  return manager.close(id)
}

export function contact(core, manager, id, identity, deadline, application = visit) {
  requireThat(Number.isSafeInteger(deadline) && deadline > Date.now() && identity.allowed && identity.active())
  const until = Math.min(Date.now() + 60000, deadline)
  const role = identity.role === 'a' ? 'initiator' : 'responder'
  const other = identity.role === 'a' ? 'responder' : 'initiator'
  function view() {
    const channel = manager().getByChannelId(id)
    requireThat(identity.allowed && identity.active() && Date.now() < until && channel?.status === 'active' &&
      channel.role === role && channel.offer.hybrid && channel.accept?.hybrid && !channel.pendingOutbound)
    const digest = createHash('sha256').update(core.hybridConsentTranscriptV1(channel.offer, channel.accept)).digest('hex')
    return [digest, channel.accept.messageId, identity.binding, identity.generation].join('/')
  }
  const initial = view()
  const check = () => requireThat(view() === initial)
  function statement(signer, nonce) {
    check()
    requireThat(typeof nonce === 'string' && /^[a-f0-9]{64}$/.test(nonce))
    const [digest, accept] = initial.split('/')
    return createHash('sha256').update(JSON.stringify(['Planetary/contact/v1', signer, digest, accept, nonce])).digest()
  }
  let nonce = randomBytes(32).toString('hex')
  let verified = false
  return Object.freeze({
    challenge: nonce, until, channelId: id, side: identity.role, enrollment: identity.binding,
    async answer(challenge) {
      const signature = await identity.sign(statement(role, challenge))
      check()
      return Buffer.concat([identity.publicKey, signature]).toString('base64')
    },
    verify(proof) {
      requireThat(nonce && typeof proof === 'string')
      const expected = statement(other, nonce)
      nonce = undefined
      const bytes = Buffer.from(proof, 'base64')
      const key = bytes.subarray(0, publicSize)
      requireThat(bytes.length === publicSize + signatureSize && bytes.toString('base64') === proof &&
        commitment(key) === identity.peerHash)
      verifyProof(key, expected, bytes.subarray(publicSize))
      verified = true
    },
    // The short-lived binding is for this exchange only. The caller must
    // also check the owner's task, peer and current authorization on each use.
    check() {
      requireThat(verified)
      check()
      const current = manager().getByChannelId(id).application
      requireThat(current?.protocol === application && current.version === 1 && current.retention === 'handoff')
    },
    handoff(messageId) {
      this.check()
      const row = manager().listApplicationMessages(id).find(row => row.messageId === messageId)
      requireThat(row)
      return row
    }
  })
}

// A narrow receiver for the experimental, single-task application protocol.
// The store belongs to this owner and peer. Persist the verified transition
// before releasing the transport copy. Reopening between those writes must
// be harmless. No task evaluation, sharing or external effect occurs here.
export function acceptVisit(local, binding, messageId) {
  const { db } = local
  // Only process a handoff actually committed by this verified manager.
  const row = binding.handoff(messageId)
  const current = local.load()
  const { view } = current
  const side = binding.side
  const id = binding.channelId
  requireThat(view.role === side && ['a', 'b'].includes(side))
  const link = side === 'b' ? view.connection : view.project?.connection
  requireThat(link?.status === 'connected' && link.expires > Date.now())
  const data = readFrame(row, id, visit, Math.min(link.expires, binding.until))
  requireThat(same(link, data.ref))
  const enrolled = db.prepare('SELECT binding FROM pairing WHERE role=?').get(side)
  requireThat(enrolled?.binding === binding.enrollment)
  let changed
  if (side === 'b') {
    requireThat(data.operation === 'exchange')
    changed = !view.request
    incoming(view, data, Date.now())
    requireThat(view.request?.id === data.ask.id)
  } else {
    const p = view.project
    exact(data, 'ref,result,task')
    exact(data.ref, 'expires,id,offer')
    requireThat(!p.canceled && !p.ended && !p.confirmed && !p.trustLost && !p.closePending &&
      p.ask && p.taskId === data.task && p.ask.id === data.task && p.ask.offer === link.offer &&
      p.ask.expires === link.expires)
    const result = parseResult(data.result)
    requireThat(result.status === 'shared' && (p.result?.status === 'pending' ||
      JSON.stringify(p.result) === JSON.stringify(result)))
    changed = p.result.status === 'pending'
    p.result = result
  }
  binding.check()
  requireThat(Date.now() < row.expiresAt)
  if (changed) local.save(current)
  return changed
}
