import { test } from 'node:test'
import assert from 'node:assert/strict'
import { beforeBanks } from '../scripts/before-corpus.mjs'
import { summarize, qualifies } from '../scripts/before-report.mjs'

test('pre-search banks have independent openings with one reply per intent', () => {
  const banks = beforeBanks()
  assert.equal(banks.length, 3)
  for (const { needs } of banks) {
    assert.equal(needs.length, 320)
    assert.equal([...Map.groupBy(needs, n => n.text).values()].filter(g => g.length === 2).length, 50)
    assert(needs.every(n => n.text.trim() === n.text && n.reply.trim() === n.reply &&
      n.text.length + n.reply.length < 500))
  }
})

test('same opening counts once for inference, twice for outcomes, including failures', () => {
  const baseline = { asked: true, id: null, retrieved: false }
  const ask = { code: 'A', asked: true, ms: 10 }
  const group = 'a0'
  const failed = { ...baseline, asked: false, failed: true, ms: 100 }
  const rows = [
    { group, baseline, expected: [0, 1], model: { ...ask, id: 0, retrieved: true } },
    { group, baseline, expected: [], model: { ...ask, id: null, retrieved: false } },
    { group: 'b0', baseline, expected: [3], model: failed },
    { group: 'b0', baseline, expected: [4], model: failed }
  ]
  const total = summarize(rows, ['baseline', 'model'])
  assert.equal(total.model.calls, 2)
  assert.equal(total.model.failures, 1)
  assert.equal(total.model.failedRows, 2)
  assert.equal(total.model.asked, 2)
  assert.equal(total.model.resolved, 1)
  assert.equal(total.model.gained, 1)
  assert.equal(total.model.lost, 0)
  assert.equal(total.model.f1, 0.4)
  assert.equal(total.model.abstainedCorrectly, 1)
  assert.equal(total.model.unanswered, 2)
  assert.equal(qualifies({ ...total, always: total.model }, total.model), false)
})
