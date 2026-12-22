import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { exchange, mail } from '../scripts/seven-transport.ts'

test('fresh pinned Resonance pairs deliver only the approved question and exact JSON', async () => {
  const seen: string[] = []
  for (const [id, delay] of [['vale', 3000], ['nila', 10000]] as const) {
    const question = 'Can you review the café plan, ' + id + '?'
    const answer = JSON.stringify([{ source: id, text: 'Open at 9.\nNo fees. “Closed” on Sunday.' }], null, 2)
    const response = await exchange(id, question, async received => {
      seen.push(received)
      await wait(delay)
      return answer
    }, AbortSignal.timeout(30_000))
    assert.ok(response === answer)
  }
  assert.ok(seen.length === 2 && seen[0].endsWith('vale?') && seen[1].endsWith('nila?'))
})

test('cancellation while waiting for a peer closes the pair and suppresses late replies', async () => {
  const controller = new AbortController()
  let calls = 0
  await assert.rejects(exchange('vale', 'Availability?', async () => {
    calls++
    controller.abort('private reason')
    return '["late"]'
  }, controller.signal), { name: 'AbortError', message: 'The exchange ended.' })
  assert.equal(calls, 1)
  await assert.rejects(exchange('nila', 'Availability?', async () => {
    calls++
    throw new Error('private responder diagnostics')
  }, AbortSignal.timeout(15_000)), { message: 'Delivery could not be confirmed.' })
  assert.equal(calls, 2)
})

test('invalid, oversized and revoked requests never reach the responder', async () => {
  let calls = 0
  const respond = async () => { calls++; return '[]' }
  const live = new AbortController().signal
  await assert.rejects(exchange('../vale', 'Hello', respond, live))
  await assert.rejects(exchange('vale', '€'.repeat(3000), respond, live))
  await assert.rejects(exchange('vale', 'Hello', respond, AbortSignal.abort()))
  assert.equal(calls, 0)
})

test('ordinary test SMTP preserves the free-form reply and respects controls', async () => {
  const question = 'When is the café open?'
  const answer = 'Saturday 9–12.\nPlease confirm the date first.'
  const signal = AbortSignal.timeout(15_000)
  assert.ok(await mail(question, answer, signal) === answer)
  for (const text of ['DECLINE', 'WITHDRAW', 'a'.repeat(4097), ' padded ']) {
    await assert.rejects(mail(question, text, signal))
  }
  await assert.rejects(mail(question, answer, AbortSignal.abort()), { name: 'AbortError' })
})
