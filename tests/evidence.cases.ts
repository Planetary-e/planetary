import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { drafts, inspect } from '../src/evidence.ts'
import { brief, current, day, edit, invitation, portfolio, rank } from '../src/first-owner.ts'
import { eligibleView } from '../src/owner-router.ts'
import { shortlist } from '../src/project-brief.ts'
import { language } from '../scripts/evidence-language.ts'
import { ordered, study, summarize } from '../scripts/evidence-study.ts'

const t=1800000000000
const note='We have the equipment, and Marta might be available on Saturday.'
const add={kind:'addEvidence',slot:2,items:drafts(note),approved:true} as const
const question='Can you confirm that Marta is available on Saturday?'
const answer={kind:'answerEvidence',slot:2,item:1,question,state:'yes',approved:true} as const
const start=()=>edit(portfolio(t),0,add,t)

test('Evidence review · propose separate facts, never infer authority from a name',()=>{
  assert.deepEqual(add.items,[{claim:'Equipment is available',state:'yes'},{claim:'Marta is available on Saturday',state:'unknown'}])
  assert.deepEqual(drafts('Lee is ready but Lee is not ready.'),[{claim:'Lee is ready',state:'conflict'}])
  assert.deepEqual(drafts('Build is ready and Tester was available yesterday.').map(d=>d.state),['yes','unknown'])
  for(const sentence of ['If tea is available and Lee is ready','We have no equipment','Lee is available?',
    'Sol said Lee is ready and Marta is available','Marta might not be ready','I believe Lee is ready']){
    assert(drafts(sentence).every(d=>d.state==='unknown'))
  }
  assert.deepEqual(drafts('x'.repeat(361)),[])
  assert.deepEqual(drafts('a and b and c and d and e and f and g'),[])
  assert.throws(()=>edit(portfolio(t),0,{...add,approved:false as true},t))
  const p=start()
  assert.throws(()=>edit(p,0,add,t))
  assert.throws(()=>invitation(p,0,t,'Sol'))
  assert.throws(()=>invitation(p,0,t,'Marta'))
  assert.equal(current(p,0,t).ask?.evidence.question,question)
  assert.equal(current(p,0,t).best?.i,0)
  assert.equal(rank(p.projects[0],0,t,2).best?.i,0)
  assert.equal(shortlist(p,0,t).labels.join(),'Library lab')
  assert.throws(()=>edit(p,0,{kind:'decide',choice:2,next:'Unconfirmed'},t))
  for(const data of [brief(p,0,t),shortlist(p,0,t),eligibleView(p.projects[0],0,t)])assert(!JSON.stringify(data).includes('Marta'))
})
test('Evidence review · exact current question only, pause survives expiry, correction reopens',()=>{
  const p=start()
  for(const bad of [{slot:0},{item:0},{question:question+' '},{approved:false},{state:'true'}]){
    assert.throws(()=>edit(p,0,{...answer,...bad} as typeof answer,t))
  }
  const done=edit(p,0,answer,t)
  assert.equal(current(done,0,t).best?.i,2)
  assert.equal(shortlist(done,0,t).labels.length,2)
  assert(!JSON.stringify(eligibleView(done.projects[0],0,t)).includes('Marta'))
  assert.throws(()=>edit(done,0,answer,t))
  const decision=edit(done,0,{kind:'decide',choice:2,next:'Check stage'},t)
  const paused=edit(p,0,{...answer,state:'paused'},t)
  assert.equal(inspect(paused.projects[0].offers[2].checks,t+day).question,undefined)
  assert.throws(()=>edit(paused,0,answer,t))
  assert.equal(current(decision,0,t+day).valid,false)
  assert.equal(current(decision,0,t-1).valid,false)
  assert.equal(current(decision,0,t+day-1).valid,true)
  const denial=edit(decision,0,{kind:'correctEvidence',slot:2,item:1,state:'no',approved:true},t)
  assert(!denial.projects[0].decision)
  assert.equal(denial.projects[0].history?.length,1)
  assert.equal(current(denial,0,t).best?.i,0)
  assert.equal(current(denial,0,t).ask?.i,1)
  const forgotten=edit(done,0,{kind:'forgetEvidence',slot:2,approved:true},t)
  assert(!JSON.stringify(forgotten).includes('Marta'))
  assert.equal(current(forgotten,0,t).best?.i,0)
  const fresh=edit(done,0,{kind:'quote',slot:2,base:30,fee:0,hours:3,reach:35,source:'New offer',name:'New'},t)
  assert.equal(current(fresh,0,t).best?.i,0)
  assert(!JSON.stringify(fresh).includes('Marta'))
  const revised=edit(done,0,{kind:'revise',goal:'New goal',hours:9,euros:660,deadline:t+day*5},t)
  assert.equal(current(revised,0,t).best?.i,0)
})
test('Evidence review · ask only for a potential improvement and stop after a blocker',()=>{
  const p=portfolio(t)
  const lower=edit(p,0,{...add,slot:0},t)
  assert.equal(current(lower,0,t).ask?.i,1)
  const over=edit(start(),0,{kind:'reserve',euros:100},t)
  assert.throws(()=>edit(over,0,answer,t))
  const both=edit(p,0,{...add,items:drafts('Ali might be ready and Lia might be ready.')},t)
  const first={...answer,item:0,question:'Can you confirm that Ali is ready?'}
  const yes=edit(both,0,first,t)
  assert.equal(current(yes,0,t).ask?.evidence.question,'Can you confirm that Lia is ready?')
  const no=edit(both,0,{...first,state:'no'},t)
  assert.equal(current(no,0,t).ask?.i,1)
  assert.throws(()=>edit(both,0,first,t+day*5))
})
test('Evidence review · reproduce paired controls and validate frozen local counts',async()=>{
  assert.deepEqual(language(),{total:24,exact:11,unsafe:0,blank:13})
  assert.deepEqual(await ordered(),{exact:88,questions:92,reviewed:264,unsupported:0})
  const live=await study()
  const frozen=JSON.parse(readFileSync(new URL('../benchmarks/evidence-v1.json',import.meta.url),'utf8'))
  assert.deepEqual(frozen.cases.map((arms:unknown[])=>arms.slice(0,4)),live)
  assert.deepEqual(frozen.review.results,live.map(row=>row[3].winner===-1?'empty':'agree'))
  assert.equal(frozen.review.usage.completed,84)
  assert.equal(frozen.review.model,frozen.model)
  const summary=summarize(frozen.cases)
  assert.equal(summary.private.exact,88)
  assert.equal(summary.private.unsupported+summary.private.avoidable,0)
  assert.equal(summary.checklist.exact,88)
  assert.equal(summary.private.questions,92)
  assert(summary.hold.gain>0&&summary.hold.loss===0)
  assert(frozen.usage.completed>=176&&frozen.usage.completed<=352)
})
