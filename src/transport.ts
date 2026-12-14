import type { Advisor, Ask, Offer, Result } from './contracts.ts'
import { suitableForVisit, venueOffers } from './venue.ts'
import { hour, line, requireThat } from './policy.ts'

// Planetary port. No claim that these methods exist in a Resonance package.
export interface Collaboration {
  discoverCollaborators(): Promise<Offer | undefined>
  exchangeTask(ask: Ask): Promise<Result>
  receiveResult(id: string): Promise<Result>
  closeRelation(id: string): Promise<void>
}

export type Packet =
  | { operation: 'discover' }
  | { operation: 'exchange', ask: Ask }
  | { operation: 'receive' | 'close', id: string }

export function simulation(port: number, secret: string): Collaboration {
  async function post(packet: Packet) {
    const response = await fetch(`http://127.0.0.1:${port}/peer`, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(3000),
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + secret },
      body: JSON.stringify(packet)
    })
    requireThat(response.ok, 'The offer is unavailable. Check the other participant’s offer and try again.')
    return response.json()
  }
  return {
    discoverCollaborators: async () => {
      const offer = await post({ operation: 'discover' })
      if (offer === null) return undefined
      requireThat(offer?.summary === summary && Number.isSafeInteger(offer.expires)
        && offer.expires > Date.now() && offer.expires <= Date.now() + hour)
      return { id: line(offer.id, 36), summary, expires: offer.expires,
        source: offer.source === 'resonance-fixture' ? 'resonance-fixture' : undefined }
    },
    exchangeTask: async ask => parseResult(await post({ operation: 'exchange', ask })),
    receiveResult: async id => parseResult(await post({ operation: 'receive', id })),
    closeRelation: async id => {
      requireThat(parseResult(await post({ operation: 'close', id })).status === 'withdrawn')
    }
  }
}

const summary = venueOffers.full.summary

export function details(size: number, district: string) {
  requireThat(Number.isInteger(size) && size >= 1 && size <= 100 &&
    ['Riverside', 'Old Town', 'North End'].includes(district),
    'Choose a district and a group of 1 to 100 people.')
}

export function expire(b: Advisor, now: number) {
  if (b.offer && b.offer.expires <= now) delete b.offer
  if (b.request && b.request.expires <= now) {
    b.result = { status: 'expired' }
    delete b.draft
    delete b.request
  }
}

// One outstanding exchange per offer. Consume each offer once. Repeating the
// identical task returns its current decision, never a new execution.
export function incoming(b: Advisor, packet: Packet, now: number): Offer | Result | null {
  expire(b, now)
  if (packet.operation === 'discover') return b.offer && suitableForVisit(b.offer) ? b.offer : null
  if (packet.operation === 'exchange') {
    const { id, offer, size, district, expires } = packet.ask
    details(size, district)
    requireThat(typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id) &&
      Number.isSafeInteger(expires) && expires > now && expires <= now + hour)
    const ask = { id, offer, size, district, expires }
    if (b.request?.id === id) {
      requireThat(JSON.stringify(ask) === JSON.stringify(b.request))
      return b.result!
    }
    if (!b.offer || b.offer.id !== offer || !suitableForVisit(b.offer)) return { status: 'withdrawn' }
    requireThat(expires <= b.offer.expires)
    b.request = ask
    delete b.offer
    delete b.draft
    return b.result = { status: 'pending' }
  }
  requireThat(packet.operation === 'receive' || packet.operation === 'close')
  if (!b.request || b.request.id !== packet.id) return { status: 'withdrawn' }
  if (packet.operation === 'close') {
    delete b.request
    delete b.draft
    return b.result = { status: 'withdrawn' }
  }
  return b.result!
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
