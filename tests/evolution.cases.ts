import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { current, edit, day, brief, portfolio, type Portfolio } from '../src/first-owner.ts'
import { firstStore } from '../src/first-store.ts'
import { guide } from '../src/guidance.ts'
import { liveEvolution, proposal } from '../src/evolution.ts'
import { rehearsal } from '../src/procedure-rehearsal.ts'
import { audit, compare, diagnose, ends, order, original, parseProcedure, stress, type Example } from '../src/procedure.ts'
import { bank, procedureStudy, train, review } from '../scripts/procedure-study.ts'
import { shortlist } from '../src/project-brief.ts'
import { eligibleView } from '../src/owner-router.ts'

const t=1820000000000
const tour={kind:'startEvolution',tour:true,auto:false,approved:true} as const
const use={kind:'useProcedure',generation:1,approved:true} as const
function start(){
  return edit(edit(portfolio(t),0,tour,t),0,use,t)
}
function add(p:Portfolio){
  const words=['Permission','Team','Budget','Date','Diagram']
  return edit(p,0,{kind:'addEvidence',slot:2,items:words.map(s=>({claim:s+' confirmed',state:'unknown'})),approved:true},t+1)
}
function question(p:Portfolio,now=t+1){
  return guide(p,0,current(p,0,now),now).question!
}
function answer(p:Portfolio,state:'yes'|'no'|'paused'){
  return edit(p,0,{kind:'answerEvidence',slot:2,...question(p),state,approved:true},t+1)
}
test('Procedure evolution · grant, immutable interpreter, method identity and no connected authority',()=>{
  const base=portfolio(t)
  assert.throws(()=>edit(base,0,tour,t,false))
  assert.throws(()=>edit(base,0,{...tour,auto:true},t))
  assert.throws(()=>edit(base,0,{...tour,approved:false as true},t))
  const ready=edit(base,0,tour,t)
  assert.throws(()=>edit(ready,0,{...use,generation:2},t))
  assert.throws(()=>edit(ready,0,use,t,false))
  assert.throws(()=>edit(ready,0,{kind:'learnChecks',approved:true,usual:'first'},t))
  assert.throws(()=>edit(ready,0,{kind:'allowGuidance',approved:true,skills:['clarification']},t))
  assert.throws(()=>edit(ready,0,{kind:'forgetEvolution'},t,false))
  assert.deepEqual(parseProcedure(proposal),proposal)
  for(const plan of [null,{...proposal,execute:'send'},{...proposal,no:['first','share']},
    {...proposal,yes:['first']},{...proposal,when:'secret'}])assert.throws(()=>parseProcedure(plan))
  const p=start()
  assert.throws(()=>edit(p,0,use,t))
  assert(!liveEvolution(p,t-1))
  assert(!liveEvolution(p,t+day))
  assert(!edit(p,0,{kind:'erase'},t).evolution)
  assert(!edit(p,0,{kind:'forgetEvolution'},t).evolution)
  assert.equal(question(edit(add(base),0,tour,t+1)).item,0)
})

test('Procedure evolution · real order, exact question, eligibility, scope and removal',()=>{
  const p=add(start()),base=add(portfolio(t))
  assert.equal(question(p).item,2)
  assert.equal(question(base).item,0)
  assert.equal(question(answer(p,'yes')).item,3)
  assert(!JSON.stringify(p.evolution).includes('Permission confirmed'))
  assert.deepEqual(current(p,0,t+1),current(base,0,t+1))
  assert.deepEqual(shortlist(p,0,t+1),shortlist(base,0,t+1))
  assert.deepEqual(brief(p,0,t+1),brief(base,0,t+1))
  assert.deepEqual(eligibleView(p.projects[0],0,t+1),eligibleView(base.projects[0],0,t+1))
  assert.throws(()=>edit(p,0,{kind:'answerEvidence',slot:2,...question(base),state:'no',approved:true},t+1))
  const revoked=edit(p,0,{kind:'stopEvolution'},t+1)
  assert.equal(question(revoked).item,0)
  assert.equal(question(p,t+day).item,0)
  assert(!edit(p,0,{kind:'correctEvidence',slot:2,item:0,state:'yes',approved:true},t+1).evolution)
  assert(!edit(p,0,{kind:'forgetEvidence',slot:2,approved:true},t+1).evolution)
  const before=add(portfolio(t))
  const late=edit(edit(before,0,tour,t+2),0,use,t+2)
  assert.equal(question(late,t+2).item,0)
  const connected=edit(p,0,{kind:'answerEvidence',slot:2,...question(base),state:'yes',approved:true},t+1,false)
  assert(!connected.evolution)
})
test('Procedure evolution · unfamiliar checklists keep ordinary order and supply no regression evidence',()=>{
  for(const words of [['Plan','Poster','Budget','Diagram'],['Permit','Team','Budget']]){
    const p=edit(start(),0,{kind:'addEvidence',slot:2,items:words.map(claim=>({claim,state:'unknown'})),approved:true},t+1)
    assert.equal(question(p).item,0)
    assert.equal(p.evolution!.outOfScope,1)
    const result=answer(answer(answer(p,'yes'),'yes'),'no')
    assert.equal(result.evolution!.history.length,12)
    assert.equal(result.evolution!.generations[0].status,'active')
  }
})
test('Procedure evolution · avoidable failure withdraws, partial evidence and impossible tasks do not teach blame',()=>{
  const p=add(start())
  for(const state of ['no','paused'] as const){
    const partial=answer(p,state)
    assert.equal(partial.evolution!.history.length,12)
    assert.equal(partial.evolution!.generations[0].status,'active')
  }
  const both=answer(answer(p,'yes'),'yes')
  const known=answer(both,'no')
  assert.equal(known.evolution!.generations[0].status,'reverted')
  assert.equal(known.evolution!.history.length,12)
  const clear=answer(answer(answer(both,'yes'),'yes'),'yes')
  assert.equal(clear.evolution!.generations[0].status,'active')
  assert.equal(diagnose(clear.evolution!.history.slice(-1)).impossible,1)
  const rows=rehearsal()
  assert(!stress(proposal,rows).broken)
  assert(stress(original,rows).broken>0)
  assert(!audit(original,original,rows).accepted)
})
test('Procedure evolution · partial failures cannot give fictitious gains against unseen checks',()=>{
  let p=add(edit(portfolio(t),0,{...tour,tour:false},t))
  p=answer(answer(p,'yes'),'no')
  const [row]=p.evolution!.history
  assert.deepEqual(row.answers,['yes','no','unseen','unseen','unseen'])
  assert.equal(compare(original,ends,[row]).gains,0)
  assert.equal(compare(ends,original,[row]).losses,1)
  assert.equal(diagnose([row],ends).unidentified,1)
  assert.equal(diagnose([row],ends).avoidable,0)
  assert.equal(answer(add(edit(portfolio(t),0,{...tour,tour:false},t)),'paused').evolution!.history.length,0)
})
test('Procedure evolution · frozen candidate, independent checks, manual approval and automatic alternative',()=>{
  const rows=rehearsal()
  const e=train(rows.slice(0,8)).evolution!
  const candidate=e.generations[0]
  assert.equal(candidate.status,'testing')
  const wrong:Example[]=rows.slice(8).map(x=>({...x,answers:x.topics.map((_,i)=>i===0?'no':'yes')}))
  const rejected=train([...rows.slice(0,8),...wrong]).evolution!.generations[0]
  assert.deepEqual(rejected.plan,candidate.plan)
  assert.equal(rejected.status,'declined')
  assert.equal(train(rows,false).evolution!.generations[0].status,'ready')
  assert.equal(train(rows).evolution!.generations[0].status,'active')
  const g=bank(6219).find(g=>train([...g.fit,...g.later]).evolution!.generations[0].status==='active')!
  let p=train([...g.fit,...g.later])
  const prior=p.evolution!.generations[0].plan
  p=review(p,g.changed[0],13)
  assert.equal(p.evolution!.generations[0].status,'reverted')
  for(let i=0;i<8;i++)p=review(p,g.changed[(i+1)%8],14+i)
  assert.equal(p.evolution!.generations.length,2)
  assert.deepEqual(p.evolution!.generations[0].plan,prior)
  assert.equal(p.evolution!.generations[1].status,'testing')
  assert.notDeepEqual(p.evolution!.generations[1].plan,prior)
  for(const x of g.changed)assert.equal(new Set(order(prior,x)).size,2)
})
test('Procedure evolution · restart, expiry and previous owner formats remain independent',()=>{
  const root=mkdtempSync(join(tmpdir(),'planetary-procedure-'))
  const prev=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  let now=t+1
  const open=()=>firstStore('first-owner',()=>now)
  let book=open()
  try{
    book.save(add(start()))
    book.close()
    book=open()
    assert.equal(question(book.initial).item,2)
    now=t+day
    book.outcomes()
    assert(!book.initial.evolution)
    book.close()
    now=t+2
    book=open()
    assert(!book.initial.evolution)
    assert.equal(question(book.initial,now).item,0)
  }finally{
    book.close()
    if(prev===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prev
    rmSync(root,{recursive:true,force:true})
  }
})
test('Procedure evolution · retained negative results, controls, transfer and drift',()=>{
  const result=procedureStudy()
  assert.deepEqual(result,JSON.parse(readFileSync(new URL('../benchmarks/procedure-evolution-v1.json',import.meta.url),'utf8')))
  assert.equal(result.personal.totals.changed.local.resolved,0)
  assert(result.monitoring.withdrawn>0&&result.monitoring.replaced>0)
})
