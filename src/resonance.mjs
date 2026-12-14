import { realpathSync } from 'node:fs'
import { packages, desktopRevision } from './resonance-loader.mjs'

// Optional, checkout-pinned adapter. The local index is volatile and serves a
// single synthetic capability. Only Planetary's approved fields leave this node.
export async function resonanceDiscovery(checkout, dependencies = checkout) {
  const { core, relay } = await packages(realpathSync(checkout), realpathSync(dependencies),
    desktopRevision)
  const fingerprint = new Uint8Array(64).fill(0x54)
  const epoch = 'venue-fixture'
  let active
  function withdrawCapability(now) {
    if (active && now < active.offer.expires) {
      const op = core.createLeasedIndexWithdrawalV1(active.record, active.keys, now)
      const result = active.index.apply(core.serializeLeasedIndexOperationV1(op), now)
      if (result.status !== 'accepted') throw Error('Withdrawal failed')
    }
    active = undefined
  }
  function publishCapability(offer, now) {
    if (offer?.id === active?.offer.id) return
    withdrawCapability(now)
    if (!offer || offer.expires <= now) return
    const keys = core.generateLeasedIndexKeyMaterialV1()
    const originalCommitment = core.createOriginalCommitmentV1(
      Buffer.from(offer.summary), core.generateOriginalCommitmentKeyV1())
    const record = core.createLeasedIndexV1({
      groupId: 'public', itemType: 'offer', fingerprintEpoch: epoch, derivationId: 'fixed-fixture',
      fingerprint, originalCommitment, createdAt: now, expiresAt: offer.expires
    }, keys)
    const index = new relay.LeasedIndexStore()
    const applied = index.apply(core.serializeLeasedIndexOperationV1(record), now)
    if (applied.status !== 'accepted') throw Error('Signed venue publication failed')
    active = { offer, index, record, keys }
  }
  function discoverCollaborators(now) {
    if (!active || active.offer.expires <= now) return null
    const { offer, index, record } = active
    const matches = index.matching.search(fingerprint, 'need', 5, 0.8, 'public\n' + epoch)
    const hit = matches.find(m => m.publicationId === record.publicationId)
    if (!hit || !index.getActiveExactBytes(hit.publicationId, hit.generationId, now)) return null
    return { ...offer, source: 'resonance-fixture' }
  }
  return { publishCapability, withdrawCapability, discoverCollaborators }
}

// An opaque desktop match cannot satisfy the demo's already disclosed Offer contract.
export { desktopPair, textDesktopPair } from './desktop-discovery.ts'
