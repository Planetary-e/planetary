import test from 'node:test'
import assert from 'node:assert/strict'
import {bank,fixture,profiles,schedule,tasks} from '../scripts/seven-scale.ts'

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
