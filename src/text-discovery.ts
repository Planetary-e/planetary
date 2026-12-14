import { evidence, confidentRanking, rerank } from './constraints.ts'
import { clarification, confidentAfterDetail } from './clarification.ts'
import { hour, line, requireThat } from './policy.ts'

type Hit = { publicationId: string, similarity: number }
type Permit = { text: string, approved: true, purpose: 'publish-and-review' | 'search-and-review', expires: number }
// The caller owns each returned buffer and can clear it after scoring.
export type Encoder = (text: string, prefix: 'search_document' | 'search_query', signal?: AbortSignal) => Promise<Float32Array>
type Index = {
  publishCapability(text: string, type: 'offer'): Promise<string>
  withdrawCapability(id: string): Promise<void>
  retrieveCandidates(text: string): Promise<Hit[]>
}

// A suggestion can be inspected. It is never a verified capability, a
// permission to contact someone, or an instruction to fetch an original.
function suggestion(publicationId: string) {
  return { publicationId, status: 'unverified' as const }
}

// A requester with only opaque results cannot distinguish equal scores.
export function scoreOnly(hits: Hit[]) {
  const best = hits[0]
  return best && best.similarity >= 0.76 && best.similarity > (hits[1]?.similarity ?? 0)
    ? [suggestion(best.publicationId)] : []
}

function normalize(text: string) {
  return text.toLowerCase().replaceAll('’', "'").replace(/[-‐‑]/g, ' ')
}

const unavailable = /\b(unavailable|fully booked|no longer|on (?:a )?(?:break|leave|hiatus)|not (?:currently )?(?:available|accepting|taking)|(?:cannot|can't|unable to) (?:accept|take on|take new)|out of service|closed for)\b/
const negative = /\b(?:cannot|can't|won't|don't|doesn't|unable to|never|not|no|except|excluding)\b/
const online = /\b(?:online|remote(?:ly)?|virtual(?:ly)?|by (?:email|video)|video call|upload|email me|send (?:me|over))\b/
const onsite = /\b(?:in person|on site|locally|at (?:my|your|our|the) (?:home|studio|office|workshop|house)|come (?:over|to)|visit|drop off|bring|pick up|sit down|cannot leave)\b/

function mode(text: string) {
  const remote = online.test(text), local = onsite.test(text)
  if (remote === local) return undefined
  return remote ? 'remote' : 'local'
}

const filler = new Set(('the and for but can you with need needs looking someone somebody this that these those your ' +
  'they our from only are have will into want help would could about their who how take new work there any').split(' '))
function terms(text: string) {
  return new Set((text.match(/[a-z]{3,}/g) ?? []).filter(word => !filler.has(word))
    .map(word => word.replace(/(ing|ed|es|s)$/, '')).filter(word => word.length >= 3))
}

function description(text: string) {
  const normalized = normalize(text)
  if (unavailable.test(normalized)) return
  const allowed: string[] = [], excluded: string[] = []
  for (const part of normalized.split(/[.!?;]|\b(?:but|however|although)\b/)) {
    const cut = part.search(negative)
    if (cut < 0) allowed.push(part)
    else {
      allowed.push(part.slice(0, cut))
      excluded.push(part.slice(cut))
    }
  }
  const positive = allowed.join(' ').trim()
  const supported = terms(positive)
  if (!supported.size) return
  const veto = terms(excluded.join(' '))
  for (const term of supported) veto.delete(term)
  return { positive, veto, mode: mode(positive) }
}

// An approval is an authenticated owner action in the trusted local pair.
// Do not accept generic grants or arbitrary extra profile fields.
function reviewedPermit(input: Permit) {
  requireThat(input && Object.keys(input).sort().join() === 'approved,expires,purpose,text')
  return { ...input }
}

function valid(permit: Permit, now: number, purpose: Permit['purpose']) {
  return permit?.approved === true && permit.purpose === purpose &&
    Number.isSafeInteger(permit.expires) && permit.expires > now && permit.expires <= now + hour
}

function cosine(a: Float32Array, b: Float32Array) {
  requireThat(a.length === b.length && a.length > 0)
  let dot = 0, aa = 0, bb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    aa += a[i] * a[i]
    bb += b[i] * b[i]
  }
  const value = dot / Math.sqrt(aa * bb)
  requireThat(Number.isFinite(value))
  return value
}

type Evidence = {
  features?: ReturnType<typeof evidence>, vector: Float32Array, expires: number, veto: Set<string>, mode?: string,
  timer: ReturnType<typeof setTimeout>, detach: () => void
}

// A separate opt-in pair. Both endpoints trust this local process and its
// offline encoder. Never open a remote profile or accept a foreign receipt.
export function textDiscovery(index: Index, encode: Encoder, clock = Date.now,
  // Optional trusted experiment driver only. Never exposed to either role.
  observeRanking?: (ordered: string[], byCosine?: string[]) => void, ranking: 'baseline' | 'constraints' = 'baseline') {
  const enhanced = ranking === 'constraints'
  const confident = enhanced ? confidentRanking : confidentAfterDetail
  async function embed(text: string, prefix: Parameters<Encoder>[1], signal?: AbortSignal) {
    try {
      const result = await encode(text, prefix, signal)
      requireThat(result instanceof Float32Array && result.length > 0 && result.every(Number.isFinite))
      return result
    } catch { throw Error('Local text processing failed.') }
  }
  const live = new Map<string, Evidence>()
  const used = new Set<string>()
  const published = new Set<string>()
  const submitted = new WeakSet<Permit>()
  let closed = false
  function revoke(id: string) {
    used.add(id)
    const evidence = live.get(id)
    if (evidence) {
      clearTimeout(evidence.timer)
      evidence.detach()
      evidence.vector.fill(0)
      evidence.veto.clear()
      evidence.features?.clear()
      live.delete(id)
    }
  }
  async function withdraw(id: string) {
    requireThat(published.has(id))
    revoke(id)
    try { await index.withdrawCapability(id) }
    catch { throw Error('Withdrawal unconfirmed. Retry from the publishing profile.') }
    published.delete(id)
  }
  async function publish(permission: Permit, signal?: AbortSignal) {
    const permit = reviewedPermit(permission)
    requireThat(!closed && !signal?.aborted && valid(permit, clock(), 'publish-and-review'))
    const reviewed = line(permit.text, 500)
    requireThat(!submitted.has(permission), 'Review the offer again before republishing.')
    submitted.add(permission)
    const facts = description(reviewed)
    // Publishing the reviewed text is independent of being shortlisted.
    // Unavailable offers never get matching evidence.
    const vector = facts && await embed(facts.positive, 'search_document', signal)
    try {
      requireThat(!closed && !signal?.aborted && valid(permit, clock(), 'publish-and-review'))
      const id = await index.publishCapability(reviewed, 'offer')
      published.add(id)
      if (used.has(id)) {
        revoke(id)
        throw Error('A fresh publication is required.')
      }
      used.add(id)
      const now = clock()
      if (closed || signal?.aborted || !valid(permit, now, 'publish-and-review')) {
        await withdraw(id)
        throw Error('Publication canceled during dispatch and withdrawn.')
      }
      if (facts && vector) {
        const timer = setTimeout(() => revoke(id), permit.expires - now)
        timer.unref()
        const cancel = () => revoke(id)
        signal?.addEventListener('abort', cancel, { once: true })
        live.set(id, { features: enhanced ? evidence(reviewed, true) : undefined,
          expires: permit.expires, mode: facts.mode, veto: facts.veto, vector: vector.slice(), timer,
          detach: () => signal?.removeEventListener('abort', cancel) })
      }
      return id
    } finally { vector?.fill(0) }
  }
  const dialog = clarification(clock, confident)
  function eligible(id: string) {
    const offer = live.get(id)
    return !!offer && !closed && offer.expires > clock()
  }

  // This function has no search side effects. In particular a reply only
  // reaches the offline encoder, never the desktop or a second index query.
  async function rank(reviewed: string, hits: { publicationId: string }[], check: () => void,
    signal: AbortSignal, constraints = reviewed) {
    check()
    const query = normalize(reviewed)
    const requested = mode(query)
    const words = terms(query)
    const doc = await embed(reviewed, 'search_document', signal)
    let question: Float32Array | undefined
    try {
      check()
      question = await embed(reviewed, 'search_query', signal)
      const now = clock()
      check()
      const ranked = [], raw = []
      for (const { publicationId } of hits) {
        const offer = live.get(publicationId)
        if (!offer) continue
        if (offer.expires <= now) { revoke(publicationId); continue }
        const score = (cosine(doc, offer.vector) + cosine(question, offer.vector)) / 2
        if (offer.features) raw.push({ publicationId, similarity: score, evidence: offer.features })
        if (requested && offer.mode && requested !== offer.mode) continue
        if ([...offer.veto].some(word => words.has(word))) continue
        ranked.push({ publicationId, score })
      }
      ranked.sort((a, b) => b.score - a.score)
      const request = enhanced ? evidence(constraints, false) : undefined
      try {
        const refined = request && rerank(request, raw)
        if (observeRanking) {
          const order = (refined?.ranked ?? ranked).map(hit => hit.publicationId)
          // Isolate ordering changes within the very same surviving set.
          const byCosine = refined && raw.filter(hit => order.includes(hit.publicationId))
            .sort((a, b) => b.similarity - a.similarity).map(hit => hit.publicationId)
          observeRanking(order, byCosine)
        }
        return { ranked, refined }
      } finally { request?.clear() }
    } finally {
      doc.fill(0)
      question?.fill(0)
    }
  }

  async function begin(permission: Permit, signal?: AbortSignal) {
    const permit = reviewedPermit(permission)
    requireThat(!closed && !signal?.aborted && valid(permit, clock(), 'search-and-review'))
    const reviewed = line(permit.text, 500)
    const current = dialog.start(signal)
    const check = () => requireThat(!closed && !current.aborted && valid(permit, clock(), 'search-and-review'))
    const hits = await index.retrieveCandidates(reviewed)
    const result = await rank(reviewed, hits, check, current)
    check()
    return { reviewed, current, until: permit.expires, ...result }
  }

  function finalChoice(ranked: { publicationId: string, score: number }[], current: AbortSignal, until: number) {
    if (current.aborted || clock() >= until || !confident(ranked) ||
      !eligible(ranked[0].publicationId)) return { status: 'abstained' as const }
    return suggestion(ranked[0].publicationId)
  }

  // The participant has already reviewed the exact wording. No further prompt.
  async function reviewOnce(permission: Permit, signal?: AbortSignal) {
    const { ranked, refined, current, until } = await begin(permission, signal)
    return finalChoice(refined?.ranked ?? ranked, current, until)
  }

  // EXP-005 control retained for reproducibility. Never call it as fallback.
  async function search(permission: Permit, signal?: AbortSignal) {
    const { ranked, current, until } = await begin(permission, signal)
    if (current.aborted || clock() >= until || !ranked.length || ranked[0].score < 0.64 ||
      ranked[0].score === ranked[1]?.score || !eligible(ranked[0].publicationId)) return []
    return [suggestion(ranked[0].publicationId)]
  }

  async function review(permission: Permit, signal?: AbortSignal) {
    const { reviewed, current, until, ranked, refined } = await begin(permission, signal)
    const candidates = ranked.filter(hit => eligible(hit.publicationId))
    if (clock() >= until) return { status: 'abstained' as const }
    const specific = terms(normalize(reviewed)).size >= 5
    // Hold the original question policy fixed across both ranking methods.
    const decision = dialog.decide(candidates, specific, until, current, async (reply, check, processing) => {
      const detail = normalize(reply)
      if (!terms(detail).size || detail === normalize(reviewed)) return []
      if (refined) {
        const remaining = refined.allowed.filter(eligible).map(publicationId => ({ publicationId }))
        if (!remaining.length) return []
        // A trailing negation in the opening cannot negate the next turn.
        const updated = await rank(reviewed + ' ' + reply, remaining, check, processing, reviewed + '. ' + reply)
        return updated.refined!.ranked
      }
      const required = mode(detail)
      const remaining = candidates.filter(hit => {
        const offered = live.get(hit.publicationId)?.mode
        return eligible(hit.publicationId) && (!required || !offered || offered === required)
      })
      if (!remaining.length) return []
      return (await rank(reviewed + ' ' + reply, remaining, check, processing)).ranked
    }, eligible)
    return refined && decision.status === 'unverified' ? finalChoice(refined.ranked, current, until) : decision
  }
  return {
    // Keep acknowledged IDs available to the owner for withdrawal retries.
    owner: { publish, revoke, withdraw, publications: () => [...published] },
    requester: { search, review, reviewOnce },
    close() { closed = true; dialog.cancel(); for (const id of live.keys()) revoke(id); used.clear() }
  }
}
