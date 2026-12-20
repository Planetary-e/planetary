import test from 'node:test'
import assert from 'node:assert/strict'
import { hour } from '../src/policy.ts'
import { collectEffort, effort, reading } from '../scripts/workshop-observation.ts'
import { arms, episode, history, rehearse, resolve } from '../scripts/workshop-effort.ts'
import { calendar, summarize, financeChecklist } from '../scripts/workshop-cost.ts'
import { roles } from '../scripts/workshop-community.ts'

const email={arm:'email' as const,completed:true,outcome:'A',elapsedMs:61000,reportedMs:60000}
const planetary={...email,arm:'planetary' as const}

test('Workshop effort · distinguish missing from zero and never double count waiting or thinking',()=>{
  const entry=reading('10 20 12 30 1 4 0 0',60000)
  const sheet={organizer:entry,contributor:entry,venue:entry}
  const [a,b]=effort([{...email,sheet},{...email,completed:false,sheet},{...planetary,completed:false,sheet}])
  assert.equal(a.secondsPerCompletion,180)
  assert.equal(a.byRole[0].seconds,60)
  assert.equal(a.byRole[0].interruptions,2)
  assert.equal(b.personSeconds,90)
  assert.equal(b.secondsPerCompletion,null)
  for(const partial of ['', '0 ? ? 0 0 0 0 0']){
    assert.equal(effort([{...email,sheet:{...sheet,venue:reading(partial,60000)}}])[0].personSeconds,null)
  }
  assert.equal(reading('0 0 0 0 0 0 0 0',100).active,0)
  for(const bad of ['10 20 21 5 0 0 0 0','20 50 0 5 0 0 0 0','name','0 0 0 0 -1 0 0 0'])
    assert.throws(()=>reading(bad,60000))
})

test('Workshop effort · a refusal or disclosure stops observation and invalid input never reaches summary',async()=>{
  for(const outcome of ['declined','stopped','disclosure']){
    assert.equal(await collectEffort([email,{...planetary,outcome}],async()=>{throw Error('prompted')}),undefined)
  }
  for(const last of ['stop','private text']){
    let calls=0
    assert.equal(await collectEffort([email,planetary],async()=>++calls===3?last:'1 2 1 0 0 0 0 0'),undefined)
    assert.equal(calls,3)
  }
  const result=await collectEffort([planetary,email],async()=> '1 2 1 0 0 0 0 0')
  assert.deepEqual(result?.map(r=>r.secondsPerCompletion),[9,9])
})

test('Workshop replay · previous notes need fresh authority and never acquire longer life on correction',()=>{
  const h=history()
  try{
    h.review(episode(0),100)
    assert(!h.read(101,false).prior)
    assert(h.read(101,true).prior?.includes('green'))
    h.review(episode(6),hour)
    assert(h.read(hour,true).prior?.includes('blue'))
    assert(h.read(hour,true).limit?.includes('55'))
    assert.deepEqual(h.read(24*hour+100,true),{limit:undefined,prior:undefined})
  }finally{h.close()}
})

test('Workshop replay · role separation, manual parity, independent key and safety stops',async()=>{
  const picks=(letters:string)=>({decision:{letters,input:12,output:2,ms:1}})
  for(let i=0;i<12;i++){
    const {cards,stop}=episode(i)
    const valid=[...'ABC'].filter(id=>roles.every(role=>cards[role].valid.includes(id)))
    const votes={organizer:picks(cards.organizer.valid),contributor:picks(cards.contributor.valid),venue:picks(cards.venue.valid)}
    for(const arm of arms){
      const {choice,requested}=resolve(arm,votes,stop)
      assert.equal(choice,stop?'':valid.join(''))
      if(stop==='decline')assert(!requested)
      assert(!resolve(arm,votes,'withdraw').choice)
    }
  }
  const rows=await rehearse(async job=>{
    assert.equal(['Private finance','Private rota','Private calendar'].filter(id=>job.data.includes(id)).length,1)
    assert(!job.data.includes('example.test')&&!job.data.includes('You may share'))
    if(job.data.includes('Private calendar'))assert(!job.data.includes('draft'))
    if(job.data.includes('staffing.'))assert(job.data.includes('Private rota'))
    if(job.data.includes('approved ceiling'))assert(job.data.includes('Private finance'))
    return picks('A').decision
  })
  const results=summarize(rows)
  assert.deepEqual(results.map(r=>r.feasible),[7,7,7,7,7])
  assert.equal(results[0].assistant.calls,0)
  assert.equal(results[0].completed,results[2].completed)
  assert.equal(results[0].wrong,results[2].wrong)
  assert.equal(results[0].observedPersonSeconds,null)
  assert.throws(()=>summarize(rows.slice(1)))
  const onTime=calendar(rows[0],[[0,0],[0,200],[0,1199]],0)
  assert.equal(onTime.wait,1199)
  assert(onTime.inTime)
  assert(!calendar(rows[0],[[0,0],[0,200],[0,1200]],0).inTime)
})

test('Workshop finance control · charge fees, reject too few seats and decline unfamiliar wording',()=>{
  for(let i=0;i<12;i++){
    const card=episode(i).cards.organizer
    assert.equal(financeChecklist(card.facts),card.valid)
    assert.equal(financeChecklist(card.facts.replace('plus','excluding')),undefined)
  }
  const header='Current spending limit €55 including fees. Require 15 seats or more.'
  assert.equal(financeChecklist([header,'A. €54 plus €2 fee, 16 seats','B. €55 plus €0 fee, 15 seats',
    'C. €10 plus €3 fee, 14 seats'].join('\n')),'B')
})
