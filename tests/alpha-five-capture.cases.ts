import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { firstStore } from '../src/first-store.ts'
import { change,display,fresh,pruned,type Services,type Workspace } from '../src/objective/workspace.ts'
import { projectContext,withHeadings } from '../src/objective/memory-context.ts'
import type { ObjectiveAction,RecordAction } from '../src/objective/contract.ts'
import { now } from '../scripts/alpha-five-memory-order.ts'
import { captureBank,scoreCapture } from '../scripts/alpha-five-capture.ts'

const heading='Summer proof · revised colour plate',question='Which ink should we use?'
const note:RecordAction={kind:'record',text:'Choose juniper ink.',topic:'Colours',heading,source:'Restricted log',
  approved:true,category:'fact',attached:true,days:7,validDays:1,replace:''}
const step=(s:Workspace,c:ObjectiveAction,services:Services={})=>change(s,c,now,new AbortController().signal,services)
const view=(s:Workspace)=>display(s,now).current!
const goal={kind:'new',goal:'Arrange the poster printing.',criterion:'Make a print plan.'} as const
const blank=()=>step({...fresh(now),notes:[]},goal)
const saved=async()=>step(await blank(),note)
function preview(s:Workspace){
  const v=view(s)
  const base=projectContext(v.pool,question,v.id,'all')
  const action={kind:'lookup',question,project:v.id,broader:false,approved:true} as const
  return {plain:{...action,topics:'all' as const,...base.snapshot},
    enriched:{...action,topics:'headings' as const,...withHeadings(base,v.availableHeadings).snapshot}}
}

test('A heading requires an approved local project fact and remains separate from the passage and brief',async()=>{
  const s=await blank()
  for(const patch of [{approved:false},{attached:undefined},{category:'observation'},{category:'preference'},
    {category:'opinion'},{heading:null},{heading:' '},{heading:'a\nb'},{heading:'<|bad|>'},{heading:'a'.repeat(97)}]){
    await assert.rejects(step(s,{...note,...patch} as RecordAction))
  }
  const {attached,...unscoped}=note
  await assert.rejects(step(s,unscoped))
  const state=await saved()
  const v=display(state,now),w=v.current!
  assert.equal(v.notes[0].text,note.text)
  assert.equal(v.headings?.[v.notes[0].id],heading)
  const {availableHeadings,...ordinary}=w
  assert.deepEqual(availableHeadings,v.headings)
  assert(!JSON.stringify(ordinary).includes(heading))
  assert(!JSON.stringify(v.notes).includes(heading))
  assert.equal(v.spent.calls,0)
  const other=await step(state,{...goal,goal:'Host a cooking club.'})
  assert(!JSON.stringify(view(other)).includes(heading))
  assert(!JSON.stringify(view(other)).includes(note.text))
})

test('Only an exact project preview supplies headings to the reader and metadata cannot be quoted',async()=>{
  const s=await saved(),{plain,enriched}=preview(s)
  assert.deepEqual(enriched.ids,plain.ids)
  assert(!JSON.stringify(plain).includes(heading))
  let calls=0
  const services:Services={readMemory:async job=>{
    calls++
    const data=JSON.parse((job as {data:string}).data)
    assert.equal(data.sources[0].text,(calls===1?enriched:plain).context[0])
    assert(!JSON.stringify(job).includes(note.source))
    return {raw:JSON.stringify({answer:'Summer proof',source:1,other:0,question:''}),input:20,output:12,ms:15}
  },onFinding:r=>assert.deepEqual(r,{hold:'unsupported'})}
  for(const patch of [{ids:[]},{context:plain.context},{context:['alternate']},{labels:true},{broader:true},
    {topics:'all'},{version:'stale'},{approved:false},{project:'wrong'}])
    await assert.rejects(step(s,{...enriched,...patch} as ObjectiveAction,services))
  const manual=await step(s,{kind:'resources',selection:{draft:'rules',dependency:'rules'}})
  await assert.rejects(step(manual,enriched,services))
  assert.equal(calls,0)
  const next=await step(s,enriched,services)
  await step(next,plain,services)
  assert.equal(calls,2)
  assert.deepEqual(next.notes,s.notes)
  assert.equal(display(next,now).finding,undefined)
})

test('Forgetting, replacing, expiry or a dispute prevents reuse of an old heading',async()=>{
  const s=await saved(),id=s.notes[0].id
  const {enriched}=preview(s)
  const removed=await step(s,{kind:'forgetHeading',id})
  assert.deepEqual(removed.notes,s.notes)
  await assert.rejects(step(removed,{kind:'forgetHeading',id}))
  const {heading:_,...ordinary}=note
  const replacement=await step(s,{...ordinary,replace:id,text:'Use black ink.'})
  const forgotten=await step(s,{kind:'forgetNote',id})
  const expired=pruned(s,now+86400000)
  assert.equal(expired.notes[0].state,'outdated')
  const conflict=await step(s,{...ordinary,text:'Different ink.'})
  assert.equal(view(conflict).availableHeadings,undefined)
  const services:Services={readMemory:async()=>assert.fail('stale preview'),onFinding:()=>assert.fail()}
  for(const state of [removed,forgotten,replacement,expired,pruned(s,now-1)]){
    assert(!JSON.stringify(state).includes(heading))
    await assert.rejects(step(state,enriched,services))
  }
  await assert.rejects(step(conflict,enriched,services))
  const corrected=await step(s,{...note,replace:id,heading:'Winter proof'})
  assert(!JSON.stringify(corrected).includes(heading))
  await assert.rejects(step(corrected,enriched,services))
  await assert.rejects(step(s,enriched,{readMemory:async()=>({raw:'{}',input:12,output:4,ms:9}),
    clock:(()=>{let tick=0;return ()=>tick++?now+86400000:now})(),onFinding:()=>assert.fail()}))
})

test('Encrypted restart keeps an approved heading and a later clock rollback cannot restore it',async()=>{
  const s=await saved(),root=mkdtempSync(join(tmpdir(),'planetary-capture-'))
  const previous=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  let clock=now
  const open=()=>firstStore('first-owner',()=>clock)
  let store=open()
  try{
    store.saveWorkspace(s)
    store.close()
    store=open()
    assert.deepEqual(store.workspace()?.headings,s.headings)
    clock+=86400000
    assert(!store.workspace()?.headings)
    store.close()
    clock=now
    store=open()
    assert(!store.workspace()?.headings)
    assert.equal(store.workspace()?.notes[0].state,'outdated')
  }finally{
    store.close()
    if(previous===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=previous
    rmSync(root,{recursive:true,force:true})
  }
})

test('The capture comparison preserves candidates, separates wrong sources from span errors and scores abstention',async()=>{
  const {pairs,plain,enriched}=await captureBank()
  assert.equal(pairs.length,12)
  assert.equal(plain.v.pool.length,48)
  assert.equal(enriched.v.pool.length,48)
  for(const p of pairs){
    assert.deepEqual(p.ordinary.indices,p.capture.indices)
    assert.equal(p.ordinary.count,0)
    assert(p.capture.count>0)
    assert.equal(p.ordinary.snapshot.ids.length,p.capture.snapshot.ids.length)
  }
  assert.equal(scoreCapture({answer:'72 bottles',ids:['a']},'a','72'),'span')
  assert.equal(scoreCapture({answer:'72',ids:['b']},'a','72'),'citation')
  assert.equal(scoreCapture({answer:'72',ids:['a']},'a','72'),'correct')
  assert.equal(scoreCapture({hold:'missing'},undefined,''),'abstain')
  assert.equal(scoreCapture({hold:'unsupported'},undefined,''),'unsupported')
})

test('Secondary phrase audit requires whole values and never relaxes the exact key',async()=>{
  const {containsKey}=await import('../scripts/alpha-five-capture-report.ts')
  assert(containsKey('72 bottles','72'))
  assert(containsKey('the CLOCK tower','clock tower'))
  assert(containsKey('€62 per hour','€62'))
  assert(!containsKey('172 bottles','72'))
  assert(!containsKey('0.72','72'))
  assert(!containsKey('72.2','72'))
  assert(!containsKey('bay 71','bay 7'))
  assert(!containsKey('answer',''))
  assert.equal(scoreCapture({answer:'72 bottles',ids:['r']},'r','72'),'span')
})

test('A matching heading can prompt inspection without asserting that two passages contradict',async()=>{
  const {sharedHeadings}=await import('../src/objective/memory-context.ts')
  const s=await saved()
  const t=await step(s,{...note,heading:heading.toUpperCase(),topic:'Paper',text:'Choose recycled paper.'})
  const w=view(t)
  assert.equal(sharedHeadings(w.pool,w.availableHeadings).length,2)
  assert.deepEqual(sharedHeadings(w.pool.slice(0,1),w.availableHeadings),[])
  assert.deepEqual(sharedHeadings(w.pool),[])
  const q=await step(t,{kind:'forgetHeading',id:t.notes[0].id})
  assert.deepEqual(sharedHeadings(view(q).pool,view(q).availableHeadings),[])
})
