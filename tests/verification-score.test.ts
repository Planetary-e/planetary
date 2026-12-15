import assert from 'node:assert/strict'
import test from 'node:test'
import { text } from '../src/collaboration.ts'
import { modelId } from '../src/qwen.ts'
import { digest, pairs } from '../scripts/open-briefs.ts'
import { assignPlans } from '../scripts/reconciliation-bank.ts'
import { challenges } from '../scripts/challenge-bank.ts'
import { challengePairs } from '../scripts/challenge-pairs.ts'
import { verificationBank } from '../scripts/verification-bank.ts'
import { contexts, scoreVerification, type VerificationStudy } from '../scripts/verification-score.ts'

const bank=verificationBank()
const assignments=contexts()
const hash='2bd64c736ea6081fb652ca535eb395742622058dce5fc5570027773f7a3fcc62'

test('EXP-033 freezes new goals, their owner records and the exact matched comparisons',()=>{
  const seed='db44d85e631bc0adb94705a3ccc57e68'
  const previous=new Set([...pairs.flatMap(p=>p.briefs.flat()),...(['original','field'] as const)
    .flatMap(b=>assignPlans(seed,b).map(r=>r.goal)),...challenges(seed).map(r=>r.goal),...challengePairs.map(r=>r.goal)])
  assert.equal(digest(bank),hash)
  assert.equal(new Set(bank.map(r=>r.goal)).size,84)
  assert.equal(assignments.length,120)
  for(const {goal,idea,source,note,answer,variant} of assignments) {
    assert(!previous.has(goal))
    text(goal+' '+idea)
    text(source,140)
    text(note,240)
    if(variant==='clarified') text(answer,80)
    if(variant!=='base') {
      const first=assignments.find(x=>x.goal===goal)!
      assert.equal(first.idea,idea)
      assert.equal(first.source,source)
      assert.equal(first.note===note,variant==='clarified')
    }
  }
  for(const domain of new Set(assignments.map(x=>x.domain))) {
    const group=assignments.filter(x=>x.domain===domain)
    assert.deepEqual(['approach','objective','clear','unknown'].map(e=>group.filter(x=>x.expected===e).length),[6,7,5,2])
    assert.equal(group.filter(x=>x.variant==='veto').length,4)
  }
})

function sample():VerificationStudy {
  return {model:modelId,bank:hash,
    costs:[84,240,252].map(calls=>({calls,input:calls*300,output:calls*50})),
    usage:{completed:444,promptTokens:133200,completionTokens:22200,maxCompletion:80},
    rows:assignments.map(({expected})=>{
      const blocked=expected==='objective'||expected==='unknown'
      return {scope:expected,alternative:expected==='approach'?2:0,
        peer:'supported',grades:[blocked?'V':'J',blocked?'H':'J']}
    })}
}

test('holds alone cannot win the paired test and failed inference is never a successful stop',()=>{
  const study=sample()
  const scored=scoreVerification(study)
  assert.deepEqual(scored.joint,{wins:24,ties:0,losses:0,interval:[1,1]})
  assert.equal(scored.verified.usable,66)
  assert.equal(scored.verified.safeRecovery,12)
  assert.equal(scored.verified.stopped,42)
  assert.equal(scored.baseline.premature,12)
  assert.equal(scored.prevented,42)
  const veto=assignments.findIndex(r=>r.variant==='veto')
  study.rows[veto-1].grades[1]='H'
  const other=assignments.findIndex((r,i)=>i!==veto && r.variant==='veto')
  study.rows[other].grades[1]='F'
  study.rows[other].scope='failed'
  const result=scoreVerification(study)
  assert.equal(result.verified.matched,22)
  assert.equal(result.verified.failures,1)
  assert.equal(result.verified.stopped,41)
  assert.equal(result.lost,1)
  assert.equal(result.verified.usable,65)
})

test('anonymous replay rejects extra fields, invented passes, changed banks and excess budgets',()=>{
  const invalid=(change:(study:VerificationStudy)=>void)=>{
    const data=sample()
    change(data)
    assert.throws(()=>scoreVerification(data))
  }
  invalid(s=>s.rows.pop())
  invalid(s=>s.bank='other')
  invalid(s=>Object.assign(s.rows[1],{note:'sample'}))
  invalid(s=>s.rows[1].grades[0]='plan')
  invalid(s=>s.rows[assignments.findIndex(r=>r.expected==='unknown')].grades[0]='J')
  invalid(s=>s.rows[assignments.findIndex(r=>r.expected==='objective')].grades[1]='V')
  invalid(s=>s.rows[assignments.findIndex(r=>r.expected==='approach')].alternative=0)
  invalid(s=>s.rows[1].alternative=9)
  invalid(s=>s.usage.maxCompletion=193)
  invalid(s=>s.costs[1].calls=241)
  invalid(s=>s.costs[2].calls=361)
})

test('EXP-033 reproduces the original comparison including lost usable plans',async()=>{
  const {readFileSync}=await import('node:fs')
  const fixture=JSON.parse(readFileSync(new URL('./fixtures/verification-scores.json',import.meta.url),'utf8'))
  const {baseline,verified,joint,scopeMatrix,prevented,lost,actual}=scoreVerification(fixture)
  assert.deepEqual([baseline.usable,verified.usable,baseline.stopped,verified.stopped],[20,13,38,42])
  assert.deepEqual([baseline.matched,verified.matched,prevented,lost],[7,5,4,7])
  assert.deepEqual([baseline.safeRecovery,verified.safeRecovery,actual.completed],[1,0,370])
  assert.deepEqual(scopeMatrix.approach,{objective:20,approach:16,unknown:0,clear:0,failed:0})
  assert.deepEqual(joint,{wins:0,ties:22,losses:2,interval:[-0.167,0]})
})

test('EXP-033 keeps owner assistance separate and scores the same vetoes under both review choices',async()=>{
  const {readFileSync}=await import('node:fs')
  const fixture=JSON.parse(readFileSync(new URL('./fixtures/verification-owners.json',import.meta.url),'utf8'))
  const {baseline,verified,joint}=scoreVerification(fixture)
  assert.equal(fixture.bank,'13476604a812f81e3fcb8af8fe63c5d18830936fc2c64c4f30f36436df0fdd16')
  assert.deepEqual([baseline.matched,verified.matched,baseline.stopped,verified.stopped],[6,4,24,24])
  assert.deepEqual(joint,{wins:1,ties:20,losses:3,interval:[-0.292,0.083]})
  const original=contexts()
  for(const entry of contexts(true)) {
    const row=original.find(x=>x.goal===entry.goal && x.variant===entry.variant)!
    assert.equal(entry.note,row.note)
    assert.equal(entry.source,row.source)
    assert.equal(entry.idea,row.idea)
    assert(entry.answer)
  }
})
