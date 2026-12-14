import { test } from 'node:test'
import assert from 'node:assert/strict'
import { scoreOnly, textDiscovery } from '../src/text-discovery.ts'

const publish = (text: string) => ({ approved: true, expires: 10000, purpose: 'publish-and-review', text } as const)
const query = (text: string) => ({ approved: true, expires: 20000, purpose: 'search-and-review', text } as const)
const hit = { publicationId: 'ref', similarity: 0.8 }
const index = {
  async publishCapability() { return 'ref' },
  async retrieveCandidates() { return [hit] },
  async withdrawCapability() {}
}
const vector = async () => new Float32Array([1, 0])

test('opaque score control abstains on ties and weak results', () => {
  assert.deepEqual(scoreOnly([hit, { ...hit, publicationId: 'other' }]), [])
  assert.deepEqual(scoreOnly([{ ...hit, similarity: 0.75 }]), [])
  assert.deepEqual(scoreOnly([hit]), [{ publicationId: 'ref', status: 'unverified' }])
})

test('purpose, approval, expiry, cancellation and extra fields are checked before any effect', async () => {
  let touches = 0
  const touch = () => { touches++; return 'ref' }
  const pair = textDiscovery({ ...index, publishCapability: async () => touch(),
    retrieveCandidates: async () => { touch(); return [] } }, async () => { touch(); return vector() }, () => 1)
  const offer = publish('A reviewed offer')
  const aborted = AbortSignal.abort()
  for (const invalid of [{ ...offer, approved: false }, { ...offer, expires: 1 }, { ...offer, expires: Infinity },
    query('Not approved for publication'), { ...offer, privateNote: 'PRIVATE' }]) {
    await assert.rejects(pair.owner.publish(invalid as typeof offer))
  }
  await assert.rejects(pair.requester.search(offer))
  await assert.rejects(pair.owner.publish(offer, aborted))
  await assert.rejects(pair.requester.search(query('A request'), aborted))
  assert.equal(touches, 0)
})

test('a local suggestion needs a current receipt, omits originals and cannot disclose or contact', async () => {
  const calls: string[] = []
  const pair = textDiscovery({ ...index,
    async publishCapability(text) { calls.push(text); return 'ref' },
    async retrieveCandidates(text) { calls.push(text); return [{ ...hit, privateNote: 'DROPPED' }] }
  }, vector, () => 1)
  const offer = publish('I can work online but cannot handle printing.')
  const id = await pair.owner.publish(offer)
  await assert.rejects(pair.owner.publish(offer))
  const request = query('I need remote help')
  assert.deepEqual(await pair.requester.search(request), [{ publicationId: id, status: 'unverified' }])
  assert.deepEqual(calls, [offer.text, request.text])
  assert.deepEqual(Object.keys(pair.requester), ['search', 'review', 'reviewOnce'])
  assert.deepEqual(await pair.requester.search(query('I need printing')), [])
  assert.deepEqual(await pair.requester.search(query('Help in person')), [])
  const other = textDiscovery(index, vector, () => 1)
  assert.deepEqual(await other.requester.search(request), [])
  await assert.rejects(other.owner.withdraw(id))
  pair.owner.revoke(id)
  assert.deepEqual(await pair.requester.search(request), [])
  await assert.rejects(pair.owner.publish(publish('Another offer using a stale receipt')))
  pair.close()
  await assert.rejects(pair.requester.search(request))
})

test('unavailability, exact expiry and cancellation during retrieval suppress suggestions', async () => {
  for (const change of ['unavailable', 'expired', 'aborted', 'revoked']) {
    let now = 1
    const stop = new AbortController()
    const pair = textDiscovery({ ...index, async retrieveCandidates() {
      if (change === 'expired') now = 10000
      if (change === 'aborted') stop.abort()
      if (change === 'revoked') pair.owner.revoke('ref')
      return [hit]
    } }, vector, () => now)
    await pair.owner.publish(publish(change === 'unavailable' ? 'I teach but I am fully booked.' : 'I teach.'), stop.signal)
    assert.deepEqual(await pair.requester.search(query('Can you teach?')), [])
    pair.close()
  }
})

test('a canceled publication is withdrawn and failed withdrawal can be retried by the owner', async () => {
  const stop = new AbortController()
  let attempts = 0
  const pair = textDiscovery({ ...index, async publishCapability() { stop.abort(); return 'ref' },
    async withdrawCapability() { if (++attempts === 1) throw Error('PRIVATE') }
  }, vector, () => 1)
  await assert.rejects(pair.owner.publish(publish('An offer'), stop.signal), /Withdrawal unconfirmed/)
  assert.deepEqual(await pair.requester.search(query('A request')), [])
  assert.deepEqual(pair.owner.publications(), ['ref'])
  await pair.owner.withdraw('ref')
  assert.deepEqual(pair.owner.publications(), [])
  assert.equal(attempts, 2)
})

test('model failures do not expose input or fall back to raw retrieval', async () => {
  const pair = textDiscovery(index, async () => { throw Error('PRIVATE') }, () => 1)
  await assert.rejects(pair.requester.search(query('PRIVATE')), { message: 'Local text processing failed.' })
})
