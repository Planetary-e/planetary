import {test} from 'node:test'
import assert from 'node:assert/strict'
import {training} from '../scripts/nine-evolver.ts'
import {empty,inspect,adopt,recall,forget,compare,share} from '../src/nine/experience.ts'
import {observe,design,guidance,assess} from '../src/nine/evolver.ts'

const model='example',now=10
const proposal={scope:'Negotiation',reason:'Too many contacts',method:'Check whether a question is needed.'}
test('Evolver uses authorized receipt counts only, and the same observations cannot repeatedly spend',async()=>{
  const state=empty()
  const records=training()
  assert.deepEqual(records.map(e=>e.receipt.requests),[5,6,6,6])
  assert.deepEqual(records.map(e=>e.receipt.afterAgreement),[0,0,2,1])
  for(const entry of records)observe(state,{...entry,now,until:100,approved:true})
  const result=await design(state,now,model,async job=>{
    assert.equal(job.stage,'evolve')
    assert.deepEqual((job.input as {experience:unknown}).experience,records.map(r=>r.receipt))
    return proposal
  })
  assert.ok(result)
  assert.equal(await design(state,now,model,async()=>assert.fail()),undefined)
  assert.equal(guidance(state,now,model),undefined)
  assert.equal(guidance(state,now,model,result.version)?.method,proposal.method)
  assert.throws(()=>guidance(state,now,'other-model',result.version))
  assert.throws(()=>adopt(state,{version:result.version,model,now,approved:true,proposal}))
})
