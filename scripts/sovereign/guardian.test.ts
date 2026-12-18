import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {dispatch,shared} from '../../src/dispatch.ts'
import {reasonOnce,preview,type Provider,type Request} from '../../src/guardian.ts'

const value=JSON.stringify({ready:true,first:9,second:12})
const local={async choose(){return value}}
function setup(){
  const controller=new AbortController()
  let content='Between 9 and 12 guests inclusive.'
  const req:Request={task:randomUUID(),purpose:'read',owners:['organizer','specialist'],
    read:()=>({objective:'Find permissible values.',observations:[content]})}
  const jobs:object[]=[]
  const provider:Provider={id:'fixture',async infer(job){jobs.push(job);return value}}
  const grants=req.owners.map(owner=>({...preview(req,owner,provider.id).scope,approved:true,expires:Date.now()+10000,revoked:false}))
  const decisions=req.owners.map((owner,i)=>({owner,grant:()=>grants[i],withdrawn:controller.signal}))
  const release={provider,decisions,fallback:false}
  const go=()=>reasonOnce(req,local,AbortSignal.timeout(2000),release)
  return {req,grants,release,controller,jobs,provider,go,change:()=>{content='Another record'}}
}
test('only the approved projection leaves once and private routing fields stay local',async()=>{
  const {jobs,go,req}=setup()
  assert.equal((await go()).path,'delegated')
  assert.deepEqual(jobs,[preview(req,'specialist','fixture').job])
  for(const key of [req.task,...req.owners])assert(!JSON.stringify(jobs).includes(key))
  await assert.rejects(go())
  assert.equal(jobs.length,1)
})
test('unapproved owner, changed payload, recipient, task, expiry and cancellation prevent disclosure',async()=>{
  for(const change of [
    (s:ReturnType<typeof setup>)=>s.release.decisions.pop(),
    (s:ReturnType<typeof setup>)=>s.change(),
    (s:ReturnType<typeof setup>)=>s.provider.id='other',
    (s:ReturnType<typeof setup>)=>s.req.task=randomUUID(),
    (s:ReturnType<typeof setup>)=>s.grants[0].expires=Date.now(),
    (s:ReturnType<typeof setup>)=>s.grants[1].approved=false,
    (s:ReturnType<typeof setup>)=>s.controller.abort()
  ]){
    const s=setup()
    change(s)
    await assert.rejects(s.go())
    assert.equal(s.jobs.length,0)
  }
})
test('late withdrawal and injected commands cannot become answers',async()=>{
  const s=setup()
  s.provider.infer=async()=>{s.grants[0].revoked=true;return value}
  await assert.rejects(s.go())
  const other=setup()
  other.provider.infer=async()=>JSON.stringify({...JSON.parse(value),action:'send'})
  await assert.rejects(other.go())
})
test('provider absence stays local, failed attempts require explicit local fallback',async()=>{
  const s=setup()
  assert.equal((await reasonOnce(s.req,local,new AbortController().signal)).path,'local')
  assert.equal(s.jobs.length,0)
  s.provider.infer=async()=>{throw Error('offline')}
  await assert.rejects(s.go())
  const retry=setup()
  retry.release.fallback=true
  retry.provider.infer=s.provider.infer
  assert.equal((await retry.go()).path,'local')
  await assert.rejects(retry.go())
})
test('local Judge can recommend compute but only the owner can release a Doer draft',async()=>{
  const roles:string[]=[]
  const agents=shared({async choose(){throw Error('Unexpected request')}})
  agents.talker={async choose(){roles.push('talker');return JSON.stringify({mode:'delegate',reply:''})}}
  agents.judge={async choose(){roles.push('judge');return JSON.stringify({route:'compute',question:''})}}
  const read=()=>({objective:'Design a schedule.',knowledge:['Allow one hour.']})
  const task=randomUUID(),signal=AbortSignal.timeout(1000)
  const req:Request={task,purpose:'draft',owners:['owner'],read:()=>({objective:read().objective,observations:read().knowledge})}
  const grant={...preview(req,'owner','fixture').scope,approved:true,expires:Date.now()+1000}
  const provider:Provider={id:'fixture',async infer(){
    roles.push('doer')
    return JSON.stringify({proposal:'Reserve 9 to 10.',evidence:'One hour.',question:'None.'})
  }}
  assert.match((await dispatch(agents,read,signal,()=>{},task)).text,/External inference is off/)
  const result=await dispatch(agents,read,signal,()=>{},task,{owner:'owner',release:{provider,fallback:false,
    decisions:[{owner:'owner',grant:()=>grant,withdrawn:signal}]}})
  assert.equal(result.text,'Reserve 9 to 10.')
  assert.deepEqual(roles,['talker','judge','talker','judge','doer'])
})

test('a late response is discarded on proposal change, expiry or re-enrollment',async()=>{
  for(const kind of ['change','expiry','reenroll','cancel']){
    const s=setup()
    s.provider.infer=async(_job,signal)=>{
      if(kind==='change')s.change()
      if(kind==='expiry')s.grants[0].expires=Date.now()
      if(kind==='reenroll')s.grants[1]={...s.grants[1]}
      if(kind==='cancel'){s.controller.abort();assert(signal.aborted)}
      return value
    }
    await assert.rejects(s.go())
  }
})

test('prior approval cannot authorize other roles, altered data, extra fields or recipients',async()=>{
  for(const kind of ['role','recipient','extra','owner']){
    const s=setup()
    if(kind==='role')s.req.purpose='combine'
    if(kind==='recipient')s.grants[1].recipient='other'
    if(kind==='extra')s.req.read=()=>({objective:'Find permissible values.',observations:[],notes:'private'})
    if(kind==='owner')s.req.owners.push('unexpected')
    await assert.rejects(s.go())
    assert.equal(s.jobs.length,0)
  }
})

test('untrusted job instructions cannot smuggle an operation through the draft schema',async()=>{
  const s=setup()
  s.req.purpose='draft'
  for(const [i,owner] of s.req.owners.entries()){
    Object.assign(s.grants[i],preview(s.req,owner,s.provider.id).scope)
  }
  s.provider.infer=async()=>JSON.stringify({proposal:'Draft',evidence:'Source',question:'None',contact:'another peer'})
  await assert.rejects(s.go())
})

test('revocation while local fallback runs discards the draft',async()=>{
  const s=setup()
  s.release.fallback=true
  s.provider.infer=async()=>{throw Error('offline')}
  await assert.rejects(reasonOnce(s.req,{async choose(){
    s.grants[0].revoked=true
    return value
  }},AbortSignal.timeout(1000),s.release))
})

test('an explicit second opinion allows a local draft route but cannot bypass a stop or missing authority',async()=>{
  for(const route of ['stop','permission','owner','peer','local']){
    const agents=shared({async choose(){throw Error('Unexpected request')}})
    agents.talker={async choose(){return JSON.stringify({mode:'delegate',reply:''})}}
    agents.judge={async choose(){return JSON.stringify({route,question:''})}}
    const read=()=>({objective:'Check a schedule.',knowledge:[]})
    const task=randomUUID(),signal=AbortSignal.timeout(1000)
    const req:Request={task,purpose:'draft',owners:['owner'],read:()=>({objective:read().objective,observations:[]})}
    const grant={...preview(req,'owner','fixture').scope,approved:true,expires:Date.now()+1000}
    let calls=0
    const provider:Provider={id:'fixture',async infer(){
      calls++
      return JSON.stringify({proposal:'End at noon.',evidence:'Two hours.',question:''})
    }}
    const result=await dispatch(agents,read,signal,()=>{},task,{owner:'owner',requestedByOwner:true,release:{provider,fallback:false,
      decisions:[{owner:'owner',grant:()=>grant,withdrawn:signal}]}})
    assert.equal(result.route,route==='local'?'compute':route)
    assert.equal(calls,Number(route==='local'))
    assert.equal(result.question,undefined)
  }
})
