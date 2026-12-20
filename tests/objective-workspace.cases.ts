import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { mkdtempSync,rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { firstStore } from '../src/first-store.ts'
import { hour } from '../src/policy.ts'
import { change,display,fresh,type Services } from '../src/objective/workspace.ts'
import type { ObjectiveAction } from '../src/objective/contract.ts'
import { changeStudy } from '../src/tools/personal-advice.ts'

const t=Date.UTC(2026,11,20,11)
const goal='Build an independent open-source AI research consortium and find funding'
const criterion='A concept note and a second site'
const start={kind:'new',goal,criterion} as const
const signal=new AbortController().signal
const run=(state:ReturnType<typeof fresh>,cmd:ObjectiveAction,services:Services={})=>change(state,cmd,t,signal,services)
const draft={mode:'proceed' as const,criterion,strategy:'Check the private reference P1942',tasks:['Draft costs','Review constraints'],gap:'',question:''}
const response={draft,calls:1,input:420,output:100,ms:1000}

test('Objective workspace · approve a specific local payload, exclude disputes, erase derived outputs',async()=>{
  let state=await run(fresh(t),{kind:'addNote',text:'Research reference P1942 is available for internal review.'})
  state=await run(state,start)
  const {context,evidence}=display(state,t).current!
  const note=evidence.find(n=>n.text.includes('P1942'))!
  assert(note&&context.includes(note.text))
  assert(evidence.some(n=>n.state==='disputed'))
  assert(!evidence.some(n=>n.state!=='confirmed'&&context.includes(n.text)))
  const cmd={kind:'reason',approved:true,context} as const
  let calls=0
  const services:Services={reason:async request=>{
    calls++
    assert.deepEqual(request,{goal,criterion,context})
    return response
  }}
  await assert.rejects(run(state,{...cmd,context:[]},services))
  await assert.rejects(run(state,{...cmd,provider:'remote'} as ObjectiveAction,services))
  assert.equal(calls,0)
  await assert.rejects(run(state,cmd,{...services,clock:()=>t+120000}))
  assert.equal(calls,0)
  state=await run(state,cmd,services)
  assert.equal(calls,1)
  assert(display(state,t).current?.usage)
  state=await run(state,{kind:'forgetNote',id:note.id})
  assert(!JSON.stringify(state).includes('P1942'))
  assert(!display(state,t).current?.usage)
  await assert.rejects(run(state,cmd,services))
  assert.equal(calls,1)
})

test('Objective workspace · no automatic outreach, duplicate contact, permission inheritance or stale answer',async()=>{
  let s=await run(fresh(t),start)
  const c=display(s,t).current!.contacts.find(c=>c.name==='Bea')!
  const invite={kind:'invite',id:c.id,message:c.message,approved:true} as const
  let requests=0
  const services:Services={exchange:async recipient=>{
    requests++
    assert.deepEqual(Object.keys(recipient).sort(),['channel','id','message','name','skill'])
    assert(!JSON.stringify(recipient).includes('concept note'))
    return 'committed'
  }}
  await assert.rejects(run(s,{...invite,message:c.message+' and the project budget'},services))
  await assert.rejects(run(s,{...invite,approved:false} as unknown as ObjectiveAction,services))
  assert.equal(requests,0)
  s=await run(s,invite,services)
  const v=display(s,t).current!
  assert(v.report.includes('third test site'))
  assert(!JSON.stringify(s).includes('third test site'))
  await assert.rejects(run(s,invite,services))
  await assert.rejects(run(s,{kind:'confirm',criterion:'A new request'},services))
  assert.equal(requests,1)
  const after=display(s,t+hour/2).current!
  assert.equal(after.replies[0].status,'withdrawn')
  assert(!after.report.includes('third test site'))
  assert(!after.canFinish)
  assert(!display(s,t-1).current!.report.includes('third test site'))
})

test('Objective workspace · a grant excludes old projects, repeated objectives and unverified outcomes',async()=>{
  let s=await run(fresh(t),start)
  s=await run(s,{kind:'start',approved:true})
  assert(!display(s,t).current!.learningEligible)
  await assert.rejects(run(s,{kind:'finish',success:true,outcome:'Unverified'}))
  s=await run(s,{kind:'finish',success:false,outcome:'Abandoned'})
  assert.equal(s.learning?.rows.length,0)
  s=await run(s,{...start,goal:goal.toUpperCase()+'!'})
  assert(!display(s,t).current!.learningEligible)
  s=await run(s,{...start,goal:'Develop a fair test of battery lamp warranties'})
  assert(display(s,t).current!.learningEligible)
  s=await run(s,{kind:'finish',success:false,outcome:'Private outcome text'})
  assert.equal(s.learning?.rows.length,1)
  assert(!JSON.stringify(s.learning).includes('Private outcome text'))
  assert(!display(s,t+7*hour*24).learning)
  s=await run(s,{kind:'forgetLearning'})
  assert(!s.learning&&!s.goals.some(g=>g.grant))
})

test('Objective workspace · v13 vault upgrades, keeps private records separate and survives restart',async()=>{
  const prior=process.env.PLANETARY_RUNTIME
  const root=mkdtempSync(resolve(tmpdir(),'planetary-upgrade-'))
  process.env.PLANETARY_RUNTIME=root
  const open=()=>firstStore('first-owner',()=>t)
  let store=open()
  try{
    const study=changeStudy(undefined,{kind:'startPersonalAdvice',approved:true},t)
    store.savePersonal(study)
    store.close()
    store=open()
    assert.deepEqual(store.personal(),study)
    store.saveWorkspace(await run(fresh(t),start))
    store.save(store.initial)
    store.close()
    store=open()
    assert.equal(store.workspace()?.goals[0].goal,goal)
    assert.deepEqual(store.personal(),study)
    assert(!JSON.stringify([store.initial,store.tools(),store.outcomes()]).includes(goal))
    assert(!JSON.stringify(display(store.workspace()!,t)).includes(study!.secret))
    store.saveWorkspace(fresh(t))
    assert.deepEqual(store.personal(),study)
    assert(!store.workspace()?.goals.length)
  }finally{
    store.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})
