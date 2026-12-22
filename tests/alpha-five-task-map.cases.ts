import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { checkTaskMap } from '../scripts/alpha-five-task-map.ts'
import { assessTask,taskMap } from '../src/objective/task-map.ts'
import { memoryEngine,standard,validateAssignment } from '../src/objective/engines.ts'
import { nextMemoryCheck,startStudy } from '../src/objective/memory-evolver.ts'
import { gemmaId,modelId } from '../src/qwen.ts'
import { contextTokens,thinkingTokens } from '../src/effort.ts'

test('Task map · every score reproduces from its matched historical cases, including zero and missing cells',async()=>{
  const rows=await checkTaskMap()
  assert.equal(rows.filter(r=>r.evidence).length,20)
  assert.deepEqual(new Set(rows.map(r=>r.level)),new Set([0,1,2,3,4,5]))
  assert.equal(assessTask('refusal',{...standard,memory:'gemma'}).score,0)
  assert.equal(assessTask('fit',standard).evidence?.scores.astra,undefined)
  assert.equal(assessTask('design',standard).status,'unknown')
  assert.equal(assessTask('single',standard).cleanGemma,'gemma')
  assert.equal(assessTask('link',standard).cleanGemma,undefined)
})

test('Task map · scores attach to a specific job and budget, never a higher effort or a provider route',()=>{
  assert.equal(gemmaId,'gemma-4-E4B-it-Q4_K_M')
  assert.equal(modelId,'Qwen3.5-4B-Q4_K_M')
  assert.equal(contextTokens,16384)
  assert.deepEqual(thinkingTokens,{off:0,medium:256,high:768})
  for(const memory of ['gemma','thinking','deliberate','qwen','rules',undefined] as const){
    const choices=memory?{...standard,memory}:standard
    const engine=memoryEngine(choices)
    for(const row of taskMap(choices)){
      if(row.route==='memory')assert.equal(row.selected,engine.name)
      if(row.route==='rules'||row.route==='owner')assert.equal(row.selected,undefined)
      if(row.selected==='deliberate'||row.selected==='rules')assert.equal(row.score,undefined)
    }
  }
  assert.equal(assessTask('single',standard).selected,'thinking')
  assert.equal(assessTask('single',{...standard,draft:'rules'}).status,'manual')
  assert.equal(assessTask('single',{...standard,memory:'qwen'}).status,'unknown')
  assert.equal(assessTask('refusal',{...standard,memory:'qwen'}).score,4)
  assert.throws(()=>validateAssignment({...standard,memory:'astra'} as unknown as typeof standard))
})

test('Task map · Evolver checks are advisory and cannot promote a trial or change authority',()=>{
  const s=startStudy(100)
  assert.match(nextMemoryCheck(s,standard),/Ranking/)
  s.context={minimum:0,engine:'example'}
  const before=structuredClone(s)
  assert.match(nextMemoryCheck(s,standard),/copied words/)
  assert.match(nextMemoryCheck(s,standard),/separate three-record test/)
  for(const memory of ['gemma','qwen','deliberate','rules'] as const)
    assert.doesNotMatch(nextMemoryCheck(s,{...standard,memory}),/three-record test/)
  assert.match(nextMemoryCheck(s,{...standard,memory:'deliberate'}),/lacks a matched reference/)
  assert.match(nextMemoryCheck(s,{...standard,memory:'gemma'}),/two records/)
  assert.deepEqual(s,before)
})
