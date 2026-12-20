import test from 'node:test'
import assert from 'node:assert/strict'
import { change,display,fresh,type Workspace,type Services } from '../src/objective/workspace.ts'
import type { ObjectiveAction,Note } from '../src/objective/contract.ts'
import { calculations } from '../src/objective/planning.ts'
import { startQwen,startGemma } from '../src/qwen.ts'
import { exampleJob } from '../src/objective/reasoning.ts'
import { hour } from '../src/policy.ts'

const now=Date.UTC(2027,0,1)
const step=(s:Workspace,cmd:ObjectiveAction,services?:Services)=>change(s,cmd,now,new AbortController().signal,services)
const view=(s:Workspace)=>display(s,now).current!
const ask=(s:Workspace)=>({kind:'ask' as const,approved:true as const,question:'What is the next step?',context:view(s).context})
const begin=()=>step(fresh(now),{kind:'new',goal:'Private memo about software licensing',criterion:'A single open licence'})
const service:Services={reason:async(req,_s,run,kind,config)=>{
  assert.equal(kind,'example')
  assert.equal(run,startQwen)
  assert.equal(config?.effort,'off')
  assert.equal(JSON.parse(exampleJob(req).data).project,req.project)
  return {draft:{mode:'proceed',criterion:req.criterion,strategy:'Compare licences.',tasks:['Inspect the terms.'],gap:'',question:''},
    input:5,output:4,ms:22,calls:1}
}}
test('Owner selects roles separately and follow-up cannot change tasks or migrate permissions',async()=>{
  let s=await begin()
  const original=view(s)
  s=await step(s,{kind:'resources',selection:{draft:'qwen',dependency:'deliberate'}})
  s=await step(s,ask(s),service)
  assert.equal(view(s).answer?.engine,'Qwen')
  assert.deepEqual(view(s).tasks,original.tasks)
  assert.equal(display(s,now).spent.calls,1)
  assert(!display(s,now+24*hour).current!.answer)
  s=await step(s,{kind:'reviewNeed',goal:original.goal,criterion:original.criterion,approved:true},{
    reviewNeed:async(_req,_signal,run,config)=>{
      assert.equal(run,startGemma)
      assert.equal(config?.effort,'high')
      return {need:'outside',evidence:'software',ms:120,input:32,output:43}
    }})
  assert.equal(display(s,now).spent.calls,2)
  assert(!view(s).answer)
  s=await step(s,{kind:'resources',selection:{draft:'rules',dependency:'rules'}})
  await assert.rejects(step(s,ask(s),service))
  for(const forged of ['server','subscription','api','distributed','__proto__',['gemma']])
    await assert.rejects(step(s,{kind:'resources',selection:{draft:forged,dependency:'gemma'}} as ObjectiveAction))
  await assert.rejects(step(s,{kind:'resources',selection:{draft:'qwen',dependency:'gemma',url:'forbidden'}} as ObjectiveAction))
  assert.equal(view(s).goal,original.goal)
})
test('Changed approval, cancellation, stale context, correction, forgetting and no cloud retry',async()=>{
  let s=await step(await begin(),{kind:'resources',selection:{draft:'qwen',dependency:'rules'}})
  const before=ask(s)
  const record={kind:'record',days:365,category:'fact',text:'Software licence is open',topic:'software',source:'First decision',approved:true,replace:''} as const
  await assert.rejects(step(s,{...record,approved:false} as unknown as ObjectiveAction))
  s=await step(s,record)
  const id=s.notes[0].id
  assert(display(s,now+364*24*hour).notes.some(n=>n.id===id))
  assert(!display(s,now+365*24*hour).notes.some(n=>n.id===id))
  await assert.rejects(step(s,before,service))
  let calls=0
  await assert.rejects(step(s,ask(s),{reason:async()=>{calls++;throw Error('No worker')}}))
  assert.equal(calls,1)
  const abort=new AbortController()
  abort.abort()
  await assert.rejects(change(s,ask(s),now,abort.signal,service))
  s=await step(s,ask(s),service)
  assert(view(s).report.includes('Compare licences.'))
  s=await step(s,{...record,replace:id,category:'opinion',text:'Software licensing seems easy'})
  assert(!view(s).answer&&!view(s).context.some(t=>t.includes('seems easy')))
  assert(!JSON.stringify(s).includes(record.text))
  assert(!view(await step(await step(s,ask(s),service),{kind:'forgetAnswer'})).answer)
})
test('Only explicit advance requirements are compared with an independent cap',()=>{
  const cost=(text:string,state:Note['state']='confirmed')=>calculations('Budget €150',[
    {id:'offer',category:'fact',state,source:'Offer',text,until:now+hour}],[]).join(' ')
  assert.match(cost('Other lab requires €200 in advance.'),/€50 above/)
  assert.match(cost('Other lab requires €200.50 in advance.'),/Clarify/)
  assert.match(cost('No lab requires €200 in advance.'),/Clarify/)
  assert.equal(cost('Other lab requires €200 in advance.','disputed'),'')
})
test('One-time mail authorization is scoped to the guest and project, including after cancellation',async()=>{
  const letter={kind:'letter',approved:true,question:'Review our pilot?',recipient:'Mira'} as const
  const s=await begin()
  await assert.rejects(step(s,{...letter,recipient:'Other'} as unknown as ObjectiveAction))
  await assert.rejects(step(await step(s,{kind:'need',need:'solo'}),letter))
  const mailed=await step(s,letter)
  assert(!JSON.stringify(mailed).includes(letter.question))
  await assert.rejects(step(mailed,letter))
  const stopped=await step(s,{kind:'new',goal:'Stop this project. No outreach.',criterion:'No work'})
  await assert.rejects(step(stopped,letter))
})

test('Follow-up respects withdrawal, filters delivery trials and clears on first criterion',async()=>{
  let s=await step(fresh(now),{kind:'new',goal:'Develop a European research pilot',criterion:''})
  const answer=(strategy:string):Services=>({reason:async()=>({draft:{mode:'proceed',criterion:'',
    strategy,tasks:['Send the document.'],question:'',gap:''},calls:1,ms:20,input:88,output:12})})
  s=await step(s,ask(s),answer('Review the funding call.'))
  assert(!view(s).answer!.held&&!view(s).answer!.check.includes('Send'))
  const cancelled=await step(s,{kind:'confirm',criterion:'Stop this project. No outreach.'})
  assert(!view(cancelled).answer&&!view(cancelled).report.includes('Review the funding call.'))
  s=await step(s,{kind:'confirm',criterion:'Identify a research partner'})
  const c=view(s).contacts.find(c=>c.id==='fjord')!
  s=await step(s,{kind:'invite',id:c.id,message:c.message,approved:true})
  s=await step(s,ask(s),answer('Alva is a great fit.'))
  assert(view(s).answer!.held&&!view(s).report.includes('Alva is a great fit'))
})

test('Project-only approval cannot gain extra notes or leak details on removal',async()=>{
  let s=await step(await begin(),{kind:'resources',selection:{draft:'qwen',dependency:'rules'}})
  const id=view(s).id
  const record={kind:'record',days:7,category:'fact',text:'License review A',topic:'software',source:'First decision',approved:true,replace:'',attached:true} as const
  s=await step(s,record)
  const a=s.notes[0].id
  await assert.rejects(step(s,{...ask(s),projectOnly:true},service))
  s=await step(s,{kind:'new',goal:'Review software rights privately',criterion:'Clear terms'})
  s=await step(s,{...record,text:'Licence review B'})
  s=await step(s,{...ask(s),projectOnly:true,context:view(s).projectContext},service)
  s=await step(s,{kind:'forgetNote',id:a})
  assert(view(s).answer)
  s=await step(s,{kind:'open',id})
  assert(!view(s).answer&&view(s).projectContext.length===0)
})

test('An attached prerequisite is a private review task and its completion expires with its source',async()=>{
  let s=await begin()
  const cmd={kind:'record',text:'Inspect the roof before a visit.',source:'Caretaker',topic:'site',
    days:1,category:'fact',attached:true,approved:true,replace:''} as const
  s=await step(s,{...cmd,category:'opinion',text:'Call Luis before advertising.'})
  assert(!view(s).tasks.some(t=>t.text.includes('Call Luis')))
  s=await step(s,cmd)
  const at=view(s).tasks.findIndex(t=>t.text.includes(cmd.text))
  assert(at>=0)
  s=await step(s,{kind:'task',at,done:true})
  const removed=await change(s,{kind:'open',id:view(s).id},now+24*hour,new AbortController().signal)
  assert(!JSON.stringify(removed).includes(cmd.text))
  assert(!display(s,now+24*hour).current!.report.includes(cmd.text))
})
