import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { current, edit, day, brief, portfolio, type Portfolio } from '../src/first-owner.ts'
import { firstStore } from '../src/first-store.ts'
import { guide } from '../src/guidance.ts'
import { audit } from '../src/procedure.ts'
import { compareObserved, arms } from '../src/prospective.ts'
import { bank } from '../scripts/procedure-study.ts'
import { fresh, grant, runList, stream, prospectiveStudy } from '../scripts/prospective-study.ts'

const t=1820000000000
const add={kind:'addEvidence',slot:2,items:['Permit','Team','Budget','Date','Diagram']
  .map(claim=>({claim,state:'unknown' as const})),approved:true} as const
const use={kind:'useProcedure',generation:1,approved:true} as const
function show(p:Portfolio,now=t){
  return guide(p,0,current(p,0,now),now)
}
function answer(p:Portfolio,state:'yes'|'no'|'paused'){
  return edit(p,0,{kind:'answerEvidence',slot:2,...show(p).question!,state,approved:true},t)
}

test('Prospective reviews · separate grant, balanced orders, eligibility and interrupted reviews',()=>{
  const base=portfolio(t)
  assert.throws(()=>edit(base,0,grant,t,false))
  assert.throws(()=>edit(base,0,{...grant,varyOrder:false as true},t))
  assert.throws(()=>edit(base,0,{...grant,approved:false as true},t))
  const p=edit(base,0,grant,t)
  const sequence=p.evolution!.trial!.schedule
  assert.equal(sequence.length,24)
  assert(!sequence.slice(0,8).includes('candidate'))
  for(let i=8;i<24;i+=4)assert.deepEqual(sequence.slice(i,i+4).sort(),[...arms].sort())
  assert.throws(()=>edit(p,0,use,t))
  assert.throws(()=>edit(p,0,grant,t))
  assert.throws(()=>edit(p,0,{kind:'learnChecks',approved:true,usual:'first'},t))
  assert.throws(()=>edit(p,0,{kind:'allowGuidance',approved:true,skills:['clarification']},t))
  const old=edit(base,0,add,t)
  assert(!show(edit(old,0,grant,t)).evolved)
  const known=edit(p,0,{...add,items:add.items.map(x=>({...x,state:'yes'}))},t)
  assert.equal(known.evolution!.history.length,0)
  assert.equal(known.evolution!.sources.length,0)
  const opened=edit(p,0,add,t)
  assert.deepEqual(brief(opened,0,t),brief(old,0,t))
  assert(show(opened).evolved)
  assert(!show(opened,t+day).evolved)
  assert(!show(edit(opened,0,{kind:'stopEvolution'},t)).evolved)
  assert(!edit(opened,0,{kind:'forgetEvolution'},t).evolution)
  assert(!edit(opened,0,{kind:'correctEvidence',slot:2,item:1,state:'yes',approved:true},t).evolution)
  const paused=answer(opened,'paused')
  assert.equal(paused.evolution!.trial!.ended,'interrupted')
  assert.equal(paused.evolution!.history.length,0)
  const replaced=edit(opened,0,{kind:'quote',slot:2,name:'Next',base:60,fee:10,hours:2,reach:50,source:'Test'},t)
  assert.equal(replaced.evolution!.trial!.ended,'interrupted')
  const complete=answer(opened,'no')
  assert.equal(complete.evolution!.history[0].answers.filter(a=>a==='unseen').length,4)
  assert(!JSON.stringify(complete.evolution).includes('Diagram'))
})

test('Prospective reviews · assignments survive restart, parallel offers cannot take a turn, expiry clears history',()=>{
  const root=mkdtempSync(join(tmpdir(),'planetary-orders-'))
  const prev=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  let now=t
  const open=()=>firstStore('first-owner',()=>now)
  let book=open()
  try{
    const p=edit(fresh(109),0,add,t)
    const concurrent=edit(p,0,{...add,slot:1},t)
    assert.equal(concurrent.evolution!.sources.length,1)
    assert(!show(concurrent).evolved)
    const saved=answer(p,'yes')
    book.save(saved)
    book.close()
    book=open()
    assert.deepEqual(saved.evolution,book.initial.evolution)
    assert.deepEqual(show(saved).question,show(book.initial).question)
    assert.deepEqual(book.initial.evolution!.trial!.schedule,p.evolution!.trial!.schedule)
    now=t+day
    book.outcomes()
    assert(!book.initial.evolution)
  }finally{
    book.close()
    if(prev===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prev
    rmSync(root,{recursive:true,force:true})
  }
})

test('Prospective reviews · frozen proposal, conservative replay, observed costs, approval, limit and rollback',()=>{
  const group=bank()[2],key=10202
  const {before,after}=stream(group,key+812)
  let p=fresh(key+91721,false)
  for(const [i,x] of before.slice(0,8).entries())p=runList(p,x,i).p
  const initial=p.evolution!.generations[0]
  assert(initial.fitPassed)
  for(let j=8;j<24;j++){
    assert.throws(()=>edit(p,0,use,t+j))
    p=runList(p,before[j],j).p
  }
  const e=p.evolution!,g=e.generations[0],trial=e.trial!
  assert.equal(g.status,'ready')
  assert.deepEqual(initial.plan,g.plan)
  assert(audit(g.plan,g.simple,e.history.slice(8)).accepted)
  assert(trial.result?.accepted)
  assert.deepEqual(trial.result.counts.map(c=>c.settled),[2,1,0,4])
  const rows=e.history.slice(8)
  const assigned=trial.schedule.slice(8)
  assert(!compareObserved(assigned,rows.slice(1),g.plan).accepted)
  assert(!compareObserved(assigned.map(()=> 'candidate'),rows,g.plan).accepted)
  const missing=structuredClone(rows)
  missing[0].answers.fill('unseen')
  assert(!compareObserved(assigned,missing,g.plan).accepted)
  assert.throws(()=>edit(p,0,{...use,generation:2},t+24))
  const active=edit(p,0,use,t+24)
  const changed=runList(active,group.changed[0],24).p.evolution!
  assert.equal(changed.trial!.ended,'regression')
  assert.equal(changed.generations[0].status,'reverted')
  let steady=active
  for(const [i,x] of after.entries())steady=runList(steady,x,24+i).p
  assert.equal(steady.evolution!.history.length,32)
  assert.equal(steady.evolution!.trial!.ended,'limit')
  assert.equal(steady.evolution!.generations.length,1)
})

test('Prospective reviews · ordinary answers, deployment, losses and time-limited comparison',()=>{
  const result=prospectiveStudy()
  assert.deepEqual(result,JSON.parse(readFileSync(new URL('../benchmarks/prospective-v1.json',import.meta.url),'utf8')))
  assert(result.fresh.adopted>0&&result.fresh.netCost>0)
  assert.equal(result.fresh.changedWithdrawn,result.fresh.adopted)
  assert.equal(result.random.adopted,0)
})
