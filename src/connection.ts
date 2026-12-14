import type { Advisor, Connection, ConnectionRef } from './contracts.ts'
import { hour, requireThat } from './policy.ts'
import { suitableForVisit } from './venue.ts'

export type Operation = 'invite' | 'check' | 'close'

export function exact(value: object, fields: string) {
  requireThat(value && typeof value === 'object' && Object.keys(value).sort().join() === fields)
}

export function identifier(id: string) {
  requireThat(typeof id === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))
}

// Always project a fresh reference, even if the caller passes a larger object.
export function reference({ id, offer, expires }: ConnectionRef): ConnectionRef {
  identifier(id)
  identifier(offer)
  requireThat(id !== offer && Number.isSafeInteger(expires))
  return { id, offer, expires }
}

export function same(a: ConnectionRef | undefined, b: ConnectionRef) {
  return a?.id === b.id && a.offer === b.offer && a.expires === b.expires
}

export function checkedConnection(value: unknown, ref: ConnectionRef): Connection {
  requireThat(value && typeof value === 'object')
  const reply = value as Connection
  exact(reply, 'expires,id,offer,status')
  requireThat(same(reply, ref) && ['pending', 'connected', 'declined', 'withdrawn', 'expired'].includes(reply.status))
  return { ...reference(ref), status: reply.status }
}

export function disconnect(b: Advisor, status: 'expired' | 'withdrawn' | 'declined') {
  if (b.connection) b.connection.status = status
  if (b.request) b.result = { status }
  delete b.request
  delete b.draft
}

export function expire(b: Advisor, now: number) {
  if (b.offer && b.offer.expires <= now) {
    delete b.offer
    delete b.canceledInvites
  }
  if (b.connection && b.connection.expires <= now) {
    disconnect(b, 'expired')
    delete b.connection
  }
  // Old snapshots predate connection consent. Never grandfather a task.
  if (b.request && (b.connection?.status !== 'connected' ||
    b.request.offer !== b.connection.offer || b.request.expires !== b.connection.expires)) {
    disconnect(b, 'withdrawn')
  }
}

// The authenticated peer can request, inspect or close. Only the local
// owner's command can grant a connection. A single-use offer is reserved on
// receipt and cannot be replayed after decline, closure or replacement.
export function handshake(b: Advisor, operation: Operation, ref: ConnectionRef, now: number): Connection {
  exact(ref, 'expires,id,offer')
  const binding = reference(ref)
  requireThat(binding.expires <= now + hour)
  if (binding.expires <= now) return { ...binding, status: 'expired' }
  if (b.connection && same(b.connection, binding)) {
    if (operation === 'close') disconnect(b, 'withdrawn')
    return { ...b.connection }
  }
  const unavailable: Connection = { ...binding, status: 'withdrawn' }
  if (!b.offer || b.offer.id !== ref.offer || b.offer.expires !== ref.expires ||
      !suitableForVisit(b.offer) || b.canceledInvites?.includes(ref.id)) return unavailable
  if (operation === 'close') {
    // A close can overtake a delayed invitation. Fence that invitation only.
    const canceled = b.canceledInvites ??= []
    requireThat(canceled.length < 64)
    canceled.push(ref.id)
  }
  if (operation !== 'invite') return unavailable
  delete b.offer
  delete b.canceledInvites
  b.connection = { ...binding, status: 'pending' }
  return { ...b.connection }
}
