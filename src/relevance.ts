import { hour, requireThat } from './policy.ts'

type Mode = 'remote' | 'in-person'
export type Capability = {
  skills: string[]
  excludes: string[]
  modes: Mode[]
  available: boolean
}
export type Requirements = { requires: string[], mode: Mode | 'either' }
export type MatchApproval = { approved: true, expires: number, capability: Capability }
type Hit = { publicationId: string, similarity: number }

function fields(value: unknown, keys: string): boolean {
  return !!value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).sort().join() === keys
}

function codes(list: string[], minimum = 1) {
  return Array.isArray(list) && list.length >= minimum && list.length <= 32 &&
    new Set(list).size === list.length &&
    Array.from(list).every(code => typeof code === 'string' && /^[a-z][a-z0-9-]{0,39}$/.test(code))
}

const mode = (value: string) => value === 'remote' || value === 'in-person'

function validNeed(need: Requirements) {
  return fields(need, 'mode,requires') && codes(need.requires) && (mode(need.mode) || need.mode === 'either')
}

function validCapability(offer: Capability) {
  return fields(offer, 'available,excludes,modes,skills') && codes(offer.skills) &&
    codes(offer.excludes, 0) && codes(offer.modes) && offer.modes.every(mode) &&
    typeof offer.available === 'boolean'
}

// Scores cannot override a participant's explicit constraints. Codes come
// from reviewed choices, never from a model's guesses about a participant.
export function compatible(offer: Capability, need: Requirements) {
  return validNeed(need) && validCapability(offer) && offer.available &&
    (need.mode === 'either' || offer.modes.includes(need.mode)) &&
    need.requires.every(code => offer.skills.includes(code) && !offer.excludes.includes(code))
}

type Publisher = {
  publishCapability(text: string, type: 'need' | 'offer'): Promise<string>
  withdrawCapability(id: string): Promise<void>
}

// One trusted, disposable Planetary pair. Only an owner publication receipt
// binds a grant. No requester can supply a grant or choose the audience.
// The optional observation hook belongs to the synthetic evaluation driver.
export function pairedDiscovery(publisher: Publisher, retrieve: (text: string) => Promise<Hit[]>,
  observe?: (hits: Hit[]) => void, clock = Date.now) {
  const approvals = new Map<string, MatchApproval>()
  const receipts = new Set<string>()
  function revokeMatching(id: string) {
    approvals.delete(id)
    receipts.add(id) // A delayed or reused receipt cannot reinstate permission.
  }
  const owner = {
    async publishCapability(text: string, type: 'offer' | 'need' = 'offer', approval?: MatchApproval) {
      const grant = structuredClone(approval)
      const now = clock()
      if (grant !== undefined) {
        requireThat(type === 'offer' && fields(grant, 'approved,capability,expires') &&
          grant.approved === true && validCapability(grant.capability) &&
          Number.isSafeInteger(grant.expires) && grant.expires > now && grant.expires <= now + hour,
        'Review the matching scope and limit approval to one hour.')
      }
      const id = await publisher.publishCapability(text, type)
      if (receipts.has(id)) {
        revokeMatching(id)
        throw Error('A fresh publication is required.')
      }
      receipts.add(id)
      if (grant && grant.expires > clock()) approvals.set(id, grant)
      return id
    },
    revokeMatching,
    async withdrawCapability(id: string) {
      revokeMatching(id) // Fail closed even if relay propagation fails.
      await publisher.withdrawCapability(id)
    }
  }
  async function discoverCollaborators(text: string, requirements: Requirements) {
    const need = structuredClone(requirements)
    if (!validNeed(need)) return []
    const hits = await retrieve(text)
    observe?.(structuredClone(hits))
    const now = clock()
    for (const [id, grant] of approvals) if (grant.expires <= now) approvals.delete(id)
    return hits.filter(hit => {
      const grant = approvals.get(hit.publicationId)
      return grant && compatible(grant.capability, need)
    }).map(({ publicationId, similarity }) => ({ publicationId, similarity }))
  }
  return { owner, discoverCollaborators }
}
