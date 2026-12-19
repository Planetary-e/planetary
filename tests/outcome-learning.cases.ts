import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { current, edit, day, brief, type Portfolio } from '../src/first-owner.ts'
import { firstStore } from '../src/first-store.ts'
import { shortlist } from '../src/project-brief.ts'
import { guide, skills, type Skill } from '../src/guidance.ts'
import { eligibleView } from '../src/owner-router.ts'
import { assessment, pairs, liveComparison } from '../src/outcome-learning.ts'
import { setup, start, confirm } from '../scripts/guidance-study.ts'
import { outcomeStudy } from '../scripts/outcome-study.ts'

const enable=(skill:Skill,adaptive=false)=>({kind:'compareResults',skill,usual:pairs[skill][0],approved:true,adaptive} as const)
const begin=(p:Portfolio,i=0)=>edit(p,i,{kind:'tryProcedure',method:assessment(p.comparison!).next!,approved:true},start)
const decide=(p:Portfolio,i=0)=>edit(p,i,{kind:'decide',choice:current(p,i,start).best!.i,next:'Owner only'},start)
const outcome={kind:'evaluate',outcome:'Private note',completed:true} as const
const visible=(p:Portfolio,i:number)=>{
  const v=current(p,i,start)
  return [v,shortlist(p,i,start),brief(p,i,start),eligibleView(v.project,0,start)]
}
function train(skill:Skill,tie=false){
  let p=edit(setup(),0,enable(skill),start)
  for(const [i,position] of [0,1,1,0].entries()){
    const before=visible(p,i)
    p=begin(p,i)
    assert.deepEqual(visible(p,i),before)
    assert.equal(guide(p,i,current(p,i,start),start).select(skill),pairs[skill][position])
    if(skill==='clarification')p=confirm(p,i,start)
    p=edit(decide(p,i),i,{...outcome,completed:tie||!!position},start)
    if(i<3){
      assert(!assessment(p.comparison!).promoted)
      assert.throws(()=>begin(edit(p,i,{kind:'reopen'},start),i))
    }
  }
  return edit(p,0,{kind:'reopen'},start)
}

test('Outcome learning · no implicit authority, wrong method, cross-project or retrospective credit',()=>{
  const p=setup()
  assert.throws(()=>edit(p,0,enable('routing'),start,false))
  assert.throws(()=>edit(p,0,enable('routing',true),start))
  assert.throws(()=>edit(p,0,{...enable('routing'),usual:'file'},start))
  assert.throws(()=>edit(decide(p),0,outcome,start))
  const allowed=edit(p,0,enable('routing'),start)
  assert.throws(()=>begin(decide(allowed)))
  assert.throws(()=>edit(allowed,0,{kind:'tryProcedure',method:'plan',approved:true},start))
  const pending=begin(allowed)
  assert.throws(()=>begin(pending,1))
  assert.throws(()=>edit(decide(pending,1),1,outcome,start))
  assert.throws(()=>edit(decide(pending),0,outcome,start,false))
  assert.throws(()=>edit(decide(pending),0,outcome,start+day))
  assert.throws(()=>edit(pending,0,{kind:'failedAttempt',method:'plan',approved:true},start))
  assert(!liveComparison(pending,start-1))
  const note=edit(decide(pending),0,{kind:'evaluate',outcome:'I succeeded'},start)
  assert.equal(note.comparison!.stop,'incomplete')
  assert.equal(note.comparison!.results.length,0)
  assert.equal(edit(pending,0,{kind:'reserve',euros:20},start).comparison!.skipped,1)
  assert.equal(edit(pending,0,{kind:'forgetEvidence',slot:0,approved:true},start).comparison!.skipped,1)
  assert(!edit(pending,0,{kind:'erase'},start).comparison)
})

test('Outcome learning · two wins, tie, reversal, correction and removal across all four scopes',()=>{
  for(const skill of skills){
    const p=train(skill)
    assert(!assessment(train(skill,true).comparison!).promoted)
    assert(assessment(p.comparison!).promoted)
    assert(!JSON.stringify(p.comparison).includes('Private'))
    const restored=edit(p,0,{kind:'restoreProcedure'},start)
    assert.deepEqual(visible(p,0),visible(restored,0))
    assert.equal(guide(p,0,current(p,0,start),start).select(skill),pairs[skill][1])
    assert.equal(guide(restored,0,current(restored,0,start),start).select(skill),pairs[skill][0])
    const corrected=edit(p,0,{kind:'correctResult',row:1,completed:false,approved:true},start)
    assert(!assessment(corrected.comparison!).promoted)
    assert.deepEqual(corrected.projects,p.projects)
    let follow=begin(p)
    if(skill==='clarification')follow=confirm(follow,0,start)
    const failed=edit(follow,0,{kind:'failedAttempt',method:pairs[skill][1],approved:true},start)
    assert.equal(failed.comparison!.stop,'regression')
    assert(!assessment(failed.comparison!).promoted)
    assert(!edit(failed,0,{kind:'forgetResults'},start).comparison)
  }
})

test('Outcome learning · actual question, bounded attempts and expiry',()=>{
  let p=edit(setup(),0,enable('clarification',true),start)
  for(let n=0;n<8;n++){
    const i=n%4,method=n%2?'last':'first'
    assert.throws(()=>begin(p,i))
    const miss={kind:'failedAttempt',method,approved:true} as const
    assert.throws(()=>edit(p,i,miss,start))
    const q=guide(p,i,current(p,i,start),start).question!
    assert.throws(()=>edit(p,i,{kind:'answerEvidence',slot:0,...q,item:q.item+1,state:'yes',approved:true},start))
    p=edit(confirm(p,i,start),i,miss,start)
  }
  assert(!assessment(p.comparison!).next)
  assert.throws(()=>begin(p))
  const q=edit(setup(),0,enable('clarification'),start+100)
  const attempt=edit(q,0,{kind:'tryProcedure',method:'first',approved:true},start+100)
  assert.equal(attempt.comparison!.until,start+day)
  assert(!liveComparison(attempt,start+day))
})

test('Outcome learning · automatic start respects pauses, manual overrides and the connected boundary',()=>{
  const p=edit(setup(),0,{...enable('clarification',true),usual:'last'},start)
  const config=guide(p,0,current(p,0,start),start)
  assert.equal(config.question!.item,5)
  assert(!p.comparison!.pending)
  const paused=edit(p,0,{kind:'answerEvidence',slot:0,...config.question!,state:'paused',approved:true},start)
  assert(!paused.comparison!.pending)
  const v3=edit(p,0,{kind:'allowGuidance',skills:['clarification'],approved:true},start)
  const manual=edit(v3,0,{kind:'useGuidance',skill:'clarification',choice:'first',urgent:false},start)
  assert(!guide(manual,0,current(manual,0,start),start).automatic)
  assert(!confirm(manual,0,start).comparison!.pending)
  const {item,question}=current(p,0,start).ask!.evidence
  const connected=edit(p,0,{kind:'answerEvidence',slot:0,item,question:question!,state:'yes',approved:true},start,false)
  assert(!connected.comparison!.pending)
  const pending=confirm(p,0,start)
  assert.equal(pending.comparison!.pending!.method,'last')
  const q=guide(pending,0,current(pending,0,start),start).question!
  const stop=edit(pending,0,{kind:'answerEvidence',slot:0,...q,state:'paused',approved:true},start)
  assert.equal(stop.comparison!.stop,'incomplete')
  assert.deepEqual(stop.comparison!.results,[])
})

test('Outcome learning · encrypted restart, removal and clock rollback',()=>{
  const prior=process.env.PLANETARY_RUNTIME
  const root=mkdtempSync(join(tmpdir(),'planetary-results-'))
  process.env.PLANETARY_RUNTIME=root
  let now=start
  const open=()=>firstStore('first-owner',()=>now)
  let book=open()
  try{
    book.save(train('retrieval'))
    book.close()
    book=open()
    assert(assessment(book.initial.comparison!).promoted)
    now+=day
    book.outcomes()
    assert(!book.initial.comparison)
    book.close()
    now--
    book=open()
    assert(!book.initial.comparison)
    assert.equal(book.initial.projects[1].decision?.outcome,'Private note')
  }finally{
    book.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})

test('Outcome learning · paired product replay includes reversals and a superior fixed control',()=>{
  const r=outcomeStudy()
  assert.deepEqual(r,JSON.parse(readFileSync(new URL('../benchmarks/outcome-learning-v1.json',import.meta.url),'utf8')))
  assert(r.mixed.adaptive.completed>r.mixed.first.completed)
  assert(r.reversal.comparison.completed<r.reversal.first.completed)
  assert(r.balanced.ends.completed>r.balanced.adaptive.completed)
})
