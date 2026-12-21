import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { verifyBank } from '../scripts/alpha-five-verification.ts'
import { now } from '../scripts/alpha-five-memory-order.ts'
import { corroborate,type Finding } from '../src/objective/memory-reader.ts'
import { projectContext,withHeadings } from '../src/objective/memory-context.ts'
import { change,display,fresh,type Services } from '../src/objective/workspace.ts'
import type { ObjectiveAction } from '../src/objective/contract.ts'

const raw=(answer:string)=>JSON.stringify({answer,source:1,other:0,question:''})
const missing=JSON.stringify({answer:'',source:0,other:0,question:'Which amount?'})
async function fixture(){
  const control=new AbortController()
  const opened=await change({...fresh(now),notes:[]},{kind:'new',goal:'Plan the exhibit.',criterion:'Stay within budget.'},now,control.signal)
  const s=await change(opened,{kind:'record',text:'The limit is 24 euros.',topic:'Spending',heading:'Approved amount',
    source:'Private ledger',approved:true,category:'fact',attached:true,days:1,replace:''},now,control.signal)
  const v=display(s,now).current!,question='What is the limit?'
  const {snapshot}=withHeadings(projectContext(v.pool,question,v.id,'all'),v.availableHeadings)
  const cmd={kind:'lookup',topics:'headings',project:v.id,approved:true,broader:false,question,...snapshot} as const
  const run=(services:Services,command:ObjectiveAction={...cmd,verify:true})=>change(s,command,now,control.signal,services)
  return {run,cmd,control,s}
}

test('Memory verification · same approved data, separate instructions, one final observation and two metered calls',async()=>{
  const {run,cmd,s}=await fixture()
  const inputs:{data:string,instructions:string}[]=[],results:Finding[]=[]
  const services:Services={readMemory:async(job,_,__,config)=>{
    inputs.push(job as typeof inputs[number])
    assert.deepEqual(config,{effort:'medium',loop:false})
    return {raw:raw('24 euros'),input:53,output:12,ms:25}
  },onFinding:f=>results.push(f)}
  for(const patch of [{verify:false},{verify:1},{verify:'yes'},{verify:true,approved:false},
    {verify:true,context:['new text']},{verify:true,ids:[]},{verify:true,model:'astra'}])
    await assert.rejects(run(services,{...cmd,...patch} as ObjectiveAction))
  assert.equal(inputs.length,0)
  const next=await run(services)
  assert.equal(inputs.length,2)
  assert.notEqual(inputs[0].instructions,inputs[1].instructions)
  assert.equal(inputs[0].data,inputs[1].data)
  assert.deepEqual(JSON.parse(inputs[1].data),{question:cmd.question,sources:[{number:1,text:cmd.context[0]}]})
  assert.deepEqual(results,[{answer:'24 euros',ids:cmd.ids,checked:true}])
  assert.deepEqual(next.spent,{calls:2,input:106,output:24,ms:50})
  assert.deepEqual(next.notes,s.notes)
  assert.equal(display(next,now).finding,undefined)
  await run(services,cmd)
  assert.equal(inputs.length,3)
  assert.deepEqual(results[1],{answer:'24 euros',ids:cmd.ids})
})

test('Memory verification · suppress changed spans, citations and invalid or missing reconstructions',async()=>{
  const {run}=await fixture()
  for(const [a,b,hold] of [[raw('24 euros'),raw('24'),'unconfirmed'],[raw('24 euros'),missing,'unconfirmed'],
    [raw('24 euros'),'{}','unconfirmed'],[raw('24 euros'),raw('Approved amount'),'unconfirmed'],
    [missing,'','missing'],['invalid','','unsupported']]){
    const responses=[a,b],results:Finding[]=[]
    await run({readMemory:async()=>({raw:responses.shift()!,input:1,output:1,ms:1}),onFinding:f=>results.push(f)})
    assert.deepEqual(results,[{hold}])
    assert.equal(responses.length,b?0:1)
  }
  for(const ids of [['x'],['y','x'],['x','z']])
    assert.deepEqual(corroborate({answer:'24',ids:['x','y']},{answer:'24',ids}),{hold:'unconfirmed'})
})

test('Memory verification · cancellation, expiry or worker failure never falls back to the unchecked answer',async()=>{
  for(const failure of ['cancel','expiry','error']){
    for(const during of [1,2]){
      const {control,run}=await fixture()
      let calls=0,time=now,released=false
      await assert.rejects(run({clock:()=>time,onFinding:()=>{released=true},readMemory:async()=>{
        if(++calls===during){
          if(failure==='cancel')control.abort()
          else if(failure==='expiry')time+=120000
          else throw Error('offline')
        }
        return {raw:raw('24 euros'),input:2,output:1,ms:1}
      }}))
      assert.equal(calls,during)
      assert(!released)
    }
  }
})

test('Memory verification · pinned questions, valid citations and separate keys load offline',async()=>verifyBank())
