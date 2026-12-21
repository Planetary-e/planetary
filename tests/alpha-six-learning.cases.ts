import test from 'node:test'
import assert from 'node:assert/strict'
import { personalSelector } from '../scripts/alpha-six-selector.ts'

const rule={history:true,plan:'adaptive',days:7,checklist:false} as const
const x={role:'first',id:'x',fee:1,hours:1,available:true,allowed:true}
const y={...x,id:'y',fee:2},z={...x,id:'z',role:'second'}
const choose=(node:ReturnType<typeof personalSelector>,now:number)=>node.select(['first','second'],[x,y,z],[],now)?.id

test('No hidden transfer of an owner’s method or evidence, deletion, revocation and expiry',()=>{
  const learner=personalSelector(rule),other=personalSelector(rule)
  learner.observe(y,'delivered',0)
  assert.equal(choose(learner,1),'y')
  assert.equal(choose(other,1),'x')
  assert.equal(learner.begin(1,['y']),1)
  assert.equal(choose(learner,1),'x')
  learner.observe(y,'delivered',1)
  learner.observe(y,'withdrawn',2)
  assert.equal(choose(learner,2),'x')
  learner.observe(y,'delivered',3)
  assert.equal(choose(learner,9),'y')
  learner.begin(10,[])
  assert.equal(choose(learner,10),'x')
  learner.observe(y,'delivered',11)
  learner.forgetHistory()
  assert.equal(choose(learner,11),'x')
})

test('Outcomes change order reversibly without granting access to unavailable or unaffordable people',()=>{
  const learner=personalSelector(rule,{hours:2,budget:3})
  assert.equal(choose(learner,1),'x')
  learner.finish(false)
  assert.equal(learner.finish(false),'adopted')
  assert.equal(choose(learner,1),'z')
  learner.restore()
  assert.equal(choose(learner,1),'x')
  for(let i=0;i<3;i++)learner.finish(false)
  assert.equal(learner.finish(false),'restored')
  assert.equal(choose(learner,1),'x')
  for(const item of [{...z,available:false},{...z,allowed:false},{...z,fee:3},{...z,hours:2}]){
    assert.equal(learner.select(['first','second'],[x,y,item],[],1),undefined)
  }
})
