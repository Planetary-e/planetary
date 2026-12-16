import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { startStudyCandidate } from '../src/qwen.ts'
import { contrast,summary,type Study } from '../scripts/field-score.ts'
import { hash } from '../scripts/working-bank.ts'
import { pairedEffort,matched } from '../scripts/field-matched.ts'

const record=(grades:string)=>({grades,calls:24,input:100,output:100,ms:1000,bytes:0})
test('paired scoring requires actual success, counts excluded cases separately and rejects malformed records',()=>{
  const grades='B'.repeat(18)+'S'.repeat(6)
  const score=(marks:string)=>summary({hash,results:{example:record(marks)}})[0]
  assert.equal(score(grades).paired,6)
  assert.equal(score('V'+grades.slice(1)).paired,5)
  assert.equal(score('H'.repeat(24)).paired,0)
  assert.equal(score('F'.repeat(24)).stops,0)
  assert.equal(score('F'.repeat(24)).failed,24)
  assert.equal(score('B'+'-'.repeat(23)).attempts,1)
  assert.equal(score('B'+'-'.repeat(23)).withdrawals,0)
  assert.deepEqual(contrast(record(grades),record('V'.repeat(24))),{gains:12,losses:0,ties:0})
  assert.throws(()=>score(grades.slice(1)))
  assert.throws(()=>score('B'.repeat(24)))
  assert.throws(()=>summary({hash:'unrecognized',results:{example:record(grades)}}))
})
test('the offline study rejects custom paths, alternate endpoints and unknown names',()=>{
  for(const name of ['../test.gguf','toString','https://example.invalid','other','4b']){
    assert.throws(()=>startStudyCandidate(name,AbortSignal.timeout(100),{
      promptTokens:0,completionTokens:0,maxCompletion:0,completed:0
    }))
  }
  assert.throws(()=>startStudyCandidate('e4b',AbortSignal.timeout(100),{
    promptTokens:0,completionTokens:0,maxCompletion:0,completed:0
  },'auto' as 'high'))
})

test('paired effort uses all three briefs per relationship and distinguishes lost stops',()=>{
  const q=record('VJ'+'V'.repeat(16)+'SVVVVV')
  const h=record('JV'+'V'.repeat(16)+'VSVVVV')
  assert.deepEqual(pairedEffort(q,h),{gains:1,losses:1,stopGains:1,stopLosses:1,minNet15:-1,maxNet15:1})
  const run={...q,stats:{ms:1000,peakKiB:10,samples:1,grossWh:null}}
  const base={hash,results:{'4b-quick':run,'4b-high':run,'e2b-quick':run,'e4b-quick':run,'9b-quick':run}}
  const added={hash,results:{'e2b-high':run,'e4b-high':run,'9b-high':run}}
  assert.equal(matched(base,added).rows.length,8)
  for(const bad of [{calls:23},{grades:'-'+q.grades.slice(1)},{grades:'H'.repeat(24)},{output:24*960+1}]){
    assert.throws(()=>matched(base,{hash,results:{...added.results,'9b-high':{...run,...bad}}}))
  }
})

test('the recorded matched results exclude every incomplete arm and retain missing cases',()=>{
  const load=(name:string)=>JSON.parse(readFileSync(new URL('./fixtures/'+name+'.json',import.meta.url),'utf8'))
  const original=load('field-scores'),added=load('field-matched')
  const {rows,differences,results}=matched(original,added)
  assert.deepEqual(differences.map(r=>r.model),['4b','e2b','e4b'])
  assert.deepEqual(rows.filter(r=>r.attempts<24).map(r=>[r.arm,r.attempts,r.withdrawals]),
    [['9b-high',1,0],['9b4k-quick',2,1],['9b4k-high',1,0]])
  assert.deepEqual(differences.map(r=>r.gains-r.losses),[7,2,5])
  assert.equal(results['9b-quick'],original.results['9b-quick'])
  added.results['9b-high'].grades='V'+'-'.repeat(23)
  assert.throws(()=>matched(original,added))
})

test('the frozen comparison preserves the original 24 decisions and records only attempted trials',()=>{
  const load=(name:string)=>JSON.parse(readFileSync(new URL('./fixtures/'+name+'.json',import.meta.url),'utf8'))
  const data:Study=load('field-scores')
  const prior=load('working-scores')
  assert.equal(prior.hash,data.hash)
  const scores=summary(data)
  const runs=data.results
  for(const key of ['grades','input','output','calls'] as const){
    assert.equal(runs['4b-quick'][key],prior.results.pooled[key])
  }
  for(const row of scores){
    assert.equal(row.failed,0)
    if(row.arm==='inkling-medium'){
      assert.equal(row.attempts,1)
      assert.equal(row.withdrawals,0)
    }else{
      assert.equal(row.feasible,18)
      assert.equal(row.withdrawals,6)
    }
  }
  for(const arm of ['4b-quick','4b-high','e2b-quick','e4b-quick','9b-quick']){
    assert.equal(runs[arm].calls,24)
    assert.ok(runs[arm].stats?.samples)
  }
  assert.ok(runs['4b-high'].output>24*192)
  const holds=(s:string)=>s.replace(/[^H]/g,'.')
  for(const arm of ['cold','fixed','evolving']){
    assert.equal(holds(runs[arm].grades),holds(runs.cold.grades))
    assert.equal(runs[arm].bytes,runs.cold.bytes)
    assert.equal(runs[arm].calls,53)
  }
  for(const arm of ['fixed','evolving']){
    const high=runs['high-'+arm]
    assert.equal(holds(high.grades),holds(prior.results[arm].grades))
    assert.equal(high.bytes,prior.results[arm].bytes)
    assert.equal(high.calls,prior.results[arm].calls)
  }
})
