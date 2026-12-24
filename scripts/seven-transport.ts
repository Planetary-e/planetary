import { randomUUID } from 'node:crypto'
import { aborted, isDeepStrictEqual } from 'node:util'
import { isMessageBody } from '../src/mail.ts'
import { correspond } from '../src/objective/letters.ts'
import { requireThat } from '../src/policy.ts'
import { localChannel } from './local-channel.ts'

// Synthetic supervisor only. The caller authorizes the exact disclosure and
// binds each alias to its own responder. The alias is never a discovery key.
async function bounded(signal: AbortSignal, run: (stop: AbortSignal, expires: number) => Promise<string>, ms=45_000) {
  const expires = Date.now() + ms
  const stop = AbortSignal.any([signal, AbortSignal.timeout(ms)])
  try {
    stop.throwIfAborted()
    const result = await run(stop, expires)
    stop.throwIfAborted()
    requireThat(Date.now() < expires)
    return result
  } catch {
    // Relay assertions, model failures and abort reasons can contain evidence.
    if (stop.aborted) throw new DOMException('The exchange ended.', 'AbortError')
    throw new Error('Delivery could not be confirmed.')
  }
}

function packet(id: string, request: string, kind: 'question' | 'reply', text: string) {
  requireThat(typeof text === 'string' && text.length <= 8192 && text.trim())
  const data = { id, request, kind, text }
  requireThat(Buffer.byteLength(JSON.stringify(data)) <= 8192)
  return data
}

function unpack(received: unknown, sent: ReturnType<typeof packet>) {
  requireThat(received && typeof received === 'object' && 'text' in received &&
    typeof received.text === 'string' && isDeepStrictEqual(received, sent))
  return received.text
}

export function exchange(id: string, question: string, respond: (question: string) => Promise<string>,
  signal: AbortSignal, ms=45_000): Promise<string> {
  requireThat(Number.isSafeInteger(ms)&&ms>0&&ms<=120_000)
  return bounded(signal, async (stop, expires) => {
    const { RESONANCE_CHECKOUT: checkout, RESONANCE_DEPENDENCIES: dependencies } = process.env
    requireThat(checkout && dependencies && typeof id === 'string' && /^[a-z][a-z0-9-]{0,31}$/.test(id))
    const request = randomUUID()
    const outgoing = packet(id, request, 'question', question)
    const connect = localChannel(checkout, dependencies)
    let reply: string | undefined
    await connect(async channel => {
      const incoming = unpack(await channel.send('owner', outgoing, expires), outgoing)
      stop.throwIfAborted()
      // Release the pair even if a responder stalls. Its process is caller-owned.
      const answer = await Promise.race([respond(incoming), aborted(stop, channel)])
      stop.throwIfAborted()
      requireThat(typeof answer === 'string')
      const response = packet(id, request, 'reply', answer)
      JSON.parse(answer) // Syntax only. Deliver the original bytes for owner-side checks.
      reply = unpack(await channel.send('peer', response, expires), response)
    }, stop)
    requireThat(reply !== undefined)
    return reply
  },ms)
}

export function mail(question: string, answer: string, signal: AbortSignal): Promise<string> {
  return bounded(signal, async stop => {
    requireThat(isMessageBody(question) && question.trim() === question &&
      isMessageBody(answer) && answer.trim() === answer)
    const letter = await correspond(question, stop, received => {
      requireThat(received === question)
      return answer
    })
    requireThat(letter.status === 'reply' && letter.text === answer)
    return letter.text
  })
}
