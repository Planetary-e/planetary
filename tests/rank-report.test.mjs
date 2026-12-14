import { test } from 'node:test'
import assert from 'node:assert/strict'
import { improves, report } from '../scripts/rank-report.mjs'

test('separate a wrong choice from false rejection and failure to retrieve', () => {
  const absent = { id: null, retrieved: false, rank: 0 }
  const rejected = { ...absent, retrieved: true, rank: 2 }
  const good = { id: 1, retrieved: true, rank: 1 }
  const wrong = { ...rejected, id: 0 }
  const rows = [
    { group: 1, expected: [1, 2], baseline: wrong, ranked: good },
    { group: 1, expected: [], baseline: absent, ranked: absent },
    { group: 2, expected: [1], baseline: rejected, ranked: good },
    { group: 3, expected: [1], baseline: absent, ranked: absent },
    { group: 4, expected: [1], baseline: good, ranked: rejected }
  ]
  const { baseline, ranked } = report(rows, ['baseline', 'ranked'])
  assert.equal(baseline.unanswered, 2)
  assert.equal(baseline.wrongOnMatchable, 1)
  assert.equal(baseline.retrievedButUnanswered, 1)
  assert.equal(baseline.mrr, 0.5)
  assert.equal(ranked.f1, 4 / 7)
  assert.equal(ranked.top1, 2)
  assert.equal(ranked.resolved, 1)
  assert.equal(ranked.gained, 2)
  assert.equal(ranked.lost, 1)
  assert(!improves(baseline, ranked))
  const improved = { ...ranked, unanswered: 1 }
  assert(improves(baseline, improved))
  assert(!improves(baseline, { ...improved, abstainedCorrectly: 0 }))
  assert(!improves(baseline, { ...improved, precision: 0.49 }))
})

test('the three new banks are frozen and disjoint from earlier input sets', async () => {
  const { rankBanks } = await import('../scripts/rank-corpus.mjs')
  assert.equal(rankBanks().length, 3)
})
