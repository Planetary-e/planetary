import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { firstStore } from '../src/first-store.ts'
import { change,display,expiration,pruned,type Services } from '../src/objective/workspace.ts'
import { startGemma } from '../src/qwen.ts'
import { otherMatches,projectContext,topicGap } from '../src/objective/memory-context.ts'
import { checkAction,examples,grade,heldOut,submit,teachExamples } from '../scripts/alpha-five-context.ts'
import { now,view } from '../scripts/alpha-five-memory-order.ts'
import type { Note,ObjectiveAction } from '../src/objective/contract.ts'

const raw=(answer:string,source:number)=>JSON.stringify({answer,source,other:0,question:answer?'':'Which record?'})
const usage=(reply:string)=>({raw:reply,input:80,output:40,ms:100})
function double(reply:(i:number)=>string){
  const seen:string[][]=[]
  const services:Services={readMemory:async(job,_,start,config)=>{
    assert.equal(start,startGemma)
    assert.deepEqual(config,{effort:'medium',loop:false})
    assert(!JSON.stringify(job).includes('Private'))
    const {sources}=JSON.parse((job as {data:string}).data)
    seen.push(sources.map((x:{text:string})=>x.text))
    return usage(reply(seen.length))
  }}
  return {services,seen}
}
async function readyTrial(){
  const {s,items,project,version}=await teachExamples()
  let state=s
  for(const item of items.slice(2)){
    const cmd=checkAction(state,item)
    const {seen,services}=double(i=>i===1?raw('',0):raw(item.answer,cmd.candidate.ids.indexOf(item.target)+1))
    state=await submit(state,cmd,services)
    assert.deepEqual(seen,[cmd.plain.context,cmd.candidate.context])
    await assert.rejects(submit(state,cmd,services))
    assert.equal(seen.length,2)
  }
  assert.equal(view(state).study?.phase,'ready')
  assert.deepEqual(state.spent,{calls:4,input:320,output:160,ms:400})
  const active=await submit(state,{kind:'approveMemory',approved:true,project,version})
  assert.equal(view(active).study?.phase,'active')
  return {state,active,project,version,items}
}

test('Context methods learn only from distinct, approved project examples and freeze before testing',async()=>{
  const {s,items,project}=await examples()
  const a=await submit(s,{kind:'startContextStudy',approved:true,project})
  const version=view(a).study!.version
  const cmd={kind:'teachContext',approved:true,project,version,question:'Which Roan badge?',target:items[0].target} as const
  const first=await submit(a,cmd)
  await assert.rejects(submit(first,{...cmd,question:'Give me the Roan badge colour.'}))
  await assert.rejects(submit(first,{...cmd,question:'What is the badge colour?',target:items[1].target}))
  await assert.rejects(submit(first,{...cmd,kind:'teachMemory'}))
  await assert.rejects(submit(first,{...cmd,version:'stale'}))
  await assert.rejects(submit(first,{...cmd,project:'elsewhere'}))
  await assert.rejects(submit(first,{kind:'approveMemory',approved:true,project,version}))
  assert.equal(first.spent,undefined)
  const {s:frozen}=await teachExamples()
  const study=view(frozen).study!
  assert.equal(study.phase,'testing')
  assert.equal(study.context!.minimum,1)
  assert(!JSON.stringify(study).includes('Roan'))
  assert(!JSON.stringify(display(frozen,now)).includes(frozen.goals[0].study!.key))
  assert(!JSON.stringify(frozen).includes(items[0].question))
  await assert.rejects(submit(frozen,{...cmd,version:study.version}))
})

test('Paired approval validates both previews before either call and checks expiry and cancellation between calls',async()=>{
  const {s,items}=await teachExamples()
  const cmd=checkAction(s,items[2])
  const {services,seen}=double(()=>raw('',0))
  for(const patch of [{approved:false},{version:'stale'},{target:items[0].target},{candidate:cmd.plain},
    {plain:{...cmd.plain,ids:[]}},{candidate:{...cmd.candidate,context:['fake']}},{project:'elsewhere'},
    {answer:'unknown'},{labels:true},{question:items[0].question},{plain:{...cmd.plain,labels:true}}]){
    await assert.rejects(submit(s,{...cmd,...patch} as ObjectiveAction,services))
  }
  assert.equal(seen.length,0)
  await assert.rejects(submit(s,cmd,{...services,clock:()=>seen.length?now+120000:now}))
  assert.equal(seen.length,1)
  const ctrl=new AbortController()
  let calls=0
  await assert.rejects(change(s,cmd,now,ctrl.signal,{readMemory:async()=>{
    calls++;ctrl.abort();return usage(raw('',0))
  }}))
  assert.equal(calls,1)
  assert.equal(view(s).study?.checks,0)
  assert.equal(s.spent,undefined)
})

test('Only a correct excerpt with the sole right citation earns credit, even when both previews contain the answer',async()=>{
  const {s,items,project,version}=await teachExamples()
  const cmd=checkAction(s,items[2])
  const good=raw(cmd.answer,cmd.candidate.ids.indexOf(cmd.target)+1)
  const baseline=raw(cmd.answer,cmd.plain.ids.indexOf(cmd.target)+1)
  const tied=await submit(s,cmd,double(i=>i===1?baseline:good).services)
  assert.equal(view(tied).study!.wins,0)
  for(const bad of [raw('',0),raw(cmd.answer,0),raw(cmd.answer.slice(0,1),cmd.candidate.ids.indexOf(cmd.target)+1),'{}']){
    const next=await submit(s,cmd,double(i=>i===1?baseline:bad).services)
    assert.equal(view(next).study?.phase,'withdrawn')
    assert.match(view(next).nextMemoryCheck!,/original answer passed/)
    await assert.rejects(submit(next,{kind:'approveMemory',project,version,approved:true}))
  }
  assert.equal(grade({hold:'missing'},undefined,''),'abstain')
  assert.equal(grade({hold:'unsupported'},undefined,''),'unsupported')
  assert.equal(grade({answer:'R',ids:['a','b']},'a','R'),'wrong')
  assert.equal(grade({answer:'R',ids:['b']},'a','R'),'wrong')
})

test('Topic use is per call and scoped, unsupported output and owner feedback each stop the method',async()=>{
  const {state,active,project,version,items}=await readyTrial()
  const {question}=items[0]
  const pool=view(active).pool
  const candidate=projectContext(pool,question,project,1)
  const cmd={kind:'lookup',approved:true,question,project,version,topics:'adaptive',broader:false,...candidate.snapshot} as const
  const first=items[0]
  const reviewed=double(i=>i===1?raw(first.answer,candidate.snapshot.ids.indexOf(first.target)+1):raw('',0))
  reviewed.services.onFinding=f=>assert.deepEqual(f,{hold:'unconfirmed'})
  const held=await submit(active,{...cmd,verify:true},reviewed.services)
  assert.deepEqual(reviewed.seen,[candidate.snapshot.context,candidate.snapshot.context])
  assert.deepEqual(view(held).study,view(active).study)
  const {seen,services}=double(()=>raw('roan',1))
  services.onFinding=f=>assert.deepEqual(f,{hold:'unsupported'})
  await assert.rejects(submit(state,cmd,services))
  const unchanged='What are the badge colours?'
  await assert.rejects(submit(active,{...cmd,question:unchanged,
    ...projectContext(pool,unchanged,project,1).snapshot},services))
  for(const patch of [{broader:true},{labels:true},{version:'bad'},{topics:'invalid'},{approved:false}])
    await assert.rejects(submit(active,{...cmd,...patch} as ObjectiveAction,services))
  assert.equal(seen.length,0)
  const next=await submit(active,cmd,services)
  assert.equal(view(next).study?.phase,'withdrawn')
  await assert.rejects(submit(next,cmd,services))
  const plain=projectContext(pool,question,project,'plain')
  await submit(active,{kind:'lookup',approved:true,question,project,broader:false,...plain.snapshot},services)
  assert.deepEqual(seen,[candidate.snapshot.context,plain.snapshot.context])
  const reported=await submit(active,{kind:'reportContextMiss',project,version})
  assert.equal(view(reported).study?.phase,'withdrawn')
  const erased=await submit(reported,{kind:'forgetMemoryStudy',project,version})
  assert(!JSON.stringify(erased).includes(version))
  assert.deepEqual(erased.notes,active.notes)
})

test('Changing the engine, losing a record, rolling time back and expiry retire a context trial, including across restart',async()=>{
  const {active,items}=await readyTrial()
  assert.match(view(active).study!.context!.engine,/gemma-4-E4B-it-Q4_K_M.*medium.*448/)
  const quick=await submit(active,{kind:'resources',selection:{draft:'gemma',dependency:'gemma',memory:'gemma'}})
  assert.equal(view(quick).study,undefined)
  const manual=await submit(active,{kind:'resources',selection:{draft:'rules',dependency:'rules'}})
  assert.equal(view(manual).study,undefined)
  await assert.rejects(submit(manual,{kind:'startContextStudy',project:manual.selected!,approved:true}))
  assert.equal(view(await submit(active,{kind:'forgetNote',id:items[1].target})).study,undefined)
  assert.equal(pruned(active,now-1).goals[0].study,undefined)
  const previous=process.env.PLANETARY_RUNTIME
  const root=mkdtempSync(join(tmpdir(),'planetary-topic-'))
  process.env.PLANETARY_RUNTIME=root
  let clock=now
  const open=()=>firstStore('first-owner',()=>clock)
  let store=open()
  try{
    store.saveWorkspace(active)
    store.close()
    store=open()
    assert.deepEqual(view(store.workspace()!).study,view(active).study)
    clock=expiration(active)!
    assert(!store.workspace()!.goals[0].study)
    clock=now
    assert(!store.workspace()!.goals[0].study)
  }finally{
    store.close()
    if(previous===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=previous
    rmSync(root,{recursive:true,force:true})
  }
})

test('A project topic can recover one overlooked note without revealing labels, private claims or unrelated topics',async()=>{
  const n=(id:string,text:string,topic:string):Note=>({id,topic,text,project:'p',source:'Private '+id,state:'confirmed',until:now+1000})
  const pool=Array.from({length:5},(_,i)=>n(String(i),'Harbour tide boat berth pier slip dock schedule '+i,'report '+i))
  const question='Harbour tide boat berth pier slip dock schedule dune aurora'
  const wanted=n('wanted','Meet at noon.','dune aurora')
  const other={...wanted,project:'x',id:'other',topic:'dune aurora boat'}
  const hidden={...wanted,id:'hidden',state:'disputed' as const,topic:'dune aurora pier'}
  pool.push(wanted,other,hidden)
  const plain=projectContext(pool,question,'p','plain')
  const adapted=projectContext(pool,question,'p',2)
  assert.equal(topicGap(wanted,question),2)
  assert(!plain.snapshot.ids.includes(wanted.id))
  assert.deepEqual(adapted.notes.slice(0,3),plain.notes.slice(0,3))
  assert.equal(adapted.notes[3],wanted)
  assert(!JSON.stringify(adapted.snapshot).includes('Private'))
  assert.deepEqual(projectContext(pool,question,'p',3).snapshot,plain.snapshot)
  const held=await heldOut()
  assert.equal(held.pool.length,58)
  assert.equal(held.samples.length,10)
})

test('Local inspection finds omitted matches without extending inference or exposing unapproved notes',async()=>{
  const {pool,samples,project,ids}=await heldOut()
  const {question}=samples[3]
  const {notes,snapshot}=projectContext(pool,question,project,'plain')
  const target=pool.find(n=>n.id===ids[3][1])!
  assert(!snapshot.ids.includes(target.id))
  const hidden:Note[]=[
    {...target,id:'foreign',project:'elsewhere'},
    {...target,id:'private',claim:{speaker:'Jo',subject:'pack',object:'R2',quote:target.text,status:'asserted',use:'inspect'}},
    {...target,id:'uncertain',claim:{speaker:'Jo',subject:'pack',object:'R2',quote:target.text,status:'uncertain',use:'evidence'}},
    {...target,id:'stale',state:'outdated'},
    {...target,id:'disputed',state:'disputed'},
    {...target,id:'global',project:undefined}
  ]
  const matches=otherMatches([...pool,...hidden],question,project,notes)
  assert(matches.includes(target))
  assert(!matches.some(n=>hidden.includes(n)||notes.includes(n)))
  assert(!snapshot.context.includes(target.text))
  assert.equal(notes.length,4)
})

test('Topic threshold reflects personal corrections, with no inference or change to the original notes',async()=>{
  const {s,items,project}=await examples()
  const records=['Red orchard survey','Blue workshop'].map((topic,i)=>({
    ...s.notes.find(n=>n.id===items[i].target)!,topic
  }))
  const initial=await submit({...s,notes:records},{kind:'startContextStudy',approved:true,project})
  let next=initial
  for(const record of records)next=await submit(next,{kind:'teachContext',approved:true,project,
    version:view(initial).study!.version,target:record.id,question:'Which colour for '+record.topic+'?'})
  assert.equal(view(next).study!.context!.minimum,2)
  assert.deepEqual(next.notes,initial.notes)
  assert(!next.spent)
})
