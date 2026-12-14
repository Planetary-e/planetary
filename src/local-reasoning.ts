import { hour, line, requireThat } from './policy.ts'

type Grant = {
  approved: true, purpose: 'compare-on-device', text: string, expires: number,
  signal: AbortSignal, scope: string
}
type Candidate = { publicationId: string, grant: Grant }
type Prompt = { request: string, clarification?: string, offers: Record<string, string> }
type Model = { choose(input: Prompt, signal: AbortSignal): Promise<unknown> }
type Decision = { status: 'unverified', publicationId: string } |
  { status: 'abstained', reason: 'none' | 'invalid' | 'unavailable' | 'expired' }

// Shadow evaluator for an explicitly authorized local comparison. Callers
// supply the already screened shortlist and separate, revocable text grants.
// Only the choice of a position crosses back from the model.
export function localReasoning(model: Model, clock = Date.now) {
  const submitted = new WeakSet<Grant>()
  return async function compare(request: Grant, clarification: Grant | undefined,
    shortlist: Candidate[]): Promise<Decision> {
    requireThat(shortlist.length > 0 && shortlist.length <= 5)
    const ids = shortlist.map(item => item.publicationId)
    requireThat(new Set(ids).size === ids.length && ids.every(id => typeof id === 'string' && id))
    requireThat(request?.scope === 'request' && (clarification === undefined || clarification?.scope === 'clarification'))
    requireThat(shortlist.every(c => c.grant?.scope === 'offer:' + c.publicationId))
    const grants = [request, ...(clarification ? [clarification] : []), ...shortlist.map(c => c.grant)]
    const now = clock()
    for (const grant of grants) {
      requireThat(grant && Object.keys(grant).sort().join() === 'approved,expires,purpose,scope,signal,text' &&
        grant.approved === true && grant.purpose === 'compare-on-device' &&
        Number.isSafeInteger(grant.expires) && grant.expires > now && grant.expires <= now + hour &&
        grant.signal instanceof AbortSignal && !grant.signal.aborted)
      line(grant.text, 500)
    }
    requireThat(!submitted.has(request) && (!clarification || !submitted.has(clarification)))
    submitted.add(request)
    if (clarification) submitted.add(clarification)
    const expires = Math.min(...grants.map(g => g.expires))
    const signal = AbortSignal.any([...grants.map(g => g.signal), AbortSignal.timeout(expires - now)])
    const offers = Object.fromEntries(shortlist.map((c, i) => ['ABCDE'[i], c.grant.text]))
    const input: Prompt = { offers: { X: 'None of these offers fully meets the request', ...offers },
      request: request.text }
    if (clarification) input.clarification = clarification.text
    const expired = () => signal.aborted || clock() >= expires
    if (expired()) return { status: 'abstained', reason: 'expired' }
    let choice
    try { choice = await model.choose(input, signal) }
    catch { return { status: 'abstained', reason: expired() ? 'expired' : 'unavailable' } }
    if (expired()) return { status: 'abstained', reason: 'expired' }
    if (choice === 'X') return { status: 'abstained', reason: 'none' }
    if (choice === 'ERROR') return { status: 'abstained', reason: 'unavailable' }
    if (typeof choice !== 'string' || choice.length !== 1 || !Object.hasOwn(offers, choice)) {
      return { status: 'abstained', reason: 'invalid' }
    }
    return { status: 'unverified', publicationId: ids['ABCDE'.indexOf(choice)] }
  }
}
