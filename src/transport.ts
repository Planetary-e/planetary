import { postPeer } from './peer-tls.ts'
import type { Identity } from './identity.ts'
import { checkedConnection, exact, expire, handshake, identifier, reference, same, type Operation } from './connection.ts'
import type { Advisor, Ask, Connection, ConnectionRef, Offer, Result } from './contracts.ts'
import { suitableForVisit, venueOffers } from './venue.ts'
import { hour, line, requireThat } from './policy.ts'

// Planetary port. No claim that these methods exist in a Resonance package.
export interface Collaboration {
  discoverCollaborators(): Promise<Offer | undefined>
  connection(operation: Operation, ref: ConnectionRef): Promise<Connection>
  exchangeTask(ref: ConnectionRef, ask: Ask): Promise<Result>
  // Only an empty, still-connected task slot permits retry after a lost ACK.
  receiveResult(ref: ConnectionRef, id: string): Promise<Result | undefined>
}

export type Packet =
  | { operation: 'discover' }
  | { operation: Operation, ref: ConnectionRef }
  | { operation: 'exchange', ref: ConnectionRef, ask: Ask }
  | { operation: 'receive', ref: ConnectionRef, id: string }

export function collaboration(port: number, identity: Identity | undefined): Collaboration {
  const post = (packet: Packet) => postPeer(port, identity, packet,
    packet.operation === 'discover' ? undefined : packet.ref.expires)
  return collaborationOver(post)
}

export function collaborationOver(post: (packet: Packet) => Promise<unknown>): Collaboration {
  return {
    discoverCollaborators: async () => {
      const offer = await post({ operation: 'discover' })
      if (offer === null) return undefined
      requireThat(offer && typeof offer === 'object' && 'id' in offer && 'summary' in offer &&
        'expires' in offer && typeof offer.expires === 'number' && offer.summary === summary && Number.isSafeInteger(offer.expires)
        && offer.expires > Date.now() && offer.expires <= Date.now() + hour)
      return { id: line(offer.id, 36), summary, expires: offer.expires,
        source: 'source' in offer && offer.source === 'resonance-fixture' ? 'resonance-fixture' : undefined }
    },
    connection: async (operation, ref) => checkedConnection(await post({ operation, ref: reference(ref) }), ref),
    exchangeTask: async (ref, ask) => parseResult(await post({ operation: 'exchange', ref: reference(ref), ask })),
    receiveResult: async (ref, id) => {
      const result = await post({ operation: 'receive', ref: reference(ref), id })
      return result === null ? undefined : parseResult(result)
    }
  }
}

const summary = venueOffers.full.summary

export function details(size: number, district: string) {
  requireThat(Number.isInteger(size) && size >= 1 && size <= 100 &&
    ['Riverside', 'Old Town', 'North End'].includes(district),
    'Choose a district and a group of 1 to 100 people.')
}

// Validate membership and both ends of the scope before inspecting task
// content. An invitation, a stale task ID or the transport key alone cannot
// read a result, exchange a request or accept on the owner's behalf.
export function incoming(b: Advisor, packet: Packet, now: number): Offer | Result | Connection | null {
  expire(b, now)
  if (packet.operation === 'discover') {
    exact(packet, 'operation')
    return b.offer && suitableForVisit(b.offer) ? { ...b.offer } : null
  }
  if (packet.operation === 'invite' || packet.operation === 'check' || packet.operation === 'close') {
    exact(packet, 'operation,ref')
    return handshake(b, packet.operation, packet.ref, now)
  }
  requireThat(packet.operation === 'exchange' || packet.operation === 'receive')
  exact(packet, packet.operation === 'exchange' ? 'ask,operation,ref' : 'id,operation,ref')
  exact(packet.ref, 'expires,id,offer')
  const binding = reference(packet.ref)
  if (b.connection?.status !== 'connected' || !same(b.connection, binding)) return { status: 'withdrawn' }
  if (packet.operation === 'receive') {
    identifier(packet.id)
    if (!b.request) return null
    return b.request.id === packet.id ? b.result! : { status: 'withdrawn' }
  }
  exact(packet.ask, 'district,expires,id,offer,size')
  const { id, offer, size, district, expires } = packet.ask
  identifier(id)
  requireThat(id !== binding.id && id !== offer && offer === binding.offer && expires === binding.expires)
  details(size, district)
  const ask = { id, offer, size, district, expires }
  if (b.request) {
    requireThat(JSON.stringify(ask) === JSON.stringify(b.request))
    return b.result!
  }
  b.request = ask
  return b.result = { status: 'pending' }
}

export function parseResult(value: unknown): Result {
  requireThat(value && typeof value === 'object' && 'status' in value)
  const { status } = value
  if (status === 'pending' || status === 'declined' || status === 'withdrawn' || status === 'expired') {
    return { status }
  }
  requireThat(status === 'shared' && 'finding' in value && value.finding && typeof value.finding === 'object')
  const finding = value.finding as Record<string, unknown>
  const { access, recommendation, capacity } = finding
  requireThat(access === 'verified' || access === 'unknown' || access === 'stairs')
  requireThat(recommendation === 'visit' || recommendation === 'check access' || recommendation === 'unsuitable')
  requireThat(typeof capacity === 'number' && Number.isSafeInteger(capacity) && capacity > 0 && capacity <= 100)
  return { status, finding: { venue: line(finding.venue, 80), capacity, access,
    source: line(finding.source, 120), recommendation } }
}
