import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { firstStore } from '../src/first-store.ts'
import { hour } from '../src/policy.ts'
import { change,display,fresh,type Workspace,type Services } from '../src/objective/workspace.ts'
import type { ObjectiveAction } from '../src/objective/contract.ts'
import { evidence,reviewRequest } from '../src/objective/relationships.ts'

const t=Date.UTC(2027,0,1)
const step=(s:Workspace,c:ObjectiveAction,at=t,services?:Services)=>change(s,c,at,new AbortController().signal,services)
const work=(s:Workspace)=>display(s,t).current!
const project=(s:Workspace,goal='Find independent partners to replicate an open network benchmark')=>
  step(s,{kind:'new',goal,criterion:'Secure a replication partner.'})
function invite(s:Workspace,id='vale'){
  return {kind:'invite',id,message:work(s).contacts.find(x=>x.id===id)!.message+reviewRequest,review:true,approved:true} as const
}
const outcome=(s:Workspace)=>({kind:'roleOutcome',id:'vale',project:s.selected!,approved:true,result:'delivered'} as const)

test('Only an exact, mutually authorized request and observed outcome can change role ordering',async()=>{
  let s=await project(fresh(t))
  const request=invite(s),mark=outcome(s)
  assert.equal(work(s).contacts[0].id,'fjord')
  await assert.rejects(step(s,mark))
  await assert.rejects(step(s,{...request,message:request.message.slice(0,-1)}))
  const ordinary=await step(s,request,t,{exchange:async()=> 'committed'})
  await assert.rejects(step(ordinary,mark))
  s=await step(s,request)
  assert.equal(display(s,t).roleNotes.length,0)
  await assert.rejects(step(s,mark,t+hour))
  await assert.rejects(step(s,{...mark,result:'trusted'} as unknown as ObjectiveAction))
  s=await step(s,mark)
  const next=await project(s,'Coordinate another European research consortium')
  assert.equal(work(next).contacts[0].id,'vale')
  assert(!JSON.stringify(work(next).context).includes('delivery outcome'))
  assert(!JSON.stringify(display(s,t).roleNotes).includes('fault trace'))
  assert.equal(work(next).replies.length,0)
  const corrected=await step(next,{...mark,result:'failed'},t+hour)
  assert.equal(display(corrected,t+hour).current!.contacts[0].id,'fjord')
  assert.equal(display(corrected,t+hour).roleNotes[0].until,t+7*24*hour)
  assert.equal(display(next,t+7*24*hour).roleNotes.length,0)
  const late=await step(s,{kind:'withdraw',id:'vale'},t+hour)
  assert.deepEqual(display(late,t+hour).roleNotes,[])
  assert(!display(await step(late,{kind:'new',goal:'New research project',criterion:'A research partner'},t+hour),t+hour)
    .current!.contacts.some(c=>c.id==='vale'))
  const revoked=await step(s,{kind:'withdraw',id:'vale'})
  assert.deepEqual(display(revoked,t).roleNotes,[])
  await assert.rejects(step(revoked,mark))
  const erased=await step(next,{...mark,result:'forget'})
  await assert.rejects(step(erased,mark))
  assert.equal(work(erased).contacts[0].id,'fjord')
  assert.equal(display(erased,t).spent.calls,0)
})

test('Uncertainty stays local to the same role. Inspect-only evidence and changed clocks cannot promote',()=>{
  const past={id:'a',role:'host',at:t,until:t+hour,result:'delivered'} as const
  assert.equal(evidence([past],'a','host',t-1),'untried')
  assert.equal(evidence([past],'a','audit',t),'untried')
  assert.equal(evidence([past,{...past,result:'failed'}],'a','host',t),'mixed')
  assert.equal(evidence([past],'a','host',t+hour),'untried')
})

test('Role evidence survives an encrypted restart and expires independently from a commitment',async()=>{
  const root=mkdtempSync(join(tmpdir(),'role-vault-')),old=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  let now=t,store=firstStore('first-owner',()=>now)
  try{
    let s=await project(fresh(t))
    s=await step(s,invite(s))
    store.saveWorkspace(await step(s,outcome(s)))
    store.close()
    now+=hour
    store=firstStore('first-owner',()=>now)
    const v=display(store.workspace()!,now)
    assert.equal(v.roleNotes.length,1)
    assert.equal(v.current!.replies[0].contribution,'')
    now+=7*24*hour
    assert.deepEqual(display(store.workspace()!,now).roleNotes,[])
    now=t
    assert.deepEqual(display(store.workspace()!,now).roleNotes,[])
  }finally{
    store.close()
    if(old===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=old
    rmSync(root,{recursive:true,force:true})
  }
})

test('Continue a project only with the approved owner question and preserve the original deadline',async()=>{
  let s=await project(fresh(t))
  const ask={kind:'ask',approved:true,question:'Who can help?',context:work(s).context} as const
  let calls=0
  const svc:Services={reason:async req=>{
    if(calls++)assert(req.goal.includes(ask.question)&&!JSON.stringify(req).includes('trial suggestion'))
    return {calls:1,input:1,output:1,ms:1,draft:{mode:'proceed',criterion:'A draft',strategy:'A trial suggestion',tasks:[],question:'',gap:''}}
  }}
  s=await step(s,ask,t,svc)
  const next={...ask,previous:ask.question,question:'What is missing?'}
  await assert.rejects(step(s,{...next,previous:'Another project'},t,svc))
  s=await step(s,next,t+hour,svc)
  const v=display(s,t+hour).current!
  assert.equal(v.answer?.earlier?.length,1)
  assert(!v.report.includes(ask.question))
  assert(!display(s,t+24*hour).current!.answer)
  assert.equal(calls,2)
  assert(!JSON.stringify(await step(s,{kind:'forgetAnswer'},t+hour)).includes(ask.question))
})

test('A request for help does not override an explicit no-sharing clause',async()=>{
  const s=await step(fresh(t),{kind:'new',goal:'Find an independent partner to review a repair workshop.',
    criterion:'Review access without sharing AX-419.'})
  assert.deepEqual(work(s).contacts,[])
  assert(!work(s).canAskGuest)
  await assert.rejects(step(s,{kind:'invite',id:'street',message:'Workshop?',approved:true}))
})
