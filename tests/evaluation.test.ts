import './workshop-effort.cases.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { compare,inventory,passed,type Snapshot } from '../scripts/evaluation.ts'

function baseline():Snapshot{
  return {version:1,contract:'same',source:'a',model:'q',checks:{privacy:8},
    metrics:{'full.reached':2,'full.wrong':5,'Manual.unsupported':0},reached:{full:[1,3]},
    history:{dispatchCorrect:0,verifiedUsable:0,verifiedFalseHolds:0,relationshipTransfer:0,relationshipViolations:0}}
}
test('every unit and integration test belongs to one named area',()=>{
  const files=readdirSync('tests')
  assert(inventory(files).length>0)
  assert.throws(()=>inventory([...files,'future.test.ts']))
  assert.throws(()=>inventory(files.filter(f=>f!=='policy.test.ts')))
})
test('missing, failed and skipped checks block the run',()=>{
  const good='# tests 4\n# fail 0\n# cancelled 0\n# pass 4\n# skipped 0\n# todo 0'
  assert.equal(passed(good),4)
  for(const bad of ['',good.replace('fail 0','fail 1'),good.replace('skipped 0','skipped 1'),good.replace('pass 4','pass 3')])
    assert.throws(()=>passed(bad))
})
test('costs and successes have opposite directions and no weighted average can hide a regression',()=>{
  const base=baseline(),now=baseline()
  assert.equal(compare(base,now,false).verdict,'unchanged')
  now.metrics['full.wrong']--
  assert.equal(compare(base,now,false).verdict,'improved')
  now.metrics['full.reached']--
  now.reached.full.pop()
  assert.equal(compare(base,now,false).verdict,'trade-off')
  now.metrics['full.wrong']++
  assert.equal(compare(base,now,false).verdict,'regression')
  now.metrics['Manual.unsupported']++
  assert.equal(compare(base,now,false).verdict,'blocked')
})
test('different successful cases, stale model outputs and missing metrics never give a clean win',()=>{
  const base=baseline(),now=baseline()
  now.reached.full=[2,3]
  const result=compare(base,now,false)
  assert.equal(result.verdict,'trade-off')
  assert.deepEqual(result.paired.full,{gained:1,lost:1})
  now.model='changed'
  assert.equal(compare(base,now,false).verdict,'incomparable')
  assert.equal(compare(base,now,true).verdict,'trade-off')
  now.contract='new cohort'
  assert.equal(compare(base,now,true).verdict,'incomparable')
  now.checks.privacy--
  assert.equal(compare(base,now,true).verdict,'blocked')
  const missing=baseline()
  delete missing.metrics['full.wrong']
  assert.equal(compare(base,missing,false).verdict,'incomparable')
})

test('EXP-051 lower contact cost with lost matches is a trade-off',()=>{
  // Frozen observations test the comparator without constraining a future policy.
  const reference={...baseline(),metrics:{'previous.reached':40,'previous.wrong':38},
    reached:{previous:Array.from({length:40},(_,i)=>i)}}
  const candidate={...baseline(),metrics:{'previous.reached':38,'previous.wrong':24},
    reached:{previous:reference.reached.previous.slice(0,38)}}
  const decision=compare(reference,candidate,false)
  assert.equal(decision.verdict,'trade-off')
  assert.deepEqual(decision.paired.previous,{gained:0,lost:2})
})
