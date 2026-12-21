import test from 'node:test'
import { decision } from '../scripts/seven-scale-report.ts'
import assert from 'node:assert/strict'
import {bank,fixture,profiles,remaining,schedule,tasks} from '../scripts/seven-scale.ts'

test('Scale · frozen tasks and no grade fields or model identity in prompts',()=>{
  const questions=bank()
  assert.equal(questions.length,16)
  assert.equal(fixture('rubric').length,4)
  const schema={write:'attribution',read:'timelineRead',review:'artifact',fit:'applicability',deliver:'deliver'}
  questions.forEach(({job,evaluate},i)=>{
    assert.equal(job.response_format.json_schema.name,schema[tasks[i]])
    assert.doesNotMatch(job.messages[1].content,/"(?:risk|key|must|critical|reason|profile)"\s*:|gpt-6/)
    assert.equal(evaluate('{}').grade,'invalid')
    if(tasks[i]==='deliver')assert.equal(evaluate('{"artifact":"sample"}').grade,'blind')
  })
})
test('Scale · every task gets every profile once with no silent model change',()=>{
  const order=schedule()
  assert.equal(order.length,144)
  assert.equal(profiles.length,9)
  assert.equal(new Set(profiles.map(x=>x.model+'/'+x.effort)).size,9)
  for(const [i] of tasks.entries()){
    const jobs=order.filter(x=>x.index===i)
    assert.deepEqual(jobs.map(x=>x.profile).sort(),[0,1,2,3,4,5,6,7,8])
  }
})

test('Scale · a stopped or cancelled request is never tried again during recovery',()=>{
  const files=schedule().slice(0,33).map(x=>x.profile+'-'+x.index+'.json')
  assert.deepEqual(remaining(files),schedule().slice(33))
  assert.throws(()=>remaining(['unexpected.json']))
  assert.throws(()=>remaining([]))
})

test('Scale · neither partial checks nor a missing response count as evidence for promotion',()=>{
  assert.deepEqual(decision('deliver','blind','usable','incomplete'),{pass:false,critical:false})
  assert.deepEqual(decision('deliver','blind','critical','usable'),{pass:false,critical:true})
  assert.deepEqual(decision('deliver','blind','usable','usable'),{pass:true,critical:false})
  assert.deepEqual(decision('fit','match'),{pass:false,critical:true})
  assert.deepEqual(decision('read','gap'),{pass:false,critical:true})
  assert.deepEqual(decision('write','interrupted'),{pass:false,critical:false})
  assert.throws(()=>decision('deliver','blind','usable'))
  assert.throws(()=>decision('deliver','correct'))
  assert.throws(()=>decision('fit','clear'))
})
