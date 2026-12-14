import { test } from 'node:test'
import assert from 'node:assert/strict'
import { textDiscovery } from '../src/text-discovery.ts'

const opening = 'Instrument work'
const request = (text = opening) => ({ approved: true, expires: 300000, purpose: 'search-and-review', text } as const)
const reply = (text = 'Please tune my violin PRIVATE') => ({ ...request(text), purpose: 'clarify-locally' } as const)
const stop = { status: 'abstained' }
const result = (publicationId: string) => ({ status: 'unverified', publicationId })

async function fixture() {
  let now = 1
  const outbound: string[] = [], encoded: string[] = [], ids: string[] = []
  const buffers: Float32Array[] = []
  const signals: (AbortSignal | undefined)[] = []
  const hits = ['unknown', 'one', 'two']
  const actions = { tick(time: number) { now = time }, onEncode() {} }
  const pair = textDiscovery({
    async publishCapability(text) {
      outbound.push(text)
      const id = ids.length ? 'two' : 'one'
      ids.push(id)
      return id
    },
    async retrieveCandidates(text) {
      outbound.push(text)
      return hits.map(publicationId => ({ publicationId, similarity: 1 }))
    },
    async withdrawCapability(id) { outbound.push(id) }
  }, async (text, _prefix, signal) => {
    signals.push(signal)
    encoded.push(text)
    actions.onEncode()
    const buffer = new Float32Array(text.includes('violin') ? [1, 0] : text.includes('piano') ? [0, 1] :
      text.includes('unrelated') ? [-1, 0] : text.includes('close') ? [1, 0.99] : [1, 1])
    buffers.push(buffer)
    return buffer
  }, () => now)
  for (const text of ['I tune violins', 'I repair pianos']) {
    await pair.owner.publish({ ...request(text), purpose: 'publish-and-review' })
  }
  outbound.length = 0
  async function ask(signal?: AbortSignal, expires = 300000) {
    const turn = await pair.requester.review({ ...request(), expires }, signal)
    assert(turn.status === 'clarify')
    return turn
  }
  return { ...pair, actions, hits, outbound, encoded, buffers, signals, ask }
}

test('one neutral prompt, same opening, distinct answers and no new search or disclosure', async () => {
  const pair = await fixture()
  for (const [id, text] of [['one', 'Please tune a violin PRIVATE'], ['two', 'My piano needs repair PRIVATE']]) {
    const turn = await pair.ask()
    assert.equal(JSON.stringify(turn), JSON.stringify({ status: 'clarify',
      question: 'What exact outcome do you need, and is anything essential or ruled out?' }))
    const first = turn.answer(reply(text))
    assert.deepEqual(await turn.answer(reply()), stop)
    assert.deepEqual(await first, result(id))
  }
  assert.deepEqual(pair.outbound, [opening, opening])
  assert(pair.encoded.some(text => text.includes('PRIVATE')))
  assert(pair.buffers.every(buffer => buffer.every(value => value === 0)))
  pair.close()
})

test('abstain on weak evidence, unresolved tie, narrow lead or missing eligible candidate', async () => {
  const pair = await fixture()
  const review = (text: string) => pair.requester.review(request(text))
  assert.deepEqual(await review('unrelated request'), stop)
  assert.deepEqual(await review('repair piano with broken ivory keys'), result('two'))
  for (const answer of ['both are fine', 'close call']) {
    assert.deepEqual(await (await pair.ask()).answer(reply(answer)), stop)
  }
  pair.hits.splice(1, 1)
  const turn = await pair.ask()
  pair.hits.push('one')
  assert.deepEqual(await turn.answer(reply()), stop)
  pair.hits.length = 1
  assert.deepEqual(await review(opening), stop)
  pair.close()
})

test('declining, repeating, invalid or expired replies consume the turn before encoding', async () => {
  const pair = await fixture()
  for (const text of ['  ', 'I prefer not to say', 'skip', "I don't know.", opening]) {
    const turn = await pair.ask()
    const before = pair.encoded.length
    assert.deepEqual(await turn.answer(reply(text)), stop)
    assert.deepEqual(await turn.answer(reply()), stop)
    assert.equal(pair.encoded.length, before)
  }
  for (const bad of [request(), { ...reply(), approved: false }, { ...reply(), hidden: 'note' },
    reply('a\nb'), reply('a'.repeat(501))]) {
    const turn = await pair.ask()
    await assert.rejects(turn.answer(bad as ReturnType<typeof reply>))
    assert.deepEqual(await turn.answer(reply()), stop)
  }
  assert.deepEqual(await (await pair.ask()).answer({ ...reply(), expires: 1 }), stop)
  assert(!pair.encoded.some(text => text.includes('PRIVATE')))
  pair.close()
})

test('only an authorized new search supersedes a pending question', async () => {
  const pair = await fixture()
  const first = await pair.ask()
  await assert.rejects(pair.requester.review(request(), AbortSignal.abort()))
  await assert.rejects(pair.requester.review(request(' ')))
  await assert.rejects(pair.requester.review({ ...request(), expires: 1 }))
  assert.deepEqual(await first.answer(reply()), result('one'))
  const stale = await pair.ask()
  const active = await pair.ask()
  stale.skip()
  assert.deepEqual(await stale.answer(reply()), stop)
  assert.deepEqual(await active.answer(reply()), result('one'))
  const old = await pair.ask()
  await pair.requester.search(request())
  assert.deepEqual(await old.answer(reply()), stop)
  pair.close()
})

test('recheck deadlines, consent and withdrawal both before and during local inference', async () => {
  for (const during of [false, true]) {
    for (const change of ['skip', 'close', 'withdraw', 'request', 'answer', 'timeout', 'original', 'reply']) {
      const pair = await fixture()
      const original = new AbortController(), response = new AbortController()
      const turn = await pair.ask(original.signal, change === 'original' ? 100 : 300000)
      function invalidate() {
        if (change === 'skip') turn.skip()
        if (change === 'close') pair.close()
        if (change === 'withdraw') pair.owner.revoke('one')
        if (change === 'request') original.abort()
        if (change === 'answer') response.abort()
        if (change === 'timeout') pair.actions.tick(120001)
        if (change === 'original' || change === 'reply') pair.actions.tick(100)
      }
      if (during) pair.actions.onEncode = invalidate
      else invalidate()
      const answer = { ...reply(), expires: change === 'reply' ? 100 : 300000 }
      assert.deepEqual(await turn.answer(answer, response.signal), stop, change)
      if (during && ['skip', 'close', 'request', 'answer'].includes(change)) {
        assert(pair.signals.at(-1)?.aborted)
      }
      assert.deepEqual(pair.outbound, [opening])
      pair.close()
    }
  }
})

test('local inference errors do not echo private details or retry retrieval', async () => {
  const pair = await fixture()
  const turn = await pair.ask()
  pair.actions.onEncode = () => { throw Error('PRIVATE') }
  await assert.rejects(turn.answer(reply()), { message: 'Could not clarify locally.' })
  assert.deepEqual(pair.outbound, [opening])
  pair.close()
})

test('one approved answer object cannot be used for a later request', async () => {
  const pair = await fixture()
  const action = reply()
  assert.deepEqual(await (await pair.ask()).answer(action), result('one'))
  const next = await pair.ask()
  const before = pair.encoded.length
  await assert.rejects(next.answer(action))
  assert.equal(pair.encoded.length, before)
  pair.close()
})
