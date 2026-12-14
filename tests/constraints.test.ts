import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compare, confidentRanking, evidence, rerank } from '../src/constraints.ts'
import { textDiscovery } from '../src/text-discovery.ts'

const match = (ask: string, offer: string) => compare(evidence(ask, false), evidence(offer, true))
const candidate = (publicationId: string, similarity: number, text: string) =>
  ({ publicationId, similarity, evidence: evidence(text, true) })

test('reject incompatible days, mode, age and capacity with comparable evidence only', () => {
  for (const [request, offer] of [
    ['Saturday morning', 'Weekdays only'], ['Online lessons', 'In person only'],
    ['Not online', 'Remote only'], ['For a child', 'Adults only'],
    ['A class for twenty-six students', 'Classes for up to 25 people'],
    ['Need 47 pages', 'I edit 10–40 pages'], ['Four guests', 'Minimum of five participants']
  ]) assert(match(request, offer).conflicts > 0)
  for (const [request, offer] of [
    ['Weekend mornings', 'Sunday morning'], ['Not online', 'In person'],
    ['25 students', 'Up to twenty-five people'], ['12 pages', 'Up to five copies'],
    ['An evening lesson', 'I teach art'], ['Online', 'Online or in person']
  ]) assert.equal(match(request, offer).conflicts, 0)
})

test('a shared exclusion is evidence of agreement, never positive demand', () => {
  const offer = 'I edit leaflets but cannot print them.'
  assert(match('Printing needed.', offer).excluded > 0)
  const shared = match('Edit my leaflet. I do not need printing.', offer)
  assert.equal(shared.excluded, 0)
  assert(shared.aligned > 0)
  const e = evidence('I teach adults online, no weekends. Up to five guests.', true)
  e.clear()
  assert(!e.positive.size && !e.negative.size && !e.limits.size && !e.facets.some(Boolean) && !e.refused.some(Boolean))
})

test('overlap helps a close candidate, weak substitutes and near ties abstain', () => {
  const request = evidence('Teach me beginner tango', false)
  const rank = (...items: ReturnType<typeof candidate>[]) => rerank(request, items).ranked
  const best = candidate('t', 0.66, 'Beginner tango lessons')
  const good = rank(candidate('s', 0.68, 'Beginner salsa'), best)
  assert(confidentRanking(good))
  assert.equal(good[0].publicationId, 't')
  assert(!confidentRanking(rank(best, { ...best, publicationId: 'u', similarity: 0.659 })))
  assert(!confidentRanking(rank(candidate('x', 0.9, 'I teach salsa, no tango.'), best)))
  assert(!confidentRanking(rank({ ...best, similarity: 0.57 })))
})

const query = (text: string) => ({ approved: true, expires: 1000, purpose: 'search-and-review', text } as const)
const answer = (text: string) => ({ ...query(text), purpose: 'clarify-locally' } as const)
const empty = { status: 'abstained' }

async function fixture(offers: string[]) {
  const searches: string[] = [], buffers: Float32Array[] = []
  const actions = { onEncode() {}, now: 1 }
  const ids = ['foreign']
  const pair = textDiscovery({
    async publishCapability() { const id = String(ids.length); ids.push(id); return id },
    async retrieveCandidates(text) {
      searches.push(text)
      return ids.map(publicationId => ({ publicationId, similarity: 1 }))
    },
    async withdrawCapability() {}
  }, async () => {
    actions.onEncode()
    const buffer = new Float32Array([1, 0])
    buffers.push(buffer)
    return buffer
  }, () => actions.now, undefined, 'constraints')
  for (const text of offers) await pair.owner.publish({ ...query(text), purpose: 'publish-and-review' })
  return { ...pair, actions, searches, buffers }
}

test('a private detail can break a tie locally without another query or contact authority', async () => {
  const pair = await fixture(['I teach tango on Saturdays.', 'I teach tango on Fridays.'])
  const turn = await pair.requester.review(query('Tango lessons'))
  assert(turn.status === 'clarify')
  assert(!/friday|saturday/i.test(turn.question))
  const detail = answer('Saturday only PRIVATE')
  assert.deepEqual(await turn.answer(detail), { publicationId: '1', status: 'unverified' })
  assert.deepEqual(await turn.answer(detail), empty)
  assert.deepEqual(pair.searches, ['Tango lessons'])
  assert(pair.buffers.every(v => v.every(x => x === 0)))
  pair.close()
})

test('opening conflicts cannot be undone by a reply, and revoked or expired offers stay out', async () => {
  for (const scenario of ['conflict', 'revoke', 'expire']) {
    const pair = await fixture(['I teach tango on Fridays.'])
    const turn = await pair.requester.review(query(scenario === 'conflict' ? 'Saturday tango' : 'Tango'))
    assert(turn.status === 'clarify')
    if (scenario === 'revoke') pair.actions.onEncode = () => pair.owner.revoke('1')
    if (scenario === 'expire') pair.actions.onEncode = () => { pair.actions.now = 1000 }
    assert.deepEqual(await turn.answer(answer('Fridays please')), empty)
    assert.equal(pair.searches.length, 1)
    pair.close()
  }
})

test('an approved preview recovers a shared exclusion and blocks a genuine contradiction', async () => {
  const pair = await fixture(['I edit leaflets but cannot print them.'])
  assert.deepEqual(await pair.requester.reviewOnce(query('Edit the leaflet, no printing.')),
    { publicationId: '1', status: 'unverified' })
  assert.deepEqual(await pair.requester.reviewOnce(query('Edit and print my leaflet.')), empty)
  pair.close()
})

test('a specific refusal takes precedence over separate positive mentions', () => {
  const offer = 'I teach outdoors on Saturdays and indoors on Sundays. No outdoor lessons on Sundays.'
  assert(match('Outdoor lessons on Sunday', offer).conflicts > 0)
  assert.equal(match('Indoor lessons on Sunday', offer).conflicts, 0)
  assert(match('I cannot accept delivery.', 'Delivery only').conflicts > 0)
})
