import { consultation } from '../src/objective/consultation.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { change,display,fresh,type Workspace,type Services } from '../src/objective/workspace.ts'
import type { ObjectiveAction } from '../src/objective/contract.ts'

const now=Date.UTC(2027,3,5)
const signal=new AbortController().signal
const objective:ObjectiveAction={kind:'new',goal:'Ask a research partner to test a Lume prototype.',
  criterion:'A signed statement of the Lume budget and pilot dates'}
const step=(s:Workspace,cmd:ObjectiveAction,services?:Services)=>change(s,cmd,now,signal,services)
const view=(s:Workspace)=>display(s,now).current!
const record=(s:Workspace,value:number,attached=true,topic='Lume')=>step(s,{
  kind:'record',text:'Lume resources at most €'+value,source:'Budget minute',topic,
  category:'fact',days:30,replace:'',approved:true,...attached?{attached:true as const}:{}
})
async function verifyHold(s:Workspace){
  const v=view(s)
  assert(v.catchUp.conflicts.includes('lume'))
  assert(!v.canAskGuest)
  const session=consultation(async()=>assert.fail('Conflict must prevent connection'),()=>now)
  const ctx={revision:'check',view:display(s,now)}
  const owner=session.view('owner',ctx)
  assert.equal(owner.canAsk,false)
  await assert.rejects(session.act('owner',owner.revision,{kind:'allow',approved:true},ctx))
  session.end()
  assert.deepEqual(v.contacts,[])
  await assert.rejects(step(s,{kind:'letter',approved:true,question:'Can you review the pilot?',recipient:'Mira'}))
  let calls=0
  const contact=view(await step(fresh(now),objective)).contacts[0]
  assert(contact)
  await assert.rejects(step(s,{kind:'invite',approved:true,id:contact.id,message:contact.message},
    {exchange:async()=>{calls++;return 'committed'}}))
  assert.equal(calls,0)
}

test('Conflicting facts remain on hold when twelve newer project notes fill the shortlist',async()=>{
  let s=await step(fresh(now),objective)
  s=await record(await record(s,50),150)
  for(let i=0;i<12;i++)s=await record(s,200+i,true,'Additional item '+i)
  await verifyHold(s)
  for(const [at] of view(s).tasks.entries())s=await step(s,{kind:'task',at,done:true})
  assert(!view(s).canFinish)
  await assert.rejects(step(s,{kind:'finish',success:true,outcome:'Reviewed'}))
})

test('Forgetting a conflicting fact invalidates a draft that lacked the surviving fact',async()=>{
  let s=await step(fresh(now),objective)
  s=await record(await record(s,50),150)
  assert(!view(s).context.some(text=>text.startsWith('Lume resources')))
  const strategy='No confirmed resource figure is available.'
  s=await step(s,{kind:'reason',approved:true,context:view(s).context},{
    reason:async()=>({draft:{mode:'investigate',strategy,criterion:objective.criterion,
      tasks:['Locate the missing source.'],gap:'',question:''},calls:1,input:100,output:25,ms:1})})
  assert.equal(view(s).plan.strategy,strategy)
  const id=view(s).evidence.find(n=>n.text.endsWith('€150'))!.id
  s=await step(s,{kind:'forgetNote',id})
  assert.equal(view(s).catchUp.conflicts.length,0)
  assert(view(s).context.includes('Lume resources at most €50'))
  assert(!view(s).usage)
  assert(!view(s).report.includes(strategy))
})

test('Global and project facts conflict only inside the project that can see both',async()=>{
  let s=await step(fresh(now),objective)
  const project=view(s).id
  s=await record(await record(s,100,false),200)
  await verifyHold(s)
  const pair=view(s).evidence.filter(n=>n.topic==='lume')
  assert.equal(pair.length,2)
  assert(pair.every(n=>n.state==='disputed'))
  assert(!view(s).context.some(text=>text.startsWith('Lume resources')))
  s=await step(s,{...objective,goal:'Ask another research partner about Lume funding.'})
  assert(!view(s).catchUp.conflicts.length)
  assert(view(s).context.includes('Lume resources at most €100'))
  assert(!view(s).report.includes('€200'))
  await verifyHold(await step(s,{kind:'open',id:project}))
})
