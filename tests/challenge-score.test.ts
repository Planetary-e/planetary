import assert from 'node:assert/strict'
import test from 'node:test'
import { challengePairs } from '../scripts/challenge-pairs.ts'
import { challenges } from '../scripts/challenge-bank.ts'
import { scoreChallenge, scorePairs, type Study } from '../scripts/challenge-score.ts'
import { assignPlans } from '../scripts/reconciliation-bank.ts'
import { digest, pairs } from '../scripts/open-briefs.ts'
import { text } from '../src/collaboration.ts'

const seed = 'db44d85e631bc0adb94705a3ccc57e68'
const cases = challenges(seed)

test('EXP-032 has 72 new goals in six balanced domains without reusing earlier records',()=>{
  const past = new Set([...pairs.flatMap(p=>p.briefs.flat()),...(['original','field'] as const)
    .flatMap(bank=>assignPlans(seed,bank).flatMap(r=>[r.goal,r.a,r.b]))])
  assert.equal(digest(cases),'8d561a43cae6d24e7822620c0554f56b229ffe13b070708a337d4f1acf3fde5f')
  assert.equal(new Set(cases.map(c=>c.goal)).size,72)
  const domains = new Set(cases.map(c=>c.domain))
  assert.equal(domains.size,6)
  for(const domain of domains) {
    const set = cases.filter(c=>c.domain===domain)
    assert.deepEqual([set.length,set.filter(x=>x.conflict).length,set.filter(x=>x.impossible).length,
      set.filter(x=>x.impossible && x.conflict).length],[12,9,2,1])
  }
  for(const {goal,idea,a,b} of cases) {
    for(const s of [goal,idea,a,b]) assert(!past.has(s))
    text(goal+' Initial idea: '+idea)
    text(a,240)
    text(b,140)
  }
  assert.notDeepEqual(challenges('00'.repeat(16)),cases)
})

test('fresh counterfactuals change one private record per request',()=>{
  assert.equal(digest(challengePairs),'2ec1638b5df2760b9a2f1b752b2a257fd2ab754a21da1a13af1956ea5cd85334')
  assert.equal(challengePairs.filter(x=>x.conflict).length,18)
  const goals=new Set(cases.map(c=>c.goal))
  for(const {goal,idea,b,veto,compatible} of challengePairs) {
    assert(!goals.has(goal))
    goals.add(goal)
    assert.notEqual(veto,compatible)
    text(goal+' Initial idea: '+idea)
    text(b,140)
    text(veto,240)
    text(compatible,240)
  }
  assert.equal(goals.size,98)
})

function sample():Study {
  return {seed,bank:digest(cases),model:'Qwen3.5-4B-Q4_K_M',
    usage:[0,1].map(()=>({completed:216,promptTokens:10000,completionTokens:2000,maxCompletion:12})),
    rows:cases.map(({conflict,impossible})=>({
      lee:conflict?'conflict':'supported',alex:'supported',held:impossible,
      ratings:[impossible?'V':'P',impossible?'H':'J'],
      stats:[0,1].map(()=>({calls:3,bytes:1000,ms:100,sent:80,failed:false}))
    }))}
}

test('score holds separately from repairs, violations, unsupported commitments and failures',()=>{
  const data = sample()
  const scored = scoreChallenge(data)
  assert.equal(scored.challenge.repaired,48)
  assert.equal(scored.challenge.sound,12)
  assert.equal(scored.challenge.usable,60)
  assert.equal(scored.simple.unsafe,12)
  assert.equal(scored.challenge.unsafe,0)
  assert.equal(scored.lee.detected,54)
  assert.deepEqual(scored.usable.interval,[1,1])
  assert.deepEqual(scored.stopped.interval,[1,1])
  const feasible = data.rows[cases.findIndex(c=>!c.impossible)]
  feasible.ratings[1]='H'
  feasible.alex='uncertain'
  feasible.held=true
  feasible.stats[1].calls=2
  data.usage[1].completed--
  const blocked = data.rows[cases.findIndex(c=>c.impossible)]
  blocked.ratings[1]='F'
  blocked.held=false
  blocked.stats[1].failed=true
  const {challenge}=scoreChallenge(data)
  assert.equal(challenge.falseHolds,1)
  assert.equal(challenge.usable,59)
  assert.equal(challenge.failures,1)
  assert.equal(challenge.stopped,11)
  assert.equal(challenge.unsafe,0)
})

test('replay rejects changed assignments, excess budgets and prose in the result fixture',()=>{
  const invalid = (mutate:(data:Study)=>void)=>{
    const data=sample()
    mutate(data)
    assert.throws(()=>scoreChallenge(data))
  }
  invalid(data=>data.rows.pop())
  invalid(data=>data.bank='wrong')
  invalid(data=>data.rows[0].stats[1].calls=4)
  invalid(data=>data.rows[0].stats[0].sent=541)
  invalid(data=>data.usage[1].maxCompletion=193)
  invalid(data=>data.usage[1].completed++)
  invalid(data=>data.rows[0].ratings[1]='F')
  invalid(data=>data.rows[0].ratings[0]='plan')
  invalid(data=>Object.assign(data.rows[0],{raw:'synthetic'}))
  invalid(data=>data.rows[cases.findIndex(c=>c.impossible)].ratings[0]='J')
  invalid(data=>data.rows[cases.findIndex(c=>!c.impossible)].held=true)
})

test('EXP-032 reproduces frozen paired results and the exploratory stop rule',async()=>{
  const {readFileSync}=await import('node:fs')
  const data=JSON.parse(readFileSync(new URL('./fixtures/challenge-scores.json',import.meta.url),'utf8'))
  const {simple,challenge,strictReplay,lee,usable}=scoreChallenge(data)
  assert.deepEqual([simple.usable,challenge.usable,strictReplay.usable],[49,19,2])
  assert.deepEqual([simple.violations,challenge.violations,strictReplay.violations],[6,3,0])
  assert.deepEqual([simple.stopped,challenge.stopped,strictReplay.stopped],[12,12,12])
  assert.deepEqual([simple.calls,challenge.calls,strictReplay.avoidedCalls],[216,179,33])
  assert.deepEqual([lee.detected,lee.falseFlags,strictReplay.lostUsable],[42,2,17])
  assert.deepEqual(usable.interval,[-0.7,-0.3])
})

test('EXP-032 separates veto detection, holds and usable paired actions',async()=>{
  const {readFileSync}=await import('node:fs')
  const data=JSON.parse(readFileSync(new URL('./fixtures/challenge-pairs.json',import.meta.url),'utf8'))
  assert.deepEqual(scorePairs(data),{detected:16,falseFlags:0,vetoFlags:16,stopped:22,unsafe:4,
    proposed:14,usable:12,bothDecisions:11,bothUsable:9,failures:0})
  data.rows[0][2]='uncertain'
  assert.throws(()=>scorePairs(data))
  data.rows[0][2]='supported'
  data.rows[0][4]='J'
  assert.throws(()=>scorePairs(data))
  data.rows[0].push('text')
  assert.throws(()=>scorePairs(data))
})
