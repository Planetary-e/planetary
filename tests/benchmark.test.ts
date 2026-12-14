import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { benchmark, reviewedMethod } from '../scripts/benchmark.ts'
import { incoming } from '../src/transport.ts'
import { advise, newAdvisor } from '../src/workflow.ts'

test('all arms face the same seven cases, including non-completions', async () => {
  const { totals, rows, externalCostUSD, humanMinutes } = await benchmark()
  assert.equal(rows.length, 42)
  assert.equal(externalCostUSD, 0)
  assert.equal(humanMinutes, null)
  assert.deepEqual(totals.map(({ arm, attempts, correct, supported, unsupported }) =>
    [arm, attempts, correct, supported, unsupported]), [
    ['A', 7, 2, 0, 0], ['B', 7, 5, 0, 0], ['C', 7, 5, 0, 0],
    ['D', 7, 5, 1, 0], ['E', 7, 7, 2, 0], ['M', 7, 7, 2, 0]
  ])
  for (const { arm } of totals) {
    const sample = rows.filter(row => row.arm === arm)
    assert.equal(new Set(sample.map(row => row.id)).size, 7)
    assert.ok(sample.every(row => row.elapsedMs >= 0))
    assert.ok(sample.every(row => row.confirmed === (row.unresolved === 0)))
    if (arm === 'A' || arm === 'B') assert.ok(sample.every(row => !row.disclosedBytes && !row.exchanges))
    if (arm === 'D' || arm === 'E' || arm === 'M') {
      const outcomes = Object.fromEntries(sample.map(row => [row.id, row.outcome]))
      assert.equal(outcomes.refusal, 'caretaker declined')
      assert.equal(outcomes.unavailable, 'expert declined')
      assert.equal(outcomes.silence, 'no reply')
      assert.equal(outcomes.overflow, 'unsuitable')
      assert.equal(outcomes.stairs, 'unsuitable')
    }
  }
  assert.doesNotMatch(JSON.stringify(rows), /LEE_PRIVATE|example\.test|Key collection/)
})

test('the revised method adds an access question and retains the earlier success', async () => {
  const { rows } = await benchmark()
  const original = rows.filter(row => row.arm === 'D')
  const revised = rows.filter(row => row.arm === 'E')
  assert.deepEqual(original.filter(row => row.supported).map(row => row.id), ['boundary'])
  assert.deepEqual(revised.filter(row => row.supported).map(row => row.id), ['boundary', 'transfer'])
  assert.ok(original.every(row => row.version === 1 && !row.askedAccess))
  assert.ok(revised.every(row => row.version === 2))
  assert.deepEqual(revised.filter(row => row.askedAccess).map(row => row.id), ['transfer', 'silence'])
  assert.equal(original.find(row => row.id === 'transfer')?.outcome, 'access unresolved')
})

test('the review transfers only method state and rollback restores the original behavior', () => {
  const learned = reviewedMethod()
  assert.deepEqual(Object.keys(learned).sort(), ['active', 'versions'])
  assert.match(learned.versions[1].source, /Lee/)
  const b = Object.assign(newAdvisor(), learned)
  const now = 2_000
  advise(b, { action: 'publish', scope: 'full' }, now)
  const ref = { id: randomUUID(), offer: b.offer!.id, expires: b.offer!.expires }
  incoming(b, { operation: 'invite', ref }, now)
  advise(b, { action: 'acceptConnection', id: ref.id }, now)
  incoming(b, { operation: 'exchange', ref, ask: {
    id: randomUUID(), district: 'Old Town', size: 27, offer: ref.offer, expires: ref.expires
  } }, now)
  advise(b, { action: 'evaluate' }, now)
  assert.equal(b.draft?.recommendation, 'check access')
  advise(b, { action: 'rollback' }, now)
  assert.equal(b.active, 1)
  assert.equal(b.draft?.recommendation, 'visit')
  assert.equal(b.versions.length, 2)
  assert.equal(b.result?.status, 'pending')
})
