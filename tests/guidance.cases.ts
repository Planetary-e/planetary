import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { current, edit, day, brief, type Portfolio } from '../src/first-owner.ts'
import { firstStore } from '../src/first-store.ts'
import { shortlist } from '../src/project-brief.ts'
import { active, guide, skills, liveGuidance, breakdown, type Skill, type Choice } from '../src/guidance.ts'
import { eligibleView } from '../src/owner-router.ts'
import { setup, start, confirm, report } from '../scripts/guidance-study.ts'

const enable={kind:'allowGuidance' as const,approved:true as const,skills:[...skills]}
const picks={routing:'plan',retrieval:'quotes',decomposition:'parallel',clarification:'last'} as const
const baseline={routing:'compare',retrieval:'file',decomposition:'sequence',clarification:'first'} as const
const use=(p:Portfolio,i:number,skill:Skill,choice:Choice)=>edit(p,i,{
  kind:'useGuidance',skill,choice,urgent:!!(i%2)
},start)
function fresh(p:Portfolio,i:number,n:number){
  return edit(p,i,{kind:'addEvidence',slot:2,items:[{claim:'Extra '+n,state:'yes'}],approved:true},start)
}
function train(){
  let p=edit(setup(),0,{...enable,skills:[...skills]},start)
  for(let i=0;i<4;i++)for(const skill of skills){
    const c=guide(p,i,current(p,i,start),start)
    assert.equal(c.select(skill),baseline[skill])
    p=use(p,i,skill,picks[skill])
  }
  return p
}
test('Guidance · collect only permitted choices, with no tool or authority escalation',()=>{
  const base=setup()
  assert.throws(()=>use(base,0,'routing','recall'))
  for(const bad of [{approved:false},{skills:[]},{skills:['routing','routing']},{skills:['__proto__']}]){
    assert.throws(()=>edit(base,0,{...enable,...bad} as typeof enable,start))
  }
  let p=edit(base,0,{...enable,skills:['routing']},start)
  assert.throws(()=>use(p,0,'retrieval','file'))
  assert.throws(()=>use(p,0,'routing','quotes'))
  assert.throws(()=>use(p,0,'routing','send' as Choice))
  assert.throws(()=>edit(p,0,{kind:'useGuidance',skill:'routing',choice:'plan',urgent:true},start))
  assert.throws(()=>edit(p,0,{kind:'forgetGuidance',skill:'all'},start,false))
  for(let n=0;n<10;n++)p=use(p,0,'routing','plan')
  assert.equal(p.guidance!.trials.routing!.attempt.examples.length,1)
  assert(!JSON.stringify(p.guidance).includes('Private condition'))
  assert.deepEqual(p.projects,base.projects)
  assert.deepEqual(shortlist(p,0,start),shortlist(base,0,start))
  assert.deepEqual(brief(p,0,start),brief(base,0,start))
  assert.deepEqual(eligibleView(p.projects[0],0,start),eligibleView(base.projects[0],0,start))
  assert(!liveGuidance(p.guidance,start-1))
  assert(!liveGuidance(p.guidance,start+day))
  assert.throws(()=>edit(p,0,{kind:'useGuidance',skill:'routing',choice:'plan',urgent:false},start+day))
})
test('Guidance · four frozen trials, independent rollback, no self-credit and manual restoration',()=>{
  const p=fresh(train(),0,1)
  for(const skill of skills){
    const initial=p.guidance!.trials[skill]!.attempt
    assert(active(initial))
    assert.equal(initial.gains,2)
    const v=current(p,0,start)
    assert.equal(guide(p,0,v,start).select(skill),picks[skill])
    const accepted=use(p,0,skill,picks[skill])
    assert.deepEqual(accepted.guidance!.trials[skill]!.attempt,initial)
    const navigating=use(accepted,0,skill,baseline[skill])
    assert.deepEqual(navigating.guidance!.trials[skill]!.attempt,initial)
    const changed=use(p,0,skill,baseline[skill])
    assert.equal(changed.guidance!.trials[skill]!.attempt.stop,'disagreement')
    for(const other of skills.filter(s=>s!==skill))assert.deepEqual(changed.guidance!.trials[other],p.guidance!.trials[other])
    const restored=edit(p,0,{kind:'restoreGuidance',skill},start)
    assert.equal(guide(restored,0,v,start).select(skill),baseline[skill])
    assert.throws(()=>use(restored,0,skill,picks[skill]))
    const forgotten=edit(restored,0,{kind:'forgetGuidance',skill},start)
    assert(!forgotten.guidance!.trials[skill])
  }
  assert(!edit(p,0,{kind:'forgetGuidance',skill:'all'},start).guidance)
  assert(!edit(p,0,{kind:'erase'},start).guidance)
})
test('Guidance · a new question order cannot skip a requirement or extend a permission',()=>{
  let p=fresh(train(),0,1)
  const v=current(p,0,start)
  const config=guide(p,0,v,start)
  assert.equal(v.ask!.evidence.item,0)
  assert.equal(config.question!.item,5)
  const answer={kind:'answerEvidence' as const,slot:0,approved:true as const,...config.question!,state:'yes' as const}
  assert.throws(()=>edit(p,0,{...answer,item:1},start))
  assert.throws(()=>edit(p,0,answer,start,false))
  p=edit(p,0,answer,start)
  assert.throws(()=>edit(p,0,answer,start))
  assert(!shortlist(p,0,start).slots.includes(0))
  const denied=confirm(p,0,start,'no')
  assert(!guide(denied,0,current(denied,0,start),start).question)
  assert.throws(()=>use(denied,0,'clarification','first'))
  const forgotten=edit(p,0,{kind:'forgetEvidence',slot:0,approved:true},start)
  assert(!forgotten.guidance!.trials.clarification)
  assert(active(forgotten.guidance!.trials.decomposition!.attempt))
  const plan=breakdown(v,'parallel')
  assert.equal(plan.length,3)
  assert.match(plan[2].steps[0],/Hold/)
  assert.match(plan[1].steps[0],/€650/)
})
test('Guidance · encrypted persistence and expiry do not revive on reopen',()=>{
  const prior=process.env.PLANETARY_RUNTIME
  const root=mkdtempSync(join(tmpdir(),'planetary-guide-'))
  process.env.PLANETARY_RUNTIME=root
  let now=start
  const open=()=>firstStore('first-owner',()=>now)
  let book=open()
  try{
    book.save(train())
    book.close()
    book=open()
    assert(active(book.initial.guidance!.trials.routing!.attempt))
    now+=day
    book.outcomes()
    assert(!book.initial.guidance)
    book.close()
    now--
    book=open()
    assert(!book.initial.guidance)
    assert.equal(book.initial.projects[0].offers[0].checks?.length,6)
  }finally{
    book.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})
test('Guidance · reproducible comparisons, including a simpler winner and neutral question burden',()=>{
  const before=JSON.parse(readFileSync(new URL('../benchmarks/guidance-before-retry-v1.json',import.meta.url),'utf8'))
  const result=report()
  for(const skill of skills){
    assert.equal(before.skills[skill].adaptive,104)
    assert.equal(result.skills[skill].adaptive,109)
    assert.equal(result.skills[skill].permissionChanges,0)
    const r=result.confirmation[skill]
    assert.equal(r.later,128)
    assert.equal(r.adaptive-r.original,r.gains-r.losses)
    assert(r.lastByDeadline>r.adaptive&&r.deadlineLosses>r.losses)
  }
  assert.deepEqual(result.burden.map(b=>b.adapted),[6,5,4,3,2,1])
  assert.deepEqual(result.burden.map(b=>b.original),[1,2,3,4,5,6])
})
