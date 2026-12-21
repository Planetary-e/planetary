import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { firstStore } from '../src/first-store.ts'
import { change,display,expiration,pruned,type Services } from '../src/objective/workspace.ts'
import type { Note,ObjectiveAction } from '../src/objective/contract.ts'
import { formatJob,startGemma,startQwen } from '../src/qwen.ts'
import { memoryEngine,standard } from '../src/objective/engines.ts'
import { lookupNotes } from '../src/objective/selection.ts'
import { readFinding } from '../src/objective/memory-reader.ts'
import { crowded,now,portfolio,step,trial,view } from '../scripts/alpha-five-memory-order.ts'

test('Memory processing is independent, local and preserves existing manual and Qwen choices',()=>{
  const m=memoryEngine(standard)
  assert.equal(m.start,startGemma)
  assert.equal(m.ceiling,448)
  assert.deepEqual(m.config,{effort:'medium',loop:false})
  assert.equal(memoryEngine({...standard,draft:'rules'}).start,undefined)
  assert.equal(memoryEngine({...standard,draft:'qwen'}).start,startQwen)
  assert.equal(memoryEngine({...standard,draft:'rules',memory:'thinking'}).ceiling,448)
  assert.equal(memoryEngine({...standard,memory:'rules'}).ceiling,0)
  assert.equal(memoryEngine({...standard,memory:'gemma'}).ceiling,192)
  assert.throws(()=>memoryEngine({...standard,memory:'external' as never}))
})

test('Lookup uses only the approved projection and returns an ephemeral citation',async()=>{
  const {s,project,questions}=await portfolio()
  const {question}=questions[0]
  const notes=lookupNotes(view(s).pool,question,project,false)
  const cmd={kind:'lookup',approved:true,question,project,broader:false,ids:notes.map(n=>n.id),context:notes.map(n=>n.text)} as const
  let calls=0,reported:unknown
  const services:Services={readMemory:async(job,_,start,config)=>{
    calls++
    assert.equal(start,startGemma)
    const formatted=formatJob(job,config)
    assert.equal(formatted.max_tokens,448)
    assert.equal(formatted.cache_prompt,false)
    assert.deepEqual(JSON.parse(formatted.messages[1].content),{question,sources:notes.map((n,i)=>({number:i+1,text:n.text}))})
    return {raw:JSON.stringify({answer:'mineral paint',source:notes.findIndex(n=>n.source==='gallery')+1,other:0,question:''}),
      input:200,output:280,ms:123}
  },onFinding:r=>{reported=r}}
  const submit=(a:ObjectiveAction,extra:Services={})=>change(s,a,now,new AbortController().signal,{...services,...extra})
  for(const patch of [{approved:false},{labels:true},{labels:false},{broader:null},{ids:[]},{context:['inserted']},{project:'another'},{prompt:'injection'}]){
    await assert.rejects(submit({...cmd,...patch} as ObjectiveAction))
  }
  const manual=await step(s,{kind:'resources',selection:{...standard,memory:'rules'}})
  await assert.rejects(change(manual,cmd,now,new AbortController().signal,services))
  assert.equal(calls,0)
  await assert.rejects(submit(cmd,{clock:()=>calls?now+120000:now}))
  assert.equal(reported,undefined)
  const next=await submit(cmd)
  assert.deepEqual(reported,{answer:'mineral paint',ids:[questions[0].target]})
  assert.deepEqual(next,{...s,spent:{input:200,output:280,ms:123,calls:1}})
  assert.equal(display(next,now).finding,undefined)
})

test('Citation boundaries reject metadata, invented statements and duplicate references',()=>{
  const notes:Note[]=[{text:'Reported by Bea · Ada refused a photo.',source:'Studio',state:'confirmed',id:'a',until:now+1,
    claim:{speaker:'Bea',subject:'Ada',object:'photo',quote:'Ada refused a photo.',status:'denied',use:'evidence'}}]
  const parse=(patch:object)=>readFinding(JSON.stringify({answer:'Ada',source:1,other:0,question:'',...patch}),notes)
  for(const patch of [{answer:'Bea'},{answer:'agreed'},{other:1},{source:0},{other:-1},{source:2},{extra:true},{question:'Why?'}])
    assert.deepEqual(parse(patch),{hold:'unsupported'})
  assert.deepEqual(parse({answer:'',source:0,question:'Which image?'}),{hold:'missing'})
  const project={...notes[0],project:'a'}
  const hidden=[{...project,project:'b'},{...project,state:'outdated' as const},{...project,state:'disputed' as const},
    {...project,claim:{...project.claim!,use:'inspect' as const}}]
  assert.deepEqual(lookupNotes([project,...hidden,...notes],'Ada','a',false),[project])
  assert.deepEqual(lookupNotes([...hidden,...notes],'Ada','a',true),notes)
})

test('Evolver freezes before evaluation, requires distinct evidence and approval, and withdraws after a miss',async()=>{
  const {original,active,ready,withdrawn,metrics,questions}=await trial()
  assert.equal(view(withdrawn).study!.phase,'withdrawn')
  assert.deepEqual(metrics.map(x=>[x.before,x.after]),[[0,6],[2,0],[3,3]])
  const project=original.selected!,s=await step(original,{kind:'startMemoryStudy',project,approved:true})
  const version=view(s).study!.version
  const teach={kind:'teachMemory',project,approved:true,version,...questions[0]} as const
  await assert.rejects(step(s,{kind:'approveMemory',project,version,approved:true}))
  const trained=await step(s,teach)
  await assert.rejects(step(trained,teach))
  await assert.rejects(step(trained,{...teach,question:'Different gallery question'}))
  await assert.rejects(step(ready,{kind:'approveMemory',project,version,approved:true}))
  await assert.rejects(step(trained,{...teach,target:'unknown'}))
  assert(!JSON.stringify(active.goals[0].study).includes(questions[0].question))
  assert(!JSON.stringify(display(active,now)).includes(active.goals[0].study!.key))
  assert(!active.spent)
  const missed=await step(active,{...teach,version:view(active).study!.version,question:'Unexpected synonym'})
  assert.equal(view(missed).study!.phase,'withdrawn')
  const other=await step(active,{kind:'new',goal:'Another independent project.',criterion:''})
  assert.equal(view(other).study,undefined)
  assert.equal(view(await step(active,{kind:'forgetNote',id:questions[0].target})).study,undefined)
  assert.equal(view(pruned(active,now-1)).study,undefined)
  assert.equal(view(pruned(active,expiration(active)!)).study,undefined)
})

test('Encrypted restart keeps the trial and processing preference, with no silent renewal',async()=>{
  const {active}=await trial(),previous=process.env.PLANETARY_RUNTIME
  const root=mkdtempSync(join(tmpdir(),'planetary-memory-study-'))
  process.env.PLANETARY_RUNTIME=root
  let clock=now
  const open=()=>firstStore('first-owner',()=>clock)
  let store=open()
  try{
    store.saveWorkspace(await step(active,{kind:'resources',selection:{...standard,memory:'rules'}}))
    store.close()
    store=open()
    assert.equal(view(store.workspace()!).memoryLimit,0)
    assert.equal(view(store.workspace()!).study?.phase,'active')
    clock+=7*86400000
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

test('Including source labels is one explicit approval with a server-checked preview',async()=>{
  const {s,project,questions}=await portfolio()
  const {question}=questions[0]
  const notes=lookupNotes(view(s).pool,question,project,false)
  const context=notes.map(n=>'Source: '+n.source+' · '+n.text)
  const cmd={kind:'lookup',approved:true,question,project,broader:false,ids:notes.map(n=>n.id),context} as const
  let calls=0
  const services:Services={readMemory:async job=>{
    calls++
    const {sources}=JSON.parse(formatJob(job).messages[1].content)
    assert.deepEqual(sources.map((x:{text:string})=>x.text),context)
    return {raw:'{}',input:301,output:25,ms:20}
  },onFinding:r=>assert.deepEqual(r,{hold:'unsupported'})}
  const submit=(a:ObjectiveAction)=>change(s,a,now,new AbortController().signal,services)
  await assert.rejects(submit(cmd))
  await assert.rejects(submit({...cmd,labels:true,context:[...context].reverse()}))
  assert.equal(calls,0)
  const next=await submit({...cmd,labels:true})
  assert.equal(calls,1)
  assert.deepEqual(next,{...s,spent:{input:301,output:25,ms:20,calls:1}})
})

test('Independent crowded bank keeps the ranking regression and checks all four positions',async()=>{
  const {active}=await trial()
  const {count,rows}=await crowded(active)
  assert.equal(count,54)
  assert.deepEqual(rows.map(x=>[x.before,x.after]),[[4,2],[2,2],[1,1],[1,3],[2,4]])
})
