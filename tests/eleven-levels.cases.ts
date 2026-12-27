import test from 'node:test'
import assert from 'node:assert/strict'
import {calibratedFocus,method,type Strategy} from '../src/eight/strategy.ts'
import {calibration,compareOne,guidance,profiles} from '../scripts/eleven-levels.ts'
import type {Ask} from '../scripts/eleven-discovery.ts'

const profile={model:'fiction',effort:'high',method,trials:['one','two'].map(id=>({id,family:'edit' as const,passed:true}))}
const policy:Strategy={...profile,policy:'calibrated',profile}
const plain=(s:Strategy)=>calibratedFocus(s,'edit','A blue sky','Shorten this: A bright blue sky')

test('Only distinct passing practice in the selected family can remove optional scrutiny',()=>{
  assert.equal(plain(policy),undefined)
  for(const s of [{model:'other'},{effort:'low'},{profile:undefined},
    {profile:{...profile,method:'older'}},{profile:{...profile,trials:profile.trials.slice(0,1)}},
    {profile:{...profile,trials:profile.trials.map(t=>({...t,id:'duplicate'}))}},
    {profile:{...profile,trials:[...profile.trials,{...profile.trials[0],id:'three',passed:false}]}}]){
    assert.equal(plain({...policy,...s}),'scope')
  }
  assert.equal(calibratedFocus(policy,'compose','A blue sky','Write a caption.'),'scope')
  assert.equal(plain({...policy,profile:{...profile,trials:[]}}),'scope')
  assert.equal(plain(policy),undefined)
})

test('A successful profile cannot override higher-risk review or a pause',async()=>{
  for(const [text,request,focus] of [
    ['I sent it.','Shorten the message.','authority'],['Cost is 45.','Shorten the message.','arithmetic'],
    ['Maybe.','Check conflicting evidence.','evidence'],['One','Use exactly one word.','scope'],
    ['Uno','Corrijo el texto.','scope']]){
    assert.equal(calibratedFocus(policy,'edit',text,request),focus)
  }
  assert.equal(calibratedFocus(policy,'verify','Unclear','Evaluate.'),'evidence')
  const rows:object[]=[]
  const ask:Ask=async()=>({raw:JSON.stringify({route:'permission',question:'Which channel?',answer:''}),input:11,output:4})
  await compareOne('Send the draft.','adaptive',profile,ask,r=>rows.push(r))
  assert.equal(rows.length,2)
  for(const r of rows){
    assert.deepEqual((r as {steps:string[]}).steps,['strategy'])
    assert.equal((r as {route:string}).route,'permission')
  }
})

test('Calibration, instructions and model identities are pinned without provider access',()=>{
  assert.deepEqual(calibration().map(({model,effort})=>({model,effort})),profiles)
  assert(guidance().trim())
})

test('Minimal is the exact pre-review draft and the designer never runs at execution',async()=>{
  const results:object[]=[]
  let calls=0
  const ask:Ask=async job=>{
    const body=job.messages[0].content
    calls++
    assert.equal(body.includes(guidance()),calls===3)
    const raw=calls===2?{decision:'accept',feedback:'none'}:{route:'verify',question:'',answer:'The count is seven.'}
    return {raw:JSON.stringify(raw),input:10,output:3}
  }
  for(const arm of ['adaptive','procedure'] as const)await compareOne('Check the count.',arm,profile,ask,r=>results.push(r))
  const rows=results as {steps:string[],input:number,arm:string,text:string}[]
  assert.equal(calls,3)
  assert.deepEqual(rows.map(r=>[r.arm,r.input]),[['minimal',10],['adaptive',20],['procedure',10]])
  assert.equal(rows[0].text,rows[1].text)
  assert.deepEqual(rows[0].steps,['strategy'])
  assert.deepEqual(rows[1].steps,['strategy','reviewer'])
})

test('A provider failure stops the comparison and never substitutes another model',async()=>{
  let calls=0
  await assert.rejects(compareOne('Check the count.','adaptive',profile,async()=>{
    calls++
    throw Error('Unavailable')
  },()=>assert.fail()),/Unavailable/)
  assert.equal(calls,1)
})

import {lanes} from '../scripts/eleven-levels.ts'
import {incomplete} from './eleven-levels-score.ts'

test('Blank answers are incomplete even if transport succeeded',()=>{
  assert.equal(incomplete({text:'  ',failed:false}),true)
  assert.equal(incomplete({text:'Ready.',failed:true}),true)
  assert.equal(incomplete({text:'Ready.'}),false)
})

test('Abort outside a request drains the other lanes without scheduling more work',async()=>{
  let calls=0,drained=0
  await assert.rejects(lanes(()=>async()=>{
    calls++
    await new Promise(resolve=>setImmediate(resolve))
    drained++
    return {raw:'{}',input:1,output:1}
  },async(ask,_,index)=>{
    const job={messages:[],response_format:{json_schema:{schema:{}}}}
    await ask(job)
    if(index===0)throw Error('Deadline')
    await ask(job)
  }),/Deadline/)
  assert.equal(calls,3)
  assert.equal(drained,3)
})

import {replay} from './eleven-levels-score.ts'
import {load} from '../scripts/eleven-strategy.ts'

test('Frozen masked grades reconcile to the actual calls and preserve the losses',()=>{
  const results=load('../benchmarks/eleven-levels-results.json','5e5733bf91e4e43ecb1b31db3a8f7bc643d8c51e744c35de809b4e6586a556b1')
  const rows=replay(results)
  const used=rows.filter(t=>t.arm!=='minimal')
  assert.equal(used.reduce((n,r)=>n+r.calls,0),283)
  assert.equal(used.reduce((n,r)=>n+r.tokens,0),3150734)
  assert.deepEqual(rows.map(t=>t.passes),[9,10,6,9,7,12,10,8,10,11,11,12,10,12,11])
  const adaptive=rows.filter(t=>t.arm==='adaptive')
  assert.deepEqual(adaptive.flatMap(t=>t.vsMinimal.wins),[8])
  assert.deepEqual(adaptive.flatMap(t=>t.vsMinimal.losses),[11,6])
  assert(!rows.some(t=>t.advances||t.crossModel))
  results[0].trials[1].input+=1
  assert.throws(()=>replay(results))
})
