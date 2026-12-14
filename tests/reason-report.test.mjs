import { test } from 'node:test'
import assert from 'node:assert/strict'
import { report } from '../scripts/reason-report.mjs'
import { reasonBanks } from '../scripts/reason-corpus.mjs'

test('three new local-model banks pass overlap, disjoint label and digest checks', () => {
  const banks = reasonBanks()
  assert.equal(banks.length, 3)
  for (const { needs } of banks) {
    assert.equal(needs.length, 300)
    assert.equal([...Map.groupBy(needs, n => n.text).values()].filter(g => g.length === 2).length, 50)
  }
})

test('comparison retains missing hits, invalid calls, multiple labels and negative paired intentions', () => {
  const row = { first: null, baseline: null, agree: null, llm: null, baseMs: 1, expected: [] }
  const metrics = report([
    { ...row, group: 'a', baseline: 1, first: 1, llm: 0, expected: [0, 2], ms: 10, retrieved: true, available: true },
    { ...row, group: 'a', first: 1, baseline: 1, ms: 2, reason: 'none' },
    { ...row, group: 'b', expected: [0] },
    { ...row, group: 'c', first: 1, ms: 5, reason: 'invalid', retrieved: true, expected: [2] }
  ])
  assert.equal(metrics.calls, 3)
  assert.equal(metrics.failures, 1)
  assert.equal(metrics.missing, 1)
  assert.equal(metrics.screenedOut, 1)
  assert.equal(metrics.fixed, 2)
  assert.equal(metrics.harmed, 0)
  assert.equal(metrics.baseline.fp, 2)
  assert.equal(metrics.llm.resolvedPairs, 1)
  assert.equal(metrics.llm.fn, 3)
  assert.equal(metrics.llm.f1, 0.4)
  assert.equal(metrics.agree.precision, null)
  assert.deepEqual(metrics.latencyMs, { median: 5, p95: 10 })
})
