import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { current, edit, day, brief, type Portfolio } from '../src/first-owner.ts'
import { firstStore } from '../src/first-store.ts'
import { guide } from '../src/guidance.ts'
import { setup, start, confirm } from '../scripts/guidance-study.ts'
import { checkStudy } from '../scripts/check-study.ts'

const enable={kind:'learnChecks',usual:'first',approved:true} as const
const begin=()=>edit(setup(),0,enable,start)
function answer(p:Portfolio,i=0,state:'yes'|'no'|'paused'='yes',now=start,standalone=true){
  const v=current(p,i,now)
  const q=standalone?guide(p,i,v,now).question!:v.ask!.evidence
  return edit(p,i,{kind:'answerEvidence',slot:0,item:q.item,question:q.question!,state,approved:true},now,standalone)
}

test('Verified checks · separate authority and no fabricated result from a note, decision, pause or connected answer',()=>{
  const base=setup()
  assert.throws(()=>edit(base,0,enable,start,false))
  assert.throws(()=>edit(base,0,{...enable,usual:'file'},start))
  assert.throws(()=>edit(base,0,{...enable,approved:false as true},start))
  const v4=edit(base,0,{kind:'compareResults',skill:'clarification',usual:'first',adaptive:true,approved:true},start)
  assert.throws(()=>edit(v4,0,enable,start))
  assert.equal(answer(v4,0,'no').comparison!.results.length,0)
  const p=begin()
  assert(!answer(p,0,'paused').comparison!.pending)
  assert(!answer(p,0,'no',start,false).comparison!.results.length)
  const one=answer(p)
  assert.throws(()=>edit(one,0,{kind:'failedAttempt',method:'first',approved:true},start))
  assert.equal(answer(one,0,'paused').comparison!.stop,'incomplete')
  assert.equal(answer(one,0,'no',start,false).comparison!.stop,'incomplete')
  const decision=edit(one,0,{kind:'decide',choice:2,next:'Fallback'},start)
  assert.throws(()=>edit(decision,0,{kind:'evaluate',outcome:'Done',completed:true},start))
  const note=edit(decision,0,{kind:'evaluate',outcome:'All done'},start)
  assert.equal(note.comparison!.results.length,0)
  assert.equal(note.comparison!.stop,'incomplete')
})

test('Verified checks · score the original option once, restore on withdrawal and discard dependent corrections',()=>{
  const p=answer(answer(begin()))
  const rows=p.comparison!.results
  assert.equal(rows.length,1)
  assert.equal(rows[0].observation!.reason,'unresolved')
  assert.equal(guide(p,1,current(p,1,start),start).question!.item,5)
  assert.equal(guide(p,0,current(p,0,start),start).automatic,undefined)
  const late=answer(p,0,'no')
  assert.deepEqual(late.comparison!.results,rows)
  const second=answer(late,1,'no')
  assert.equal(second.comparison!.results[1].observation!.reason,'excluded')
  assert.equal(guide(second,2,current(second,2,start),start).question!.item,5)
  assert(!second.projects[1].decision)
  assert(!JSON.stringify(second.comparison).includes('Private condition'))
  assert.throws(()=>edit(second,0,{kind:'correctResult',row:0,completed:true,approved:true},start))
  const stopped=edit(second,0,{kind:'restoreProcedure'},start)
  assert.equal(guide(stopped,2,current(stopped,2,start),start).question!.item,0)
  const removed=edit(second,1,{kind:'forgetResults'},start)
  assert.deepEqual(second.projects,removed.projects)
  assert.equal(brief(removed,1,start),brief(second,1,start))
  assert(!edit(second,0,{kind:'correctEvidence',slot:0,item:0,state:'unknown',approved:true},start).comparison)
  assert(!edit(second,1,{kind:'forgetEvidence',slot:0,approved:true},start).comparison)
  assert(!edit(second,1,{kind:'erase'},start).comparison)
})

test('Verified checks · a pending answer and a score survive restart, expiry removes pending authority',()=>{
  const prior=process.env.PLANETARY_RUNTIME
  const root=mkdtempSync(join(tmpdir(),'planetary-checks-'))
  process.env.PLANETARY_RUNTIME=root
  let now=start
  const open=()=>firstStore('first-owner',()=>now)
  let book=open()
  try{
    let p=setup()
    for(let i=0;i<4;i++)p=confirm(p,0,start)
    p=edit(p,0,enable,start)
    book.save(answer(p))
    book.close()
    book=open()
    const scored=answer(book.initial)
    assert.equal(scored.comparison!.results[0].observation!.reason,'confirmed')
    const pending=answer(scored,1)
    book.save(pending)
    book.close()
    book=open()
    assert.deepEqual(book.initial.comparison,pending.comparison)
    now+=day
    book.outcomes()
    assert(!book.initial.comparison)
    book.close()
    now--
    book=open()
    assert(!book.initial.comparison)
  }finally{
    book.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})

test('Verified checks · paired reference, missing reports and stronger fixed strategy',()=>{
  const r=checkStudy()
  assert.deepEqual(r,JSON.parse(readFileSync(new URL('../benchmarks/verified-checks-v1.json',import.meta.url),'utf8')))
  const prior=JSON.parse(readFileSync(new URL('../benchmarks/outcome-learning-v1.json',import.meta.url),'utf8')).mixed.adaptive
  assert.equal(r.previous.automatic.resolved,prior.completed)
  assert.equal(r.previous.automatic.answers,prior.answers)
  assert.equal(r.fresh.automatic.reports,0)
  assert.equal(r.fresh.reported.reports,1024)
  assert(r.fresh.ends.resolved>r.fresh.automatic.resolved)
})
