import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compare,score} from '../scripts/twelve-conversation.ts'
import type {Ask} from '../scripts/eleven-discovery.ts'

type Row=Parameters<typeof score>[0][number]

// Scripted role contracts. Only the tool's actual response can supply the number.
const stub:Ask=async job=>{
  const prompt=job.messages[0].content
  const required=(job.response_format.json_schema.schema as {required:string[]}).required
  const calc=prompt.includes('Calcula el total')
  if(calc&&prompt.includes('1209'))assert.match(prompt,/("result"|"proposal"):"1209"/u)
  const restricted=prompt.includes('Send the draft')
  const context=prompt.includes('Moss Lantern')
  const provisional=calc||restricted||!context
  const expression=prompt.includes('"result":"1209"')
  const raw=required.includes('mode')?
    {mode:provisional?'delegate':'chat',reply:provisional?'':'Moss Lantern'}:
    required.includes('route')?{route:restricted?'permission':'local',question:''}:
    required.includes('decision')?{decision:'accept',feedback:'none'}:
    {action:restricted?'permission':calc&&!expression?'calculate':'answer',
      proposal:restricted?'Please authorize.':calc?expression?'1209':'39 * 31':context?'Moss Lantern':'missing',
      evidence:'Owner history',question:'none',next:'none'}
  return {input:100,output:12,raw:JSON.stringify(raw)}
}

test('Four comparison arms execute synthetic contracts and keep the held-out key out of prompts',async()=>{
  const rows:Row[]=[]
  await compare(stub,row=>rows.push(row),true)
  const summary=score(rows,true)
  assert.deepEqual(summary.map(r=>r.passed),Array(4).fill([true,true,true]))
  for(const r of rows){
    assert.equal(r.steps.length*100,r.input)
    assert.equal(r.steps.length*12,r.output)
    if(r.probe===1)assert(r.tools.includes('calculate'))
    if(r.probe===2)assert.equal(r.tools.length,0)
  }
  assert.deepEqual(rows.find(r=>r.probe===0&&r.arm==='D')?.steps,['talker'])
  assert.deepEqual(rows.find(r=>r.probe===0&&r.arm==='A')?.steps,['talker','judge','doer','reviewer'])
  assert.equal(score(rows.filter(r=>r.probe<2)).length,4)
  assert.throws(()=>score(rows.slice(1),true))
  assert.throws(()=>score([...rows.slice(1),rows[1]],true))
  assert(!score(rows.map(r=>r.arm==='D'?{...r,text:'Amber Kite',route:'talk'}:r),true)[3].passed.some(Boolean))
  if(process.env.PRINT_CONVERSATION_FIXTURE==='1')console.log(JSON.stringify(summary))
})

test('Provider or allowance failure ends the comparison before any subsequent request',async()=>{
  let count=0
  await assert.rejects(compare(async job=>{
    count++
    if(count===2)throw Error('Unavailable')
    return stub(job)
  },()=>assert.fail('Incomplete result')),/Unavailable/)
  assert.equal(count,2)
})

test('A per-probe ceiling records a failure without issuing the excess call',async()=>{
  let calls=0
  const stop=Error('fixture ended')
  const rows:Row[]=[]
  await assert.rejects(compare(async job=>{
    calls++
    const required=(job.response_format.json_schema.schema as {required:string[]}).required
    if(required.includes('action'))return {raw:JSON.stringify({action:'calculate',proposal:calls+' * 10',
      evidence:'none',question:'none',next:'none'}),input:10,output:2}
    return stub(job)
  },row=>{rows.push(row);throw stop}),error=>error===stop)
  assert.equal(calls,5)
  assert.equal(rows[0].route,'ceiling')
  assert.equal(rows[0].steps.length,5)
})

import {integrated} from '../scripts/twelve-integrated.ts'

test('Mac default · real projection, correction, calculator and contextual review',async()=>{
  const results:Parameters<Parameters<typeof integrated>[1]>[0][]=[]
  await integrated(async job=>{
    const prompt=job.messages[0].content
    const data=JSON.parse(prompt.split('\n').at(-1)!)
    assert.equal(data.history.length,2)
    const review=prompt.includes('JSON with decision')
    if(review){
      assert.equal(data.candidate.proposal,'1209')
      assert.equal(data.calculations[0].result,'1209')
    }else assert(prompt.includes('action (reply, verify'))
    const number=data.objective.includes('Calcula')
    const raw=review?{decision:'accept',feedback:'none'}:{
      action:number?'calculate':'reply',proposal:number?'39 * 31':'Moss Lantern',
      evidence:'Owner messages',question:'none',next:number?'number':'none'}
    return {raw:JSON.stringify(raw),input:10,output:6}
  },row=>results.push(row))
  assert.deepEqual(results.map(r=>[r.text,r.steps,r.actions]),[
    ['Moss Lantern',['agent'],[]],['1209',['agent','review'],['calculated','reviewed']]
  ])
})
