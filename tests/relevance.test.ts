import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import test from 'node:test'
import { hour } from '../src/policy.ts'
import { compatible, pairedDiscovery, type Capability, type Requirements } from '../src/relevance.ts'

const scope: Capability = { skills: ['capacity', 'access'], excludes: ['hosting'], available: true, modes: ['remote'] }
const need: Requirements = { requires: ['capacity', 'access'], mode: 'remote' }
const grant = { approved: true, expires: 10, capability: scope } as const
const hit = { publicationId: 'live', similarity: 0.77734375 }
const unrelated = { publicationId: 'other', similarity: 1 }

function fixture() {
  let now = 1
  const calls: unknown[] = []
  const publisher = {
    async publishCapability(...args: [string, string]) { calls.push(args); return hit.publicationId },
    async withdrawCapability() { throw Error('Offline') }
  }
  const pair = pairedDiscovery(publisher, async (...args) => {
    calls.push(args)
    return [unrelated, { ...hit, privateNote: 'DO_NOT_FORWARD' }]
  }, undefined, () => now)
  return { ...pair, calls, setTime(t: number) { now = t } }
}

test('approval is local to one pair and grants only the declared capability', async () => {
  const pair = fixture()
  const approved = structuredClone(grant)
  await pair.owner.publishCapability('reviewed summary', 'offer', approved)
  approved.capability.skills.push('teaching')
  assert.deepEqual(await pair.discoverCollaborators('reviewed query', need), [hit])
  assert.deepEqual(pair.calls, [['reviewed summary', 'offer'], ['reviewed query']])
  assert.deepEqual(await fixture().discoverCollaborators('query', need), [])
  assert.deepEqual(await pair.discoverCollaborators('query', { ...need, requires: ['teaching'] }), [])
  pair.owner.revokeMatching(hit.publicationId)
  assert.deepEqual(await pair.discoverCollaborators('query', need), [])
})

test('incomplete, contradictory, unavailable and incompatible offers cannot pass', () => {
  assert(compatible(scope, { ...need, mode: 'either' }))
  for (const offer of [{ ...scope, skills: ['access'] }, { ...scope, excludes: ['access'] },
    { ...scope, available: false }, { ...scope, modes: ['in-person'] }, { ...scope, privateNote: 'secret' },
    { ...scope, skills: ['capacity', 'access', 'access'] }]) {
    assert.equal(compatible(offer as Capability, need), false)
  }
})

test('invalid inputs never trigger publication or search and missing grants never qualify', async () => {
  const pair = fixture()
  for (const approval of [{ ...grant, approved: false }, { ...grant, expires: 1 },
    { ...grant, expires: hour + 2 }, { ...grant, purpose: 'contact' }]) {
    await assert.rejects(pair.owner.publishCapability('summary', 'offer', approval as typeof grant))
  }
  await assert.rejects(pair.owner.publishCapability('summary', 'need', grant))
  for (const requires of [[], [''], ['access', 'access'], ['private details']]) {
    assert.deepEqual(await pair.discoverCollaborators('query', { ...need, requires }), [])
  }
  assert.equal(pair.calls.length, 0)
  await pair.owner.publishCapability('summary')
  assert.deepEqual(await pair.discoverCollaborators('query', need), [])
})

test('expiry and revocation block in-flight results even on failed withdrawal or reused IDs', async () => {
  for (const change of ['expiry', 'withdraw', 'revoke', 'duplicate']) {
    const pair = fixture()
    const id = await pair.owner.publishCapability('summary', 'offer', grant)
    const result = pair.discoverCollaborators('query', need)
    if (change === 'expiry') pair.setTime(grant.expires)
    if (change === 'withdraw') await assert.rejects(pair.owner.withdrawCapability(id))
    if (change === 'revoke') pair.owner.revokeMatching(id)
    if (change === 'duplicate') await assert.rejects(pair.owner.publishCapability('another'))
    if (change !== 'duplicate') assert.deepEqual(await result, [])
    assert.deepEqual(await pair.discoverCollaborators('query', need), [])
    await assert.rejects(pair.owner.publishCapability('another', 'offer', { ...grant, expires: 20 }))
  }
  const pair = fixture()
  const pending = pair.owner.publishCapability('summary', 'offer', grant)
  pair.owner.revokeMatching(hit.publicationId)
  await assert.rejects(pending)
  assert.deepEqual(await pair.discoverCollaborators('query', need), [])
})

test('route failure propagates instead of appearing as an empty result', async () => {
  const pair = pairedDiscovery(fixture().owner, async () => { throw Error('offline') })
  await assert.rejects(pair.discoverCollaborators('query', need), /offline/)
})

// The first completed EXP-004 run. Only zero-based synthetic offer positions
// are retained. Also test every offer, to isolate what the structured inputs do.
test('replay the frozen holdout and compare with constraints alone', async () => {
  const { offers, needs } = JSON.parse(readFileSync(new URL(
    '../benchmarks/fixtures/discovery-holdout.json', import.meta.url), 'utf8')) as {
      offers: (Capability & { text: string })[]
      needs: (Requirements & { text: string, expected: number[] })[]
    }
  const retrieval = [
    [0,1,3,2],
    [0,1,2,3],
    [0,4,5,2,1,3],
    [0,1,2,3,4],
    [3,2,7,4,0,1],
    [2,3,4,1,5,0,6],
    [2,3,0,7,6,1,4],
    [2,1,3,7,4,0,6],
    [4,1,7,2,5,6,0],
    [4,7,2,3,1,0,6],
    [5,4,0,2,1,3],
    [5,2,1,4,3,0,7,6],
    [6,2,3,1,4,7,5,0],
    [6,4,3,1,7,2,5],
    [2,0,3,1,4,6],
    [7,3,2,4,5,6,1,0]
  ]
  assert.equal(needs.length, retrieval.length)
  const ids: string[] = offers.map(() => randomUUID())
  let candidates: number[] = []
  let next = 0
  const pair = pairedDiscovery({
    publishCapability: async () => ids[next++],
    withdrawCapability: async () => assert.fail()
  }, async () => candidates.map(i => ({ publicationId: ids[i], similarity: 0.8 })), undefined, () => 1)
  for (const { text, ...capability } of offers) {
    await pair.owner.publishCapability(text, 'offer', { ...grant, capability })
  }
  for (const [i, { text, requires, mode, expected }] of needs.entries()) {
    for (candidates of [retrieval[i], offers.map((_, index) => index)]) {
      const results = await pair.discoverCollaborators(text, { requires, mode })
      assert.deepEqual(results.map(entry => ids.indexOf(entry.publicationId)).sort(), [...expected].sort())
    }
  }
})
