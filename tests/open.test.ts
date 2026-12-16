import test from 'node:test'
import assert from 'node:assert/strict'
import { assign, digest, pairs } from '../scripts/open-briefs.ts'
import { readFileSync } from 'node:fs'
import { diagnostics, grade, report, replay, reviewer, sensitivity, simulate, validate, type Observation } from '../scripts/open-score.ts'

const seed = 'af'.repeat(16)
function sample(ratings: string[]): Observation {
  return { ratings, stats: ratings.map((code,i) =>
    ({ calls:2, bytes:500, sent:i ? 100 : 0, ms:10, failed:code === 'F' })) }
}

test('open study keeps distinct briefs, observations and a fixed partition per pair', () => {
  const cases = assign(seed)
  assert.equal(pairs.length,6)
  assert.equal(cases.length,54)
  for (const field of ['a','b','goal'] as const) {
    assert.equal(new Set(cases.map(c => c[field])).size,54)
  }
  assert.equal(cases.filter(c => c.round < 3).length,18)
  assert.deepEqual(assign(seed),cases)
  assert.notDeepEqual(assign('bc'.repeat(16)),cases)
  for (const row of cases) {
    assert(row.a.length <= 240 && row.b.length <= 240)
    assert(!row.goal.includes(row.a) && !row.goal.includes(row.b))
  }
})

test('rubric separates violations, omissions, unresolved pairs and coherent use of both records', () => {
  for (const [code,n] of Object.entries({ V:0, F:0, '-':0, 'A+':2, B:1, 'D+':3, J:3, 'J+':4 })) {
    assert.equal(grade(code).points,n)
    assert.equal(grade(code).usable,code.startsWith('J'))
  }
  assert(grade('V').violation)
  assert(grade('F').failure)
  for (const code of ['V+','F+','4','','J++']) assert.throws(() => grade(code))
})

test('selection happens before review and uses only the chosen arm after calibration', () => {
  const practice = Array(3).fill(sample(['J','J','D']))
  const first = [sample(['V','-','-']),sample(['J','J','-'])]
  const second = [sample(['V','J+','J+']),sample(['-','J','J+'])]
  for (const future of [first,second]) {
    assert.deepEqual(replay(practice,future,'peer'),[0,1])
    assert.deepEqual(simulate(practice,future),[0,1])
  }
  const extended = [...second,sample(['J+','-','D'])]
  assert.deepEqual(replay(practice,extended,'peer').slice(0,2),[0,1])
})

test('a relationship history cannot be saved or applied without mutual agreement or past expiry', () => {
  const local = reviewer('pair')
  try {
    assert.throws(() => local.add(0,'J',false,2))
    for (let i=0; i<9; i++) local.add(i%3,'B+',true,2)
    assert.throws(() => local.scores(false,3))
    assert.equal(local.scores(true,3)[0].points,6)
    assert.throws(() => local.scores(true,86400002))
    assert.throws(() => local.scores(true,3))
  } finally { local.close() }
})

test('all ties produce zero differences and no evidence for correctly paired history', () => {
  const bank = assign(seed)
  const data = { seed, bank:digest(bank),rows:bank.map(() => sample(['J','J','J'])) }
  const summary = report(data)
  assert.equal(summary.cases,36)
  assert.equal(summary.evolving.points,108)
  assert.equal(summary.evolving.calls,72)
  assert.deepEqual(summary.comparisons.reverse.interval,[0,0])
  assert.equal(summary.permutations.n,720)
  assert.equal(summary.permutations.atLeastMatched,720)
  assert.throws(() => validate({ ...data, bank:'wrong' }))
  assert.throws(() => validate({ ...data, rows:data.rows.slice(1) }))
  data.rows[0].ratings[2] = 'F'
  assert.throws(() => validate(data))
})

test('EXP-026 reproduces the masked ratings, replay, and alternate reviewer without a model', () => {
  const data = JSON.parse(readFileSync(new URL('./fixtures/open-relationship-scores.json',import.meta.url),'utf8'))
  const primary = report(data)
  assert.equal(primary.cases,36)
  assert.equal(primary.evolving.points,114)
  assert.equal(primary.comparisons.independent.points,125)
  assert.equal(primary.comparisons.frozen.points,118)
  assert.deepEqual(primary.comparisons.independent.interval,[-0.5,-0.111])
  assert.equal(primary.permutations.atLeastMatched,560)
  assert.deepEqual(diagnostics(data,data.repeated).map(x => x.count),[0,11,18,8])
  const alternate = sensitivity(data,data.secondary)
  assert.equal(alternate.total,161)
  assert.equal(alternate.same,109)
  assert.equal(alternate.secondary.evolving.points,120)
  assert.equal(alternate.primaryPathSecondaryRatings.points,109)
})
