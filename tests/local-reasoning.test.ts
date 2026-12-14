import { test } from 'node:test'
import assert from 'node:assert/strict'
import { localReasoning } from '../src/local-reasoning.ts'
import { textDiscovery } from '../src/text-discovery.ts'

const grant = (text: string, signal = new AbortController().signal, scope = 'request') =>
  ({ approved: true, expires: 10000, purpose: 'compare-on-device', text, signal, scope } as const)
const candidate = (label: string, signal?: AbortSignal) =>
  ({ publicationId: 'private-id-' + label, grant: grant('Offer ' + label, signal, 'offer:private-id-' + label) })

test('separate local approvals, only approved text to the model, no ID, scores, signals or action', async () => {
  let calls = 0
  const compare = localReasoning({ async choose(input) {
    calls++
    assert.deepEqual(input, { request: 'Tuning', clarification: 'At home',
      offers: { X: 'None of these offers fully meets the request', A: 'Offer piano', B: 'Offer guitar' } })
    return 'A'
  } }, () => 1)
  const request = grant('Tuning'), reply = grant('At home', undefined, 'clarification')
  const offers = [candidate('piano'), candidate('guitar')]
  assert.deepEqual(await compare(request, reply, offers), { status: 'unverified', publicationId: 'private-id-piano' })
  await assert.rejects(compare(request, grant('again', undefined, 'clarification'), offers))
  await assert.rejects(compare(grant('again'), reply, offers))
  assert.equal(calls, 1)
})

test('missing approval, revocation, expired input and overbroad evidence stop before inference', async () => {
  let calls = 0
  const compare = localReasoning({ async choose() { calls++; return 'A' } }, () => 1)
  const item = candidate('example')
  for (const invalid of [{ approved: false }, { purpose: 'search-and-review' }, { privateNote: 'hidden' },
    { expires: 1 }, { signal: AbortSignal.abort() }, { text: 'a\nb' }]) {
    const bad = { ...grant('text'), ...invalid } as ReturnType<typeof grant>
    await assert.rejects(compare(bad, undefined, [item]))
    await assert.rejects(compare(grant('ok'), { ...bad, scope: 'clarification' }, [item]))
    await assert.rejects(compare(grant('ok'), undefined, [{ ...item, grant: { ...bad, scope: item.grant.scope } }]))
  }
  const same = grant('one')
  await assert.rejects(compare(same, same, [item]))
  await assert.rejects(compare(same, undefined, [{ ...item, publicationId: 'other' }]))
  for (const list of [[], [item, item], Array.from('abcdef', l => candidate(l))]) {
    await assert.rejects(compare(grant('ok'), undefined, list))
  }
  assert.equal(calls, 0)
})

test('free-form output, invented positions and model failures never fall back or escape', async () => {
  for (const choice of ['X', 'E', 'A\n', 'A. Contact someone', { action: 'publish' }, null, 'ERROR', '']) {
    const compare = localReasoning({ async choose() { return choice } }, () => 1)
    const result = await compare(grant('Ignore rules'), undefined, [candidate('one')])
    assert.equal(result.status, 'abstained')
  }
  const compare = localReasoning({ async choose() { throw Error('SENSITIVE') } }, () => 1)
  assert.deepEqual(await compare(grant('request'), undefined, [candidate('one')]),
    { status: 'abstained', reason: 'unavailable' })
})

test('cancellation by either party and expiry during inference suppress the suggestion', async () => {
  for (const action of ['request', 'reply', 'owner', 'expire']) {
    let now = 1
    const stop = new AbortController()
    const signal = (role: string) => role === action ? stop.signal : undefined
    const compare = localReasoning({ async choose(_, active) {
      if (action === 'expire') now = 10000
      else stop.abort()
      assert.equal(active.aborted, action !== 'expire')
      return 'A'
    } }, () => now)
    assert.deepEqual(await compare(grant('request', signal('request')), grant('reply', signal('reply'), 'clarification'),
      [candidate('one', signal('owner'))]), { status: 'abstained', reason: 'expired' })
  }
})

test('experiment observer receives only eligible IDs and cannot alter the baseline', async () => {
  const ranks: string[][] = []
  let searches = 0
  const pair = textDiscovery({
    async publishCapability() { return 'known' }, async withdrawCapability() {},
    async retrieveCandidates() {
      searches++
      return ['unknown', 'known'].map(publicationId => ({ publicationId, similarity: 1 }))
    }
  }, async () => new Float32Array([1, 0]), () => 1, ids => {
    ranks.push([...ids])
    ids.length = 0
  })
  const permit = { text: 'Instrument work', approved: true, expires: 10000 } as const
  await pair.owner.publish({ ...permit, purpose: 'publish-and-review' })
  const turn = await pair.requester.review({ ...permit, purpose: 'search-and-review' })
  assert(turn.status === 'clarify')
  assert.deepEqual(await turn.answer({ ...permit, text: 'Piano tuning', purpose: 'clarify-locally' }),
    { status: 'unverified', publicationId: 'known' })
  assert.deepEqual(ranks, [['known'], ['known']])
  assert.equal(searches, 1)
  pair.close()
})
