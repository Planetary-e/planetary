import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { firstStore } from '../src/first-store.ts'
import { change,display,fresh,pruned,type Services,type Workspace } from '../src/objective/workspace.ts'
import type { ObjectiveAction } from '../src/objective/contract.ts'
import { projectContext } from '../src/objective/memory-context.ts'
import { breakEven,directCandidate,emptyQualification,exactFinding,observe,trialVerdict } from '../src/objective/qualification.ts'
import { now } from '../scripts/alpha-five-memory-order.ts'
import { archive,replay,report } from '../scripts/alpha-five-qualification-report.ts'

const samples=[
  ['Where are the violet sails?','Violet sails stay in room Blue.','Blue'],
  ['Where are the wooden rafts?','Wooden rafts stay in room Red.','Red'],
  ['Where are the bronze anchors?','Bronze anchors stay in room Gold.','Gold'],
  ['Who bought the violet sails?','',''],
  ['Which room stores the bronze anchors?','Bronze anchors stay in room Gold.','Gold']
]
const step=(s:Workspace,c:ObjectiveAction,services:Services={})=>change(s,c,now,new AbortController().signal,services)
const view=(s:Workspace)=>display(s,now).current!
async function setup(){
  let s=await step({...fresh(now),notes:[]},{kind:'new',goal:'Organize a boat museum.',criterion:'Locate all displays.'})
  for(const [i,[,text]] of samples.slice(0,3).entries())s=await step(s,{kind:'record',text,source:'Restricted label',
    approved:true,attached:true,topic:'Shelf '+i,category:'fact',days:7,replace:''})
  return step(s,{kind:'startReaderTrial',project:view(s).id,approved:true})
}
function make(s:Workspace,i:number){
  const [question,text,answer]=samples[i]
  const {pool,id:project,study}=view(s)
  const {notes,snapshot:preview}=projectContext(pool,question,project,'plain')
  const base={question,project,version:study!.version,preview,approved:true} as const
  const support=notes.filter(n=>n.text===text).map(n=>n.id)
  return {compare:{kind:'compareReader',...base,answer,support} as const,use:{kind:'useReader',...base} as const,
    approve:{kind:'approveMemory',project,version:base.version,approved:true} as const}
}
function double(miss=-1){
  const seen:string[]=[]
  const services:Services={readMemory:async(job,_,__,config)=>{
    const {question,sources}=JSON.parse((job as {data:string}).data)
    const i=samples.findIndex(row=>row[0]===question)
    assert(!JSON.stringify(job).includes('Restricted label'))
    assert(!JSON.stringify(job).includes('Shelf'))
    assert.deepEqual(Object.keys(JSON.parse((job as {data:string}).data)),['question','sources'])
    const quick=config.effort==='off'
    seen.push(config.effort)
    const [,text,answer]=samples[i]
    const source=sources.findIndex((r:{text:string})=>r.text===text)+1
    const raw=quick&&i===miss?'{}':JSON.stringify({answer,source,other:0,question:answer?'':'Which source?'})
    return {raw,input:80,output:quick?20:70,ms:quick?15:50}
  },onFinding:()=>{}}
  return {services,seen}
}
async function run(count:number){
  let s=await setup()
  const {services}=double()
  for(let i=0;i<count;i++)s=await step(s,make(s,i).compare,services)
  return s
}

test('Reader trial · exact preview, scope, profile and approval precede both calls',async()=>{
  const s=await setup(),{services,seen}=double(),{compare,approve,use}=make(s,0)
  for(const patch of [{support:[]},{answer:'invented'},{version:'stale'},{project:'other'},{approved:false},
    {preview:{...compare.preview,context:['wrong']}},{provider:'astra'},{labels:true},{support:['other']}])
    await assert.rejects(step(s,{...compare,...patch} as ObjectiveAction,services))
  await assert.rejects(step(s,approve,services))
  await assert.rejects(step(s,use,services))
  await assert.rejects(step(s,{kind:'teachMemory',project:approve.project,version:approve.version,
    question:compare.question,target:compare.support[0],approved:true},services))
  assert.equal(seen.length,0)
  const next=await step(s,compare,services)
  await assert.rejects(step(next,compare,services))
  assert.deepEqual(seen,['medium','off'])
  assert(!JSON.stringify(next.goals[0].study).includes(compare.question))
  assert(!JSON.stringify(view(next)).includes(next.goals[0].study!.key))
  const controller=new AbortController()
  const read=services.readMemory!
  await assert.rejects(change(s,compare,now,controller.signal,{readMemory:async(...args)=>{
    controller.abort()
    return read(...args)
  }}))
  assert.equal(seen.length,3)
})

test('Reader trial · missing evidence is required, a miss withdraws, later use is optional and reversible',async()=>{
  const s=await run(3),{compare,approve}=make(s,3)
  assert.equal(view(s).study?.phase,'testing')
  await assert.rejects(step(s,approve))
  const bad=await step(s,compare,double(3).services)
  assert.equal(view(bad).study?.phase,'withdrawn')
  await assert.rejects(step(bad,approve))
  const ready=await step(s,compare,double().services)
  assert.equal(view(ready).study?.phase,'ready')
  assert.deepEqual(breakEven(view(ready).study!.pilot!.stats),{callsForTime:8,callsForTokens:8})
  const active=await step(ready,approve)
  const {use}=make(active,4),{seen,services}=double()
  await assert.rejects(step(active,make(s,1).use,services))
  await assert.rejects(step(active,{...use,verify:true} as ObjectiveAction,services))
  const next=await step(active,use,services)
  assert.deepEqual(seen,['off'])
  assert.equal(view(next).study?.monitored,1)
  assert.equal(display(next,now).spent.calls,9)
  assert.deepEqual(active.notes,next.notes)
  const stopped=await step(next,{kind:'stopReader',project:use.project,version:use.version})
  await assert.rejects(step(stopped,use,services))
  assert.equal(view(await step(active,use,double(4).services)).study?.phase,'withdrawn')
  const cleared=await step(stopped,{kind:'forgetMemoryStudy',project:use.project,version:use.version})
  assert.equal(view(cleared).study,undefined)
  assert.equal(view(await step(active,{kind:'forgetNote',id:use.preview.ids[0]})).study,undefined)
  assert.equal(view(pruned(active,now-1)).study,undefined)
  const manual=await step(active,{kind:'resources',selection:{draft:'rules',dependency:'rules'}})
  assert.equal(view(manual).study,undefined)
  await assert.rejects(step(manual,use,services))
})

test('Reader trial · encrypted restart preserves checks until expiry',async()=>{
  const s=await run(2),previous=process.env.PLANETARY_RUNTIME
  const root=mkdtempSync(join(tmpdir(),'planetary-reader-'))
  process.env.PLANETARY_RUNTIME=root
  let clock=now
  const open=()=>firstStore('first-owner',()=>clock)
  let store=open()
  try{
    store.saveWorkspace(s)
    store.close()
    store=open()
    assert.deepEqual(view(store.workspace()!).study,view(s).study)
    clock+=7*86400000
    assert(!store.workspace()!.goals[0].study)
  }finally{
    store.close()
    if(previous===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=previous
    rmSync(root,{recursive:true,force:true})
  }
})

test('Reader trial · cost gates, ties, citations and unsupported answers',()=>{
  assert.equal(directCandidate('oak bench',['oak bench','oak bench']),false)
  assert.equal(directCandidate('oak bench',['oak bench','bench']),true)
  assert(exactFinding({ids:['b','a'],answer:'red'},['a','b'],['red']))
  assert(!exactFinding({hold:'unsupported'},[],[]))
  for(const [output,ms] of [[76,1],[25,10],[75,9]]){
    const q=emptyQualification()
    for(let i=0;i<3;i++)observe(q,true,{output,ms},{output:100,ms:10})
    assert.equal(trialVerdict(q),output===75?'testing':'withdrawn')
  }
})

test('Prospective replay · choose before grading, count qualification and withdraw after a later miss',()=>{
  const runs=archive(),{steps,summary,coverage}=report(runs)
  assert.deepEqual(coverage.map(r=>r.eligible),[8,5,5])
  assert.deepEqual(summary.map(r=>[r.correct,r.unsafe,r.calls]),[[16,1,20],[14,5,20],[16,4,20],[17,1,23],[20,0,20],[15,4,23]])
  assert.deepEqual(steps.filter(s=>s.use).map(s=>s.case),[5,6,7,8,9,10])
  runs.quick[4].grade='citation'
  runs.astra=[]
  const alternative=replay(runs)
  assert.deepEqual(alternative.steps.slice(0,4),steps.slice(0,4))
  assert(alternative.steps[4].use&&alternative.steps[4].stopped)
  assert(!alternative.steps.slice(5).some(s=>s.use))
  assert.throws(()=>report(runs))
})
