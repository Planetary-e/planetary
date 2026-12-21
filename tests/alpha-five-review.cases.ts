import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { firstStore } from '../src/first-store.ts'
import { change,display,expiration,fresh,pruned,type Services,type Workspace } from '../src/objective/workspace.ts'
import { focus } from '../src/objective/selection.ts'
import { readReview,reviewJob } from '../src/objective/review.ts'
import { formatJob,startQwen } from '../src/qwen.ts'
import type { ObjectiveAction } from '../src/objective/contract.ts'

const now=Date.UTC(2027,1,1),day=86400000
const step=(s:Workspace,c:ObjectiveAction,services?:Services)=>change(s,c,now,new AbortController().signal,services)
const begin=()=>step({...fresh(now),notes:[]},{kind:'new',goal:'Find research partners',criterion:'A research pilot'})
const record={kind:'record',text:'Ferry berth at Egret',category:'fact',topic:'transport',source:'Fictional rota',replace:'',
  validDays:1,days:7,approved:true,attached:true} as const
const view=(s:Workspace)=>display(s,now).current!

test('Validity ends before deletion, survives encrypted restart and never revives on clock rollback',async()=>{
  const root=mkdtempSync(join(tmpdir(),'planetary-valid-')),previous=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  let clock=now
  const reopen=()=>firstStore('first-owner',()=>clock)
  const s=await step(await begin(),record)
  assert(view(s).catchUp.attention.some(t=>t.includes('within a day')))
  assert(view(s).report.includes('2027-02-02 · recheck Fictional rota'))
  let store=reopen()
  try{
    store.saveWorkspace(s)
    store.close()
    clock+=day
    store=reopen()
    const old=store.workspace()!
    assert.equal(old.notes[0].state,'outdated')
    assert(!display(old,clock).current!.report.includes('Egret'))
    assert.equal(expiration(old),now+7*day)
    store.close()
    clock=now
    store=reopen()
    assert(!view(store.workspace()!).pool.length)
    clock+=7*day
    assert.deepEqual(store.workspace()!.notes,[])
  }finally{
    store.close()
    if(previous===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=previous
    rmSync(root,{recursive:true,force:true})
  }
})
test('Temporal conflict clears without reusing superseded text or granting extra access',async()=>{
  let s=await step(await begin(),record)
  await assert.rejects(step(s,{...record,validDays:7}))
  const {validDays,...base}=record
  s=await step(s,{...base,text:'Train to Vale'})
  assert(!view(s).pool.length)
  s=pruned(s,now+day)
  assert.deepEqual(display(s,now+day).current!.pool.map(n=>n.text),['Train to Vale'])
  const old=s.notes.find(n=>n.state==='outdated')!
  const updated=await change(s,{...base,replace:old.id,topic:'entry'},now+day,new AbortController().signal)
  assert(!updated.notes.some(n=>n.id===old.id))
})
test('Question selects outside the old cutoff after scope checks and exact owner preview',async()=>{
  let s=await step(await begin(),record)
  for(let i=0;i<14;i++)s=await step(s,{...record,text:'Pilot candidate '+i,topic:'research '+i})
  s=await step(s,{...record,category:'opinion',text:'Egret ferry is nice'})
  const {attached,...general}=record
  s=await step(s,{...general,topic:'other',text:'Egret ferry general'})
  const w=view(s),question='Where is the ferry berth?'
  assert(!w.context.includes(record.text))
  const context=focus(w.pool,question,w.goal+' '+w.criterion,true).map(x=>x.text)
  assert.deepEqual(context,[record.text])
  const cmd={kind:'ask',approved:true,projectOnly:true,focused:true,question,context} as const
  const services:Services={reason:async req=>{
    assert.deepEqual(req.context,context)
    return {calls:1,input:1,output:1,ms:1,draft:{mode:'proceed',strategy:'Egret',gap:'',criterion:w.criterion,tasks:[],question:''}}
  }}
  await assert.rejects(step(s,{...cmd,context:[...context,'extra']},services))
  await assert.rejects(step(s,{...cmd,question:'Research pilot'},services))
  const done=await step(s,cmd,services)
  assert.equal(view(done).answer?.text,'Egret')
  assert(!display(done,now+day).current!.answer)
  assert(!view(await step(done,{kind:'forgetNote',id:w.pool.find(n=>n.text===record.text)!.id})).answer)
})
test('Independent artifact review uses only the approved submission and evidence, no authority or persisted copy',async()=>{
  const base=await step(await begin(),record)
  const s=await step(base,{kind:'resources',selection:{draft:'rules',dependency:'qwen'}})
  const cmd={kind:'inspect',approved:true,deliverable:'At Egret',ids:[s.notes[0].id],context:[record.text]} as const
  const action={...cmd,ids:[...cmd.ids],context:[...cmd.context]}
  let seen=0
  const services:Services={inspect:async(input,_,engine)=>{
    assert.equal(engine,startQwen)
    const job=reviewJob(input)
    assert.deepEqual(JSON.parse(job.data),{goal:view(s).goal,criterion:view(s).criterion,sources:[record.text],submission:cmd.deliverable})
    assert.equal(formatJob(job).cache_prompt,false)
    const raw={issue:'clear',quote:'Egret',check:'Compare the berth.'}
    assert.throws(()=>readReview(JSON.stringify({...raw,quote:'elsewhere'}),input))
    assert.throws(()=>readReview(JSON.stringify({...raw,invite:true}),input))
    return {input:4,output:3,ms:7,review:readReview(JSON.stringify(raw),input)}
  },onReview:()=>{seen++}}
  await assert.rejects(step(s,{...action,context:['other']},services))
  await assert.rejects(step(s,{...action,ids:[...action.ids,...action.ids]},services))
  await assert.rejects(step(s,action,{...services,clock:()=>now+day}))
  const changed=await step(s,action,services)
  assert.equal(seen,1)
  assert.deepEqual(changed,{...s,spent:{input:4,output:3,ms:7,calls:1}})
  const disabled=await step(s,{kind:'resources',selection:{draft:'gemma',dependency:'rules'}})
  await assert.rejects(step(disabled,action,services))
})
test('Fit check sees a single skill and requested role, never sends and cannot restore a refused offer',async()=>{
  const s=await step(await begin(),record)
  const {id,skill,message}=view(s).contacts[0]
  const role='Replicate an experiment'
  const cmd={kind:'fit',approved:true,id,skill,role} as const
  let seen=0
  const services:Services={onReview:()=>{seen++},inspect:async input=>{
    assert.deepEqual(JSON.parse(reviewJob(input).data),{need:role,offer:skill})
    return {input:2,output:2,ms:6,review:{kind:'fit',verdict:'supported',comparison:'Matches'}}
  },exchange:async()=>{throw Error('unexpected delivery')}}
  const result=await step(s,cmd,services)
  assert.equal(seen,1)
  assert.deepEqual(result.goals,s.goals)
  await assert.rejects(step(s,{...cmd,skill:'other'},services))
  const declined=await step(result,{kind:'invite',id,message,approved:true},{exchange:async()=>'declined'})
  await assert.rejects(step(declined,cmd,services))
  assert.equal(seen,1)
})

test('Question retains a direct match even with a long repeated objective',async()=>{
  const s=await step(await begin(),record)
  const long='Research funding strategy commercial partnerships software engineering project release technical collaboration sustainable europe digital open source'
  const note=s.notes[0]
  const pool=[note,...Array.from({length:5},(_,i)=>({...note,id:String(i),text:long+' '+i}))]
  assert(focus(pool,'Where is the ferry?',long,true).includes(note))
})
