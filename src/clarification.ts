import { line, requireThat } from './policy.ts'

type Ranked = { publicationId: string, score: number }[]
type Answer = { approved: true, purpose: 'clarify-locally', text: string, expires: number }
type Result = { status: 'unverified', publicationId: string } | { status: 'abstained' }

const question = 'What exact outcome do you need, and is anything essential or ruled out?'
const abstain = (): Result => ({ status: 'abstained' })

function clearLead(ranked: Ranked, minimum: number, margin: number) {
  return ranked.length > 0 && ranked[0].score >= minimum &&
    (ranked.length === 1 || ranked[0].score - ranked[1].score >= margin)
}

// One bounded conversation per requester. Nothing in the prompt identifies
// another participant, their offer, the candidate count, or any inferred field.
export function clarification(clock: () => number) {
  let generation = 0
  let release: (() => void) | undefined
  function cancel() {
    generation++
    release?.()
  }
  function start(signal?: AbortSignal) {
    cancel()
    const turn = generation
    return () => turn === generation && !signal?.aborted
  }
  function decide(ranked: Ranked, specific: boolean, until: number, current: () => boolean,
    refine: (reply: string, check: () => void) => Promise<Ranked>, live: (id: string) => boolean, signal?: AbortSignal) {
    if (!current() || !ranked.length || ranked[0].score < 0.54) return abstain()
    if (specific && clearLead(ranked, 0.71, 0.03)) {
      return { status: 'unverified' as const, publicationId: ranked[0].publicationId }
    }
    const deadline = Math.min(until, clock() + 120000)
    if (deadline <= clock()) return abstain()
    let pending: typeof refine | undefined = refine
    const timer = setTimeout(clear, deadline - clock())
    timer.unref()
    function clear() {
      pending = undefined
      clearTimeout(timer)
      signal?.removeEventListener('abort', clear)
      if (release === clear) release = undefined
    }
    signal?.addEventListener('abort', clear, { once: true })
    release = clear
    async function answer(input: Answer, abort?: AbortSignal): Promise<Result> {
      const once = pending
      clear() // Consume before any await, including failed attempts.
      if (!once || !current() || clock() >= deadline || abort?.aborted) return abstain()
      requireThat(input && Object.keys(input).sort().join() === 'approved,expires,purpose,text' &&
        input.approved === true && input.purpose === 'clarify-locally' && Number.isSafeInteger(input.expires))
      const expiry = Math.min(input.expires, deadline)
      const active = () => current() && !abort?.aborted && clock() < expiry
      if (!active() || typeof input.text !== 'string' || !input.text.trim()) return abstain()
      const reply = line(input.text, 500)
      if (/^(?:skip|pass|no|unsure|not sure|no idea|no preference|no thanks|i don['’]?t know|i['’]?m not sure|never mind|cancel|whatever|anything|nothing else)[.!? ]*$/i.test(reply) ||
        /\b(?:prefer not to|rather not|don['’]?t want to (?:answer|say|share)|stop asking|skip this)\b/i.test(reply)) return abstain()
      try {
        const updated = await once(reply, () => requireThat(active()))
        if (!active() || !clearLead(updated, 0.665, 0.02) || !live(updated[0].publicationId)) return abstain()
        return { status: 'unverified', publicationId: updated[0].publicationId }
      } catch {
        if (!active()) return abstain()
        throw Error('Could not clarify locally.')
      }
    }
    return { status: 'clarify' as const, question, answer,
      skip() { if (current()) cancel(); return abstain() } }
  }
  return { start, decide, cancel }
}
