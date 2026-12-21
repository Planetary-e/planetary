import { readFileSync } from 'node:fs'
import { probes } from '../scripts/seven-context-bank.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { broker,limit,route,arms,untouchedSolo } from '../scripts/seven-routed.ts'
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

test('Routed · the solo continuation cannot repeat the interrupted comparator or reach a participant',()=>{
  const files=[0,1,2].flatMap(i=>arms.map(arm=>i+'-'+arm+'.json')).concat('3-routed-network.json')
  assert.deepEqual(untouchedSolo(files),[4,5])
  for(const other of [[],files.slice(1),[...files,'solo-started'],[...files,'3-astra-writer.json']])
    assert.throws(()=>untouchedSolo(other))
})

test('Routed · an anonymous usage entry for every stage, same coverage for each writer and no re-contact',()=>{
  const read=(suffix:string)=>{
    const [header,...lines]=readFileSync(new URL('../benchmarks/alpha-7-routed'+suffix+'.csv',import.meta.url),'utf8').trimEnd().split('\n')
    const keys=header.split(',')
    return lines.map(line=>{
      const fields=line.split(',')
      assert.equal(fields.length,keys.length)
      return Object.fromEntries(keys.map((k,i)=>[k,fields[i]]))
    })
  }
  const scores=read(''),usage=read('-usage')
  assert.equal(scores.length,12)
  assert(usage.length<=limit)
  assert.deepEqual(Object.keys(usage[0]),['probe','arm','stage','model','effort','input','output','ms'])
  for(const [i,{required}] of probes.entries()){
    const pair=scores.filter(row=>Number(row.probe)===i)
    assert.deepEqual(pair.map(r=>r.arm),arms)
    if(pair[1].failed==='0')assert.equal(pair[0].acquired,pair[1].acquired)
    for(const row of pair){
      const reference=row.arm==='astra-writer'
      const calls=usage.filter(u=>u.probe===row.probe&&u.arm===row.arm)
      if(row.failed==='1'){
        assert.equal(calls.length,0)
        assert.equal(row.second,'missing')
        assert.equal(row.usable,'0')
        continue
      }
      assert.equal(calls.length,+row.calls)
      assert.equal(calls.at(-1)?.stage,'deliver')
      assert.equal(calls.filter(c=>c.stage==='deliver').length,1)
      if(reference||!required.length)assert.equal(row.attempts,'0')
      if(reference)assert.equal(calls.length,1)
      else{
        assert.equal(calls.filter(c=>c.stage==='inspect').length,1)
        assert.equal(calls.filter(c=>c.stage==='offer').length,+row.attempts-Number(row.mail))
      }
      for(const call of calls){
        const {model,effort}=route(call.stage as Job['stage'],reference)
        assert.equal(call.model,model)
        assert.equal(call.effort,effort)
      }
      for(const k of ['input','output','ms']){
        assert.equal(calls.reduce((sum,c)=>sum+Number(c[k]),0),Number(row[k==='ms'?'inferMs':k]))
      }
    }
  }
  assert.equal(scores.reduce((sum,r)=>sum+Number(r.calls),0),usage.length)
})
