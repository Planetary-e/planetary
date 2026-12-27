import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'
import {candidate,correction} from '../src/eight/conversation-update.ts'
import {modify,propose} from '../src/eight/software.ts'
import {layout,projectRows} from '../src/tools/record-view.ts'
import {preview} from '../src/tools/software.ts'
import {blankView} from '../src/eight/tool-discovery.ts'
import {hour} from '../src/policy.ts'

test('EXP-163 · unchanged caption filter, missed withdrawal, separate hand correction and rollback',async()=>{
  const key=readFileSync(new URL('./eleven-fresh-key.json',import.meta.url))
  assert.equal(createHash('sha256').update(key).digest('hex'),'502329d791f2cf5b8b707dacaf5afc2022b31537b97b6736520f7fb698f5b16d')
  const {program,example}=JSON.parse(readFileSync(new URL('./fixtures/alpha11-prose-view.json',import.meta.url),'utf8'))
  const tool=await preview(program.code,program.name,example,undefined,'records-1')
  assert.deepEqual(tool.program,program)
  assert.equal(layout(program).guest,undefined)
  const project='captions'
  const pending=propose(undefined,project,'synthetic',0,tool,168*hour)
  const id=pending.software!.offer!.id
  // Owner-entered facts for project two's independent examples.
  const french={item:'Sextant',language:'French',onDisplay:true}
  const welsh={item:'Clock',language:'Welsh',onDisplay:true}
  const run={kind:'run' as const,id,input:french}
  await assert.rejects(modify(pending,project,run))
  let state=(await modify(pending,project,{kind:'adopt',id})).next!
  for(const input of [french,welsh])state=(await modify(state,project,{...run,input})).next!
  const active=()=>state.software!.active!
  const visible=()=>projectRows(active().program,active().result!.state)[0].rows
  assert.deepEqual(visible(),[welsh])
  state=(await modify(state,project,{kind:'edit',id,index:0,input:{...french,language:'Welsh'}})).next!
  assert.equal(visible().length,2)
  state=(await modify(state,project,{kind:'edit',id,index:0,input:french})).next!
  state=(await modify(state,project,{kind:'toggle',id})).next!
  await assert.rejects(modify(state,project,run))
  state=(await modify(state,project,{kind:'toggle',id})).next!
  assert.deepEqual(visible(),[welsh])

  // Post-hoc stress test. Record the original error without credit for repair.
  const withdrawn={...welsh,onDisplay:false}
  const change=candidate(active(),'Clock is off display.',JSON.stringify({patch:{item:'Clock',onDisplay:false},current:false}))!
  state=(await modify(state,project,{kind:'edit',id,index:1,input:withdrawn})).next!
  assert.deepEqual(visible(),[withdrawn])
  const prior=structuredClone(active().result!.state)
  // Post-study only. Exercise the new local proposal beside the hand repair.
  const proposal=await correction(active(),change,welsh)
  assert(proposal)
  assert.deepEqual(projectRows(proposal.program,prior)[0].rows,[french])
  assert.deepEqual(visible(),[withdrawn])
  assert(!await correction(active(),change,withdrawn))
  const corrected=await preview(JSON.stringify({purpose:'Manual comparison',views:[{
    title:'Current captions',show:['item','language','onDisplay'],groupBy:'language',
    where:{field:'onDisplay',op:'is',value:true}
  }]}),program.name,example,undefined,'records-1')
  state=propose(state,project,'owner',1,corrected,168*hour)
  const replacement=state.software!.offer!.id
  assert.deepEqual(visible(),[withdrawn])
  state=(await modify(state,project,{kind:'adopt',id:replacement})).next!
  assert.deepEqual(visible(),[french])
  assert.deepEqual(active().result!.state,prior)
  state=(await modify(state,project,{kind:'undo',id:replacement})).next!
  assert.deepEqual(visible(),[withdrawn])
  assert.deepEqual(active().result!.state,prior)
  assert(!(await modify(state,project,{kind:'undo',id})).next?.software?.active)
})

test('Post-study · a reviewer can express a grouping and a separate eligibility rule together',async()=>{
  const past=[1,2].map(at=>({source:'chatgpt' as const,at,message:'Batch '+at,answer:'Checked'}))
  const feedback=JSON.stringify({name:'Stock by depot',fields:{part:'string',depot:'string',received:'boolean'},
    groupBy:'depot',field:'received',op:'is',value:true})
  const {program}=await blankView(past,feedback,new AbortController().signal)
  const [view]=projectRows(program,{rows:[
    {part:'cap',depot:'West',received:true},{part:'ring',depot:'East',received:false},{part:'nut',depot:'East',received:true}
  ]})
  assert.equal(view.groupBy,'depot')
  assert.deepEqual(view.rows.map(r=>r.part),['nut','cap'])
})
