import type { Offer } from './contracts.ts'

export function resonanceDiscovery(checkout: string, dependencies?: string): Promise<{
  publishCapability(offer: Offer | undefined, now: number): void
  withdrawCapability(now: number): void
  discoverCollaborators(now: number): Offer | null
}>

// An opaque desktop match cannot satisfy the demo's already disclosed Offer contract.
export { desktopPair, textDesktopPair } from './desktop-discovery.ts'
