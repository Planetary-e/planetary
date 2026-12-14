import type { Advisor, Ask, Offer, Result } from './contracts.ts'
import { hour, requireThat } from './policy.ts'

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
    discoverCollaborators: async () => (await post({ operation: 'discover' })) ?? undefined,
    exchangeTask: ask => post({ operation: 'exchange', ask }),
    receiveResult: id => post({ operation: 'receive', id }),
    closeRelation: id => post({ operation: 'close', id })
  }
}

export const summary = 'Lee · Community venue advice from a local organizer. I can check capacity and access. I cannot host.'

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
  if (packet.operation === 'discover') return b.offer ?? null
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
    requireThat(b.offer && b.offer.id === offer && expires <= b.offer.expires)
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
