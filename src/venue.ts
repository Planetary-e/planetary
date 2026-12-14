import { compatible, type Capability } from './relevance.ts'
import type { Offer } from './contracts.ts'

// The two reviewed templates are the only declarations supported by the
// rehearsal. Never infer consent from words in an arbitrary description.
export const venueOffers = {
  full: {
    summary: 'Lee · Community venue advice from a local organizer. I can check capacity and access. I cannot host.',
    capability: {
      skills: ['capacity', 'access'], excludes: ['hosting'], modes: ['remote'], available: true
    }
  },
  capacity: {
    summary: 'Lee · I can check venue capacity only. I cannot advise on access or host.',
    capability: {
      skills: ['capacity'], excludes: ['access', 'hosting'], modes: ['remote'], available: true
    }
  }
} satisfies Record<string, { summary: string, capability: Capability }>

export function suitableForVisit(offer: Offer) {
  const declaration = Object.values(venueOffers).find(item => item.summary === offer.summary)
  return !!declaration && compatible(declaration.capability, { requires: ['capacity', 'access'], mode: 'remote' })
}
