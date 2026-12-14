import type { Ask, District, Finding, Revision } from './contracts.ts'
import { requireThat } from './policy.ts'

export interface Planner {
  readonly version: string
  clarify(goal: string): string
}

export const localPlanner: Planner = {
  version: 'venue-rules/1',
  clarify(goal) {
    const event = /repair|fix/i.test(goal) ? 'repair session'
      : /garden|grow/i.test(goal) ? 'garden project'
      : /workshop|class/i.test(goal) ? 'workshop' : 'community gathering'
    return `I can plan a site visit for your ${event}. How many people need space, and in which district? I can check your requirements here. A local organizer can advise on venues and a caretaker can confirm a visit.`
  }
}

export const baseline: Revision = {
  version: 1, source: 'Original capacity checklist', at: 0, checkAccess: false
}

export function correction(previous: Revision, now: number): Revision {
  requireThat(!previous.checkAccess)
  return { version: previous.version + 1, checkAccess: true, at: now,
    source: 'Lee corrected the venue checklist during a review. Verify step-free access before recommending a visit.' }
}

type Evidence = Omit<Finding, 'recommendation'>
const venues: Record<District, Evidence> = {
  Riverside: { venue: 'Willow Hall', capacity: 40, access: 'verified', source: 'Site walk and room capacity notice' },
  'Old Town': { venue: 'Market Studio', capacity: 35, access: 'unknown', source: 'Room capacity notice only' },
  'North End': { venue: 'The Loft', capacity: 20, access: 'stairs', source: 'Site walk and room capacity notice' }
}

export function screen(size: number, facts: Evidence, method: Revision): Finding {
  const recommendation = facts.capacity < size || facts.access === 'stairs' ? 'unsuitable'
    : method.checkAccess && facts.access === 'unknown' ? 'check access' : 'visit'
  return { ...facts, recommendation }
}

export function evaluate(request: Ask, method: Revision): Finding {
  return screen(request.size, venues[request.district], method)
}
