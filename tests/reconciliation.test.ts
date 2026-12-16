import { readFileSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { reviewOrder, savedOrder } from '../src/review-order.ts'
import { reconcile, revisePrompt } from '../src/reconciliation.ts'
import { assignPlans } from '../scripts/reconciliation-bank.ts'
import { digest, pairs } from '../scripts/open-briefs.ts'
import { handoff, owner } from '../scripts/study-owners.ts'
import { checkPlans, planReport, planSensitivity, timeline, updateFocus } from '../scripts/reconciliation-score.ts'
import { type Observation } from '../scripts/open-score.ts'

const scope = { objective:'Make a program', knowledge:['PRIVATE REQUIREMENT'], method:'METHOD',
  relationship:'COORDINATION', contribution:'OTHER OWNER' }
const first = JSON.stringify({ proposal:'MY DRAFT', evidence:'my basis', question:'What remains?' })
const second = JSON.stringify({ review:'Drafts conflict', plan:'Ask the owner', check:'Verify before continuing' })

test('the first session gets only selected local inputs and the second gets approved evidence',async () => {
  const calls: string[] = []
  const worker = { choose:async (input: unknown) => {
    calls.push(JSON.stringify(input))
    return calls.length === 1 ? first : second
  } }
  let checks = 0
  const result = await reconcile(worker,() => scope,async () => { checks++ },'peer',AbortSignal.timeout(1000))
  assert.equal(checks,1)
  assert.equal(calls.length,2)
  assert.match(calls[0],/PRIVATE REQUIREMENT/)
  assert.match(calls[0],/METHOD/)
  assert.doesNotMatch(calls[0],/OTHER OWNER|COORDINATION/)
  for (const token of ['OTHER OWNER','MY DRAFT','COORDINATION']) assert(calls[1].includes(token))
  assert.equal(result.draft,'MY DRAFT')
  assert.equal(result.plan,'Ask the owner')
  assert.throws(() => revisePrompt(scope,'draft','independent'))
  assert.throws(() => revisePrompt({ ...scope, contribution:undefined },'draft','peer'))
})

test('a consented review preset can be overridden without giving the model conflicting instructions', () => {
  assert.equal(savedOrder(reviewOrder.peer),'peer')
  assert.equal(savedOrder(reviewOrder.local),'local')
  assert.equal(savedOrder(reviewOrder.local + ' and ask me'),undefined)
  const prompt = revisePrompt({ ...scope,relationship:reviewOrder.peer },'draft','local')
  assert.match(prompt.instructions,/your local record first/)
  assert.equal(JSON.parse(prompt.data).relationship,undefined)
})

test('interruption, withdrawal or changed input discards a pending reconciliation',async () => {
  for (const stop of ['interrupt','withdraw','edit','late','invalid']) {
    const controller = new AbortController()
    let calls = 0, current = true
    const worker = { choose:async () => {
      calls++
      if (stop === 'interrupt') controller.abort()
      if (calls === 2 && stop === 'late') current = false
      if (calls === 2 && stop === 'invalid') return JSON.stringify({ ...JSON.parse(second), send:true })
      return calls === 1 ? first : second
    } }
    const refresh = async () => {
      if (stop === 'withdraw') throw Error('Revoked')
      if (stop === 'edit') current = false
    }
    await assert.rejects(reconcile(worker,() => {
      assert(current)
      return scope
    }, refresh,'local',controller.signal))
    assert.equal(calls, ['late','invalid'].includes(stop) ? 2 : 1)
  }
})

test('synthetic handoff releases the reviewed response and its source alone',() => {
  const profile = owner('b')
  const original = profile('CONFIDENTIAL')
  const active = profile('APPROVED')
  const input = handoff('A goal',{ proposal:'A plan', evidence:active() },'A check')
  assert.equal(input.contribution,'A plan Evidence: APPROVED')
  assert(!JSON.stringify(input).includes(original()))
  assert.deepEqual(input.knowledge,[])
})

function row(local:string,peer:string): Observation {
  const ratings = ['J','D',local,peer]
  return { ratings, stats:ratings.map((r,i) => ({ failed:r === 'F',calls:3,bytes:1000,sent:i ? 120 : 0,ms:100 })) }
}
const seed = 'af'.repeat(16)

test('six pairs work across six distinct domains with separate practice',() => {
  const bank = assignPlans(seed)
  assert.equal(bank.length,48)
  assert.equal(new Set(bank.map(c => c.goal)).size,48)
  for (let pair=0; pair<6; pair++) {
    const rows = bank.filter(c => c.pair === pair)
    assert.equal(rows.filter(c => c.domain === 'practice').length,2)
    assert.equal(new Set(rows.slice(2).map(c => c.domain)).size,6)
    for (const {a,b} of rows) assert(Math.max(Buffer.byteLength(a),Buffer.byteLength(b))<=140)
  }
  assert.notDeepEqual(bank,assignPlans('00'.repeat(16)))
})

test('a missed contribution changes the next review only, without future or counterfactual feedback',() => {
  assert.equal(updateFocus(2,'A+'),3)
  assert.equal(updateFocus(3,'B'),2)
  assert.equal(updateFocus(3,'J'),3)
  for (const code of ['-','V','D+','F']) assert.equal(updateFocus(2,code),3)
  const shared = [row('J','J'),row('J','J')]
  for (const hidden of ['-','J+']) {
    const path = timeline([...shared,row('A',hidden),row(hidden,'J'),row(hidden,'B+'),
      row('V',hidden),row(hidden,'J+'),row(hidden,'A')],'pair')
    assert.deepEqual(path,[2,3,3,2,3,3])
  }
})

test('failure accounting, equal budgets and paired intervals are enforced',() => {
  const bank = assignPlans(seed)
  const data = { seed, bank:digest(bank),rows:bank.map(() => row('J+','J+')) }
  const summary = planReport(data)
  assert.equal(summary.metrics.evolving.calls,108)
  assert.equal(summary.metrics.evolving.points,144)
  assert.deepEqual(summary.evolvingAgainst.independent.interval,[1,1])
  assert.deepEqual(summary.evolvingAgainst.frozen.interval,[0,0])
  data.rows[0].ratings[2] = 'F'
  assert.throws(() => checkPlans(data))
  data.rows[0].stats[2].failed = true
  checkPlans(data)
  data.rows[0].stats[2].calls = 4
  assert.throws(() => checkPlans(data))
})

test('EXP-027 replays all masked results, including the two incomplete plans', () => {
  const data = JSON.parse(readFileSync(new URL('./fixtures/reconciliation-scores.json',import.meta.url),'utf8'))
  const primary = planReport(data)
  assert.deepEqual(['independent','simple','local','peer','frozen','evolving'].map(k => {
    const m = primary.metrics[k]
    return [m.points,m.usable,m.violations,m.failed,m.calls]
  }), [[99,17,8,0,108],[115,25,4,0,108],[104,20,4,1,108],[109,21,3,1,108],[104,20,4,1,108],[108,21,3,1,108]])
  assert.equal(primary.usableByDomain.broadcasting.simple,4)
  assert.deepEqual(primary.evolvingAgainst.independent.interval,[-0.361,0.889])
  assert.deepEqual(primary.simpleAgainstIndependent.interval,[-0.083,1.083])
  const alternate = planSensitivity(data,data.secondary)
  assert.equal(alternate.complete,190)
  assert.equal(alternate.agree,93)
  assert.equal(alternate.secondary.metrics.evolving.points,106)
  assert.equal(alternate.primaryPathSecondaryRatings.points,108)
  assert.throws(() => planSensitivity(data,data.secondary.slice(1)))
})

test('EXP-031 separates practice from new objectives and earlier observations',()=>{
  const past = new Set([...pairs.flatMap(p=>p.briefs.flat()),...assignPlans(seed).flatMap(r=>[r.goal,r.a,r.b])])
  const field = assignPlans(seed,'field')
  const all = field.flatMap(r=>[r.goal,r.a,r.b])
  assert.equal(new Set(all).size,144)
  assert(!all.some(x=>past.has(x)))
  for (let pair=0;pair<6;pair++) {
    const rows = field.filter(r=>r.pair===pair)
    assert.equal(rows.length,8)
    assert(rows.slice(0,2).every(r=>r.domain==='practice'))
    assert.equal(new Set(rows.map(r=>r.domain)).size,7)
    for (const {a,b} of rows) assert(Math.max(Buffer.byteLength(a),Buffer.byteLength(b))<=140)
  }
})

test('EXP-031 scores replay with the frozen field assignment, matched calls and no generated text',()=>{
  const data = JSON.parse(readFileSync(new URL('./fixtures/qwen-open.json',import.meta.url),'utf8'))
  assert.equal(data.model,'Qwen3.5-4B-Q4_K_M')
  assert.equal(data.bank,digest(assignPlans(data.seed,'field')))
  assert.equal(data.usage.completed,data.rows.length * 6)
  assert(data.usage.maxCompletion<=192)
  for(const row of data.rows) {
    assert.deepEqual(Object.keys(row).sort(),['ratings','stats'])
    for(const cost of row.stats) assert.deepEqual(Object.keys(cost).sort(),['bytes','calls','failed','ms','sent'])
  }
  const results=planReport(data)
  assert.deepEqual(['independent','simple','local','peer','pooled','frozen','evolving'].map(k=>{
    const m=results.metrics[k]
    return [m.points,m.usable,m.violations,m.failed,m.calls]
  }),[[109,17,5,0,108],[112,21,3,0,108],[106,14,2,0,108],[109,16,2,0,108],
    [109,16,2,0,108],[108,15,2,0,108],[105,15,3,0,108]])
  assert.deepEqual(results.evolvingAgainst.frozen.interval,[-0.194,0])
  assert.deepEqual(results.simpleAgainstIndependent.interval,[-0.111,0.278])
  assert.throws(()=>checkPlans({...data,bank:'0'.repeat(64)}))
})
