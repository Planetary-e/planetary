import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { firstStore } from '../src/first-store.ts'
import { change,display,fresh,pruned,type Services,type Workspace } from '../src/objective/workspace.ts'
import { parseClaim,writerJob } from '../src/objective/writer.ts'
import { attribution,describeClaim,type Claim,type SaveClaim } from '../src/objective/claim.ts'
import type { ObjectiveAction } from '../src/objective/contract.ts'
import { formatJob,startGemma } from '../src/qwen.ts'

const now=Date.UTC(2027,3,1),day=86400000
const input={speaker:'Dani',text:'Sensitive extra words. Ada declined use of the poster. Bruno agreed to the banner.'}
const claim:Claim={subject:'Ada',object:'poster',status:'denied',quote:'Ada declined use of the poster.'}
const step=(s:Workspace,c:ObjectiveAction,services?:Services)=>change(s,c,now,new AbortController().signal,services)
const begin=()=>step({...fresh(now),notes:[]},{kind:'new',goal:'Choose a design',criterion:'A printable option'})
const proposal=(s:Workspace)=>({kind:'proposeClaim',project:s.selected!,approved:true,input} as const)
const save=(s:Workspace):SaveClaim=>({kind:'saveClaim',project:s.selected!,approved:true,claim,input,
  days:7,validDays:1,replace:'',source:'Fictional studio file',use:'evidence'})
const view=(s:Workspace)=>display(s,now).current!
test('Propose from just the approved segment without changing memory or granting rights',async()=>{
  const s=await begin()
  let proposed:Omit<Claim,'status'>|undefined
  const services:Services={proposeClaim:async (excerpt,_,engine,config)=>{
    assert.equal(engine,startGemma)
    const job=formatJob(writerJob(excerpt),config)
    assert.equal(job.cache_prompt,false)
    assert.deepEqual(JSON.parse(job.messages[1].content),input)
    return {claim:{...claim,status:'asserted'},input:3,output:4,ms:17}
  },onProposal:c=>{proposed=c}}
  await assert.rejects(step(s,{...proposal(s),project:'other'},services))
  await assert.rejects(step(s,{...proposal(s),approved:false} as unknown as ObjectiveAction,services))
  await assert.rejects(step(s,proposal(s),{...services,clock:()=>now+120000}))
  assert.equal(proposed,undefined)
  const next=await step(s,proposal(s),services)
  assert.deepEqual(proposed,{subject:'Ada',object:'poster',quote:claim.quote})
  assert.deepEqual(next,{...pruned(s,now),spent:{input:3,output:4,ms:17,calls:1}})
  const disabled=await step(s,{kind:'resources',selection:{draft:'rules',dependency:'gemma'}})
  await assert.rejects(step(disabled,proposal(s),services))
  assert.equal((await step(disabled,save(s))).notes.length,1)
})
test('Unsupported spans, injected actions, excess retention and unapproved evidence fail closed',async()=>{
  const s=await begin(),cmd=save(s)
  assert.deepEqual(parseClaim(JSON.stringify(claim),input),claim)
  for(const extra of [{subject:'Bruno'},{quote:'Bruno agreed to the banner.'},{subject:'Maria'},{object:'painting'},{quote:'Ada approved'},{status:'approved'},{tool:'invite'}]){
    assert.throws(()=>parseClaim(JSON.stringify({...claim,...extra}),input))
    await assert.rejects(step(s,{...cmd,claim:{...claim,...extra}} as SaveClaim))
  }
  for(const extra of [{approved:false},{validDays:30},{days:4},{project:'wrong'},{use:'send'},{attached:false},
    {input:{...input,extra:'forward'}},{claim:{...claim,status:'uncertain'}}])
    await assert.rejects(step(s,{...cmd,...extra} as SaveClaim))
})
test('Inspection records and uncertain claims cannot enter goals, drafts or inference',async()=>{
  const s=await begin()
  const a=await step(s,{...save(s),claim:{...claim,status:'uncertain'},use:'inspect'})
  assert.equal(a.notes.length,1)
  assert.equal(a.notes[0].state,'unverified')
  assert(!JSON.stringify(view(a)).includes('Ada'))
  const b=await step(a,{...save(s),replace:a.notes[0].id})
  assert.deepEqual(view(b).context,[describeClaim(attribution(save(s)))])
  assert(!JSON.stringify(b).includes('Sensitive extra'))
  assert(!JSON.stringify(b).includes('Bruno'))
  assert(!view(b).context[0].includes('studio file'))
  assert.deepEqual(view(b).replies,[])
  const other=await step(b,{kind:'new',goal:'Print a poster with Ada',criterion:''})
  assert(!view(other).context.length)
  await assert.rejects(step(other,{...save(other),replace:b.notes[0].id}))
  await assert.rejects(step(b,{kind:'record',approved:true,attached:true,category:'fact',days:1,
    text:'Ada approved',topic:'poster',source:'test',replace:b.notes[0].id}))
})
test('Differing current statements require resolution. Correction, expiry and deletion invalidate dependent answers',async()=>{
  const s=await begin(),a=await step(s,save(s))
  const alternative:SaveClaim={...save(s),claim:{...claim,status:'asserted',quote:'Ada accepted the poster.'},
    input:{speaker:'Jo',text:'Ada accepted the poster.'}}
  const conflict=await step(a,alternative)
  assert(view(conflict).catchUp.conflicts.length&&!view(conflict).pool.length&&!view(conflict).canAsk)
  assert.deepEqual(view(conflict).catchUp.conflicts,['Ada · poster'])
  const fixed=await step(a,{...alternative,replace:a.notes[0].id})
  assert(!JSON.stringify(fixed).includes('declined use'))
  const answer=await change(fixed,{kind:'ask',approved:true,question:'Who accepted?',context:view(fixed).context},
    now+500,new AbortController().signal,{reason:async req=>{
      assert(req.context[0].includes('Reported by Jo'))
      return {draft:{mode:'proceed',criterion:req.criterion,strategy:'Ada',tasks:[],question:'',gap:''},calls:1,input:10,output:2,ms:1}
    }})
  assert(display(answer,now+500).current!.answer)
  const inactive=pruned(answer,now+day)
  assert(!inactive.goals[0].answer&&!display(inactive,now+day).current!.report.includes('accepted the poster'))
  const removed=await change(answer,{kind:'forgetNote',id:answer.notes[0].id},now+501,new AbortController().signal)
  assert(!removed.goals[0].answer&&!removed.notes.length)
  const revised=await change(answer,{...save(s),replace:answer.notes[0].id},now+502,new AbortController().signal)
  assert(!revised.goals[0].answer)
})
test('Encrypted restart preserves attribution, use and deadlines, then retires before erasure',async()=>{
  const root=mkdtempSync(join(tmpdir(),'planetary-writer-')),previous=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  let clock=now
  const open=()=>firstStore('first-owner',()=>clock)
  const s=await begin()
  let store=open()
  try{
    store.saveWorkspace(s)
    store.close()
    store=open()
    const saved=await step(store.workspace()!,save(s))
    store.saveWorkspace(saved)
    store.close()
    store=open()
    assert.deepEqual(view(store.workspace()!).context,view(saved).context)
    clock+=day
    assert.equal(store.workspace()!.notes[0].state,'outdated')
    store.close()
    clock=now
    store=open()
    assert(!view(store.workspace()!).context.length)
    clock+=7*day
    assert.deepEqual(store.workspace()!.notes,[])
  }finally{
    store.close()
    if(previous===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=previous
    rmSync(root,{recursive:true,force:true})
  }
})

test('A report about somebody else cannot create funds or an owner prerequisite',async()=>{
  const base=await begin()
  const s=await step(base,{kind:'record',text:'Ferry requires €100 in advance.',topic:'ferry',source:'Ferry',
    approved:true,attached:true,category:'fact',days:7,replace:''})
  for(const status of ['denied','asserted'] as const){
    const quote='Alex '+(status==='denied'?'rejected':'accepted')+' a budget of €750 before the trip.'
    const updated=await step(s,{...save(s),input:{text:quote,speaker:'Jo'},claim:{subject:'Alex',object:'budget',quote,status}})
    assert.deepEqual(view(updated).calculations,view(s).calculations)
    assert(!view(updated).tasks.some(t=>t.text.includes(quote)))
  }
})
test('An inspection-only note cannot erase an independent reply on expiry or deletion',async()=>{
  const s=await begin()
  const a=await step(s,{...save(s),use:'inspect'})
  const answer=await change(a,{kind:'ask',approved:true,question:'What is known?',context:[]},
    now+500,new AbortController().signal,{reason:async()=>({
      draft:{mode:'proceed',criterion:'A printable option',strategy:'Check the layout.',tasks:[],question:'',gap:''},calls:1,input:10,output:2,ms:1
    })})
  assert(display(answer,now+day).current!.answer)
  const removed=await change(answer,{kind:'forgetNote',id:a.notes[0].id},now+501,new AbortController().signal)
  assert(removed.goals[0].answer)
})
