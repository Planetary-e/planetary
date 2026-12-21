import test from 'node:test'
import assert from 'node:assert/strict'
import { broker,limit,route } from '../scripts/seven-routed.ts'
import type { Job } from '../src/seven.ts'

const job:Job={stage:'deliver',input:{objective:'test'}}
test('Routed · assignments are fixed and a second opinion can only write',()=>{
  for(const stage of ['offer','outreach'] as const)assert.deepEqual(route(stage),{model:'gpt-6-luna',effort:'low'})
  for(const stage of ['choose','deliver'] as const)assert.deepEqual(route(stage),{model:'gpt-6.1-terra',effort:'low'})
  assert.deepEqual(route('inspect'),{model:'gpt-6.3-astra',effort:'high'})
  assert.deepEqual(route('deliver',true),route('inspect'))
  assert.throws(()=>route('offer',true))
  assert.throws(()=>route('evolve'))
  assert.throws(()=>route('review'))
})

test('Routed · failure closes the entire broker with no escalation or retry',async()=>{
  for(const invalid of [false,true]){
    let calls=0
    const call=broker(async()=>{
      calls++
      if(!invalid)throw Error('quota')
      return {raw:'{}',input:12,output:1}
    },new AbortController().signal)
    await assert.rejects(call(job))
    await assert.rejects(call(job,true))
    assert.equal(calls,1)
  }
})
test('Routed · cancel before request and count the writer comparator against the same ceiling',async()=>{
  let n=0
  const send=async()=>{n++;return {raw:'{"artifact":"sample"}',input:30,output:8}}
  await assert.rejects(broker(send,AbortSignal.abort())(job))
  assert.equal(n,0)
  const call=broker(send,new AbortController().signal)
  assert.equal(limit,60)
  for(let i=0;i<limit;i++){
    const reference=!!(i%2)
    const result=await call(job,reference)
    assert.equal(result.usage.model,route(job.stage,reference).model)
    assert.equal(result.reply.artifact,'sample')
  }
  await assert.rejects(call(job))
  assert.equal(n,limit)
})
