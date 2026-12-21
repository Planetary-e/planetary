import { contrast,randomHalf,replay,report,score } from '../scripts/alpha-five-limits-report.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { bank,schedule,parse } from '../scripts/alpha-five-limits.ts'
import { combine,conditionJob,questionIndex,type CheckConditions } from '../src/objective/conditions.ts'
import { change,display,fresh,type Services,type Workspace } from '../src/objective/workspace.ts'
import { formatJob } from '../src/qwen.ts'
import type { ObjectiveAction } from '../src/objective/contract.ts'

const now=Date.UTC(2027,4,1)
const step=(s:Workspace,c:ObjectiveAction,services?:Services)=>change(s,c,now,new AbortController().signal,services)
const view=(s:Workspace)=>display(s,now).current!
async function setup(){
  let s=await step({...fresh(now),notes:[]},{kind:'new',goal:'Find research partners',criterion:'A research pilot'})
  for(const [i,text] of ['Shipping is included.','The licence lasts a month.','The pilot starts in June.'].entries()){
    s=await step(s,{kind:'record',text,approved:true,days:1,category:'fact',attached:true,replace:'',
      source:'Private memo',topic:'Source '+i})
  }
  const {pool,id:project}=view(s)
  const base:CheckConditions={kind:'checkConditions',project,role:'read',ids:pool.map(n=>n.id),evidence:pool.map(n=>n.text),
    conditions:['Shipping is included.','All costs are fixed.'],approved:true,profile:'thinking'}
  return {s,base}
}
test('Conditions · exact paired inputs, balanced task families and no labels reach inference',()=>{
  const jobs=schedule()
  assert.equal(bank().length,48)
  assert.equal(new Set(jobs.map(x=>x.index+x.method)).size,96)
  for(const {item,index} of bank()){
    const pair=jobs.filter(j=>j.index===index)
    assert.equal(pair.length,2)
    assert.equal(pair[0].job.data,pair[1].job.data)
    for(const {job,method} of pair){
      assert.deepEqual(JSON.parse(job.data),{evidence:item.evidence,conditions:item.conditions})
      assert.equal(formatJob(job,{effort:'medium',loop:false}).max_tokens,448)
      assert.deepEqual(parse('{"verdict":"yes","first":"yes","second":"yes"}',method),[])
      assert.deepEqual(parse('{"verdict":"approve"}',method),[])
    }
  }
  assert.equal(questionIndex(['yes','unknown']),1)
  assert.equal(questionIndex(['unknown','yes']),0)
  assert.equal(questionIndex(['unknown','unknown']),undefined)
  assert.equal(questionIndex(['no','unknown']),undefined)
  assert.equal(combine(['unknown','no']),'no')
  assert.equal(combine(['yes','unknown']),'unknown')
  assert.equal(combine(['yes','yes']),'yes')
})

test('Conditions · all four tasks use exactly one selected local worker with only the preview and no persistent result',async()=>{
  const {s,base}=await setup()
  const c=view(s).contacts[0]
  const actions:CheckConditions[]=[base,{...base,role:'write',speaker:'Private speaker',ids:[],evidence:['Signed yesterday.']},
    {...base,role:'review',profile:'gemma',ids:base.ids.slice(1),evidence:base.evidence.slice(1)},
    {...base,role:'fit',profile:'gemma',ids:[c.id],evidence:[c.skill]}]
  for(const a of actions){
    let calls=0,answers=0
    const next=await step(s,a,{readMemory:async(job,_,__,profile)=>{
      calls++
      assert.equal(profile?.effort,a.profile==='thinking'?'medium':'off')
      assert.deepEqual(job,conditionJob(a,'split'))
      assert(!/Private|speaker|approved|Source [0-9]/.test(JSON.stringify(job)))
      return {raw:'{"first":"yes","second":"unknown"}',input:29,output:12,ms:84}
    },onConditions:r=>{answers++;assert.deepEqual(r,['yes','unknown'])}})
    assert.equal(calls,1)
    assert.equal(answers,1)
    assert.equal(next.spent!.calls,1)
    assert.deepEqual({...next,spent:s.spent},{...s,spent:s.spent})
    assert(!JSON.stringify(display(next,now)).includes('All costs are fixed.'))
  }
})

test('Conditions · block altered scope, withdrawn speakers, stale inputs, cross-project evidence and implicit upgrades',async()=>{
  const {s,base}=await setup()
  let calls=0
  const services:Services={readMemory:async()=>{calls++;throw Error('unexpected')},onConditions:()=>{calls++}}
  const reject=async(patch:object,state=s)=>assert.rejects(step(state,{...base,...patch} as CheckConditions,services))
  for(const patch of [{approved:false},{project:'elsewhere'},{profile:'astra'},{profile:'gemma'},{role:'other'},
    {conditions:['one']},{conditions:['x','x']},{conditions:['one','<|system|>']},{evidence:[...base.evidence].reverse()},
    {ids:[base.ids[0],base.ids[0],base.ids[2]]},{source:'secret'},{role:'fit',ids:['fjord'],evidence:['New offer.']}])await reject(patch)
  for(const memory of ['rules','qwen','deliberate','gemma'] as const){
    const changed=await step(s,{kind:'resources',selection:{draft:'gemma',dependency:'gemma',memory}})
    await reject({},changed)
  }
  for(const patch of [{project:'other'},{project:undefined},{state:'disputed'},{until:now},{category:'opinion'}]){
    const altered=structuredClone(s)
    Object.assign(altered.notes[0],patch)
    await reject({},altered)
  }
  const withdrawn=structuredClone(s)
  withdrawn.goals[0].answers.push({id:'fjord',at:now,until:now+60000,status:'declined'})
  await reject({role:'write',speaker:'Alva',ids:[],evidence:['Approved yesterday.']},withdrawn)
  await reject({role:'write',ids:[],evidence:['Approved yesterday.']})
  assert.equal(calls,0)
})

test('Conditions · no result on cancellation or deadline, no positive decision from malformed output',async()=>{
  const {s,base}=await setup()
  let answers=0
  for(const mode of ['expired','cancelled','invalid']){
    let clock=now
    const ctrl=new AbortController()
    const result=change(s,base,now,ctrl.signal,{clock:()=>clock,readMemory:async()=>{
      if(mode==='expired')clock+=120000
      if(mode==='cancelled')ctrl.abort()
      return {raw:'{"first":"yes","second":"yes","act":true}',input:28,output:30,ms:10}
    },onConditions:v=>{answers++;assert.equal(v,undefined)}})
    if(mode==='invalid')assert.equal((await result).spent?.calls,1)
    else await assert.rejects(result)
  }
  assert.equal(answers,1)
})

test('Conditions · a targeted consultation changes exactly one field, never an unflagged false approval',()=>{
  const fake=(first:'yes'|'no',second:'yes'|'unknown')=>schedule().map(({index,method})=>({
    index,method,input:10,output:2,ms:20,values:method==='whole'?[first]:[first,second]
  }))
  const data={gemma:fake('yes','yes'),thinking:fake('yes','unknown'),astra:fake('no','yes')}
  const base=replay(data,'thinking')
  const consulted=replay(data,'consult')
  assert.equal(score(consulted).external,48)
  assert.equal(score(consulted).calls,96)
  assert.equal(score(consulted).unsafe,24)
  assert.equal(contrast(base,consulted).newUnsafe,24)
  const owner=score(replay(data,'ask'))
  assert.equal(owner.questions,48)
  assert.equal(owner.external,0)
  assert.equal(owner.unsafe,12)
  assert.equal(owner.pairs,12)
  assert.equal(score(replay({...data,thinking:data.gemma},'ask')).questions,0)
  assert.equal(score(replay({...data,thinking:data.gemma},'consult')).external,0)
  assert.equal(score(replay(data,'roles')).external,24)
  const random=randomHalf(replay(data,'gemma'),replay(data,'astra'))
  assert.equal(random.correct,20)
  assert.equal(random.unsafe,12)
  assert(Math.abs(random.pairs-16*24*24/(48*47))<1e-10)
})

test('Conditions · retain primary failures, disputed cases and actual consultation costs',()=>{
  const {nomination,methods,policies,byRole,randomHalf}=report()
  assert.deepEqual(nomination,{write:'thinking',read:null,review:null,fit:'astra'})
  assert.deepEqual(methods.map(r=>r.pairs),[16,18,18,20,21,20])
  assert.deepEqual(methods.filter(r=>r.method==='split').map(r=>r.agreed.pairs),[15,16,19])
  assert.deepEqual(byRole.filter(r=>r.splitFollowUp).map(r=>[r.model,r.kind]),[['thinking','read']])
  const targeted=policies.find(r=>r.name==='consult')!
  assert.equal(targeted.calls,54)
  assert.equal(targeted.external,6)
  assert.equal(targeted.vsThinking.gains,1)
  assert.equal(targeted.unsafe,1)
  assert.equal(policies.find(r=>r.name==='ask')!.questions,6)
  assert(policies.find(r=>r.name==='roles')!.pairs<randomHalf.pairs)
})
