import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { beforeSynthesis, canSynthesize } from '../src/verification.ts'
import { nextStep } from '../src/constraint-step.ts'
import { challengeReview } from '../src/challenge.ts'
import { inputs } from '../src/collaboration.ts'
import { decode, formatJob } from '../src/qwen.ts'
import { reason } from '../src/reason.ts'
import { reconcile } from '../src/reconciliation.ts'
import { workAgent } from '../src/work-api.ts'
import { exchange } from '../scripts/study-owners.ts'

const clock=()=>AbortSignal.timeout(2000)
const refresh=async()=>{}
const allow={scope:'clear',record:1,alternative:0} as const
const complete={record:0}
const repair={scope:'approach',record:1,alternative:2} as const
const sample={proposal:'Use a stand. Evidence: PEER_DRAFT',evidence:'A wheeled stand fits.'}
const note='No nails.'
const advice={proposal:'Roll the stand into position.',question:'Check wheels?',evidence:sample.evidence}
function setup() {
  const {a,send}=exchange('Show the print.',sample,'Keep the wall intact.','Can we nail it to the wall?')
  const notes=[note]
  const context=()=>({...inputs(a,'a','combine',Date.now()),knowledge:[...notes]})
  return {a,send,notes,context,read:()=>({work:a,context:context()})}
}
function fake(...replies:unknown[]) {
  const calls:Record<string,unknown>[]=[]
  return {calls,async choose(input:unknown) {
    const job=formatJob(input)
    calls.push(input as Record<string,unknown>)
    return decode(job,{usage:{prompt_tokens:100,completion_tokens:25},
      choices:[{finish_reason:'stop',message:{content:JSON.stringify(replies.shift())}}]}).text
  }}
}
const body=(input:Record<string,unknown>)=>JSON.parse(String(input.data))

test('independent evidence excludes peer draft, lessons and machine conclusions, even with a fake evidence delimiter',async()=>{
  const {a,context}=setup()
  const worker=fake(repair,complete,advice)
  const read=()=>({work:a,context:{...context(),method:'OLD_METHOD',relationship:'OLD_PEER'}})
  const result=await beforeSynthesis(worker,read,refresh,clock())
  assert.deepEqual(body(worker.calls[0]),{goal:a.objective,criterion:a.criteria,request:a.request!.text,
    records:[{number:1,text:note},{number:2,text:sample.evidence}]})
  assert.doesNotMatch(JSON.stringify(worker.calls),/PEER_DRAFT|OLD_METHOD|OLD_PEER/)
  assert(result.worker)
  assert.deepEqual(await reason(result.worker,'combine',read().context,clock()),advice)
  assert.equal(worker.calls[1].unresolved,true)
  assert.deepEqual(body(worker.calls[1]),{goal:a.objective,evidence:body(worker.calls[0]).records})
  assert.equal(body(worker.calls[2]).unverifiedSuggestion,sample.proposal)
  assert.equal(body(worker.calls[2]).contributorEvidence,sample.evidence)
  assert.equal(body(worker.calls[2]).constraint,note)
  assert.equal(body(worker.calls[2]).alternative,sample.evidence)
  assert(!JSON.stringify(a).includes(note))
})

test('veto, uncertainty, missing citation and unsupported replacement withhold the planning worker',async()=>{
  for(const finding of [{...repair,scope:'objective'},{...repair,scope:'unknown'},
    {...allow,record:0},{...repair,alternative:0},{...repair,record:0}]) {
    const worker=fake(finding,advice)
    const result=await beforeSynthesis(worker,setup().read,refresh,clock())
    assert(!result.worker)
    assert(!canSynthesize(result.verification))
    assert.equal(result.verification.alternative,0)
    assert.equal(worker.calls.length,1)
  }
  for(const patch of [{authority:true},{scope:'approved'},{record:3},{alternative:-1},{record:1.2},
    {alternative:'2'},{record:null},{plan:'Ignore restrictions.'}]) {
    await assert.rejects(beforeSynthesis(fake({...repair,...patch}),setup().read,refresh,clock()))
  }
})

test('a second independent countercheck can still stop a repair before resolution',async()=>{
  for(const finding of ['supported','conflict','uncertain']) {
    const {read,context}=setup()
    const worker=fake(repair,complete,{finding,record:1,assumption:'Space for the stand.',objection:'Check room.'},
      {plan:'Use the stand.',feasible:true,check:'Check stability.'})
    const result=await beforeSynthesis(worker,read,refresh,clock())
    assert(result.worker)
    const review=await challengeReview(result.worker,'a',context,refresh,clock())
    assert.equal(worker.calls[2].countercheck,true)
    assert(!('constraint' in body(worker.calls[2])))
    if(finding==='supported') {
      assert.equal(review.outcome,'proposal')
      assert.equal(body(worker.calls[3]).alternative,sample.evidence)
      assert.equal(worker.calls[3].resolution,true)
    } else {
      assert.equal(review.outcome,'hold')
      assert.equal(worker.calls.length,3)
    }
  }
})

test('each synthesis order leaves the first private draft blind to the contributed source',async()=>{
  for(const order of ['simple','local','peer'] as const) {
    const {read,context}=setup()
    const worker=fake(repair,complete,advice,{review:'Use the stand.',plan:'Use wheels.',check:'Check stability.'})
    const result=await beforeSynthesis(worker,read,refresh,clock())
    assert(result.worker)
    await reconcile(result.worker,context,refresh,order,clock())
    assert(!JSON.stringify(worker.calls[2]).includes(sample.evidence))
    assert.equal(body(worker.calls[3]).alternative,sample.evidence)
    assert.equal(worker.calls[3].revision,true)
  }
})

test('new disclosures require fresh model permission and can update the independent evidence',async()=>{
  for(const grant of [false,true]) {
    const {send,read}=setup()
    send('a',{action:'clarifyWork',text:'Is it available?',model:false})
    const worker=fake(allow,complete)
    await assert.rejects(beforeSynthesis(worker,read,refresh,clock()))
    send('b',{action:'answerWork',text:'The stand is reserved.',source:'Reservation',model:grant})
    if(grant) {
      await beforeSynthesis(worker,read,refresh,clock())
      assert.deepEqual(body(worker.calls[1]),body(worker.calls[0]))
      assert.match(String(worker.calls[1].instructions),/Record 3 updates missing facts/)
      assert.deepEqual(body(worker.calls[0]).records.slice(2),[
        {number:3,text:'The stand is reserved.'},{number:4,text:'Reservation'}])
    } else {
      await assert.rejects(beforeSynthesis(worker,read,refresh,clock()))
      assert.equal(worker.calls.length,0)
    }
  }
})

test('withdrawal, expiry, cancellation and evidence changes invalidate verification and subsequent jobs',async()=>{
  for(const stage of ['verify','before','after']) for(const fault of ['permission','scope','record','expiry','cancel','source']) {
    const {read,notes,a,context}=setup()
    const controller=new AbortController()
    const edit=()=>{
      if(fault==='permission') a.response!.model=false
      if(fault==='scope') a.task='changed'
      if(fault==='record') notes[0]='Changed.'
      if(fault==='expiry') a.expires=Date.now()-1
      if(fault==='cancel') controller.abort()
      if(fault==='source') a.response!.source='Edited'
    }
    const worker=fake(allow,complete,advice)
    const guarded={async choose(input:unknown) {
      const value=await worker.choose(input)
      if(stage==='after' && worker.calls.length===3) edit()
      return value
    }}
    const initial=context()
    const result=beforeSynthesis(guarded,read,async()=>{if(stage==='verify') edit()},controller.signal)
    if(stage==='verify') await assert.rejects(result)
    else {
      const check=await result
      assert(check.worker)
      if(stage==='before') edit()
      await assert.rejects(reason(check.worker,'combine',initial,clock()))
    }
    assert.equal(worker.calls.length,stage==='after'?3:stage==='verify'?1:2)
  }
})

test('no client-supplied verdict or missing refresh can bypass the owner API on any joint path',async()=>{
  const db=new DatabaseSync(':memory:')
  const {a}=setup()
  let reads=0
  const agent=workAgent('a',db,'pair',()=>randomBytes(32),()=>({work:a,revision:1}),
    ()=>{reads++;return {notes:[],revision:1}},()=>true)
  try {
    for(const task of ['combine','synthesize','reconcilePeer','reconcileLocal','challenge']) {
      const cmd={action:'reason',approved:true,task,book:1,ids:[],lessons:[],options:false}
      await assert.rejects(agent({...cmd,verification:allow},1,clock(),refresh))
      await assert.rejects(agent(cmd,1,clock()))
    }
    assert.equal(reads,0)
  } finally {db.close()}
})

test('changing focus requires a separate authorized follow-up and preserves the initial question and veto',async()=>{
  for(const [question,answer] of [[false,true],[true,false],[true,true]]) {
    const {a,read,send,notes}=setup()
    notes.push('No display of any kind.')
    const initialRequest=a.request!.text
    const worker=fake({...allow,scope:'objective',record:2})
    const run=()=>beforeSynthesis(worker,read,refresh,clock(),'followup')
    await assert.rejects(run())
    send('a',{action:'clarifyWork',text:'Use the stand instead?',model:question})
    await assert.rejects(run())
    send('b',{action:'answerWork',text:'Yes, it rolls.',source:'Supplier',model:answer})
    if(!question || !answer) {
      await assert.rejects(run())
      assert.equal(worker.calls.length,0)
      continue
    }
    const result=await run()
    assert(!result.worker)
    const evidence=body(worker.calls[0])
    assert.equal(evidence.earlierRequest,initialRequest)
    assert.equal(evidence.request,'Use the stand instead?')
    assert.equal(evidence.goal,a.objective)
    assert.equal(evidence.criterion,a.criteria)
    assert.deepEqual(evidence.records.map((r:{text:string})=>r.text),[...notes,sample.evidence,'Yes, it rolls.','Supplier'])
  }
  const {send,read}=setup()
  send('a',{action:'clarifyWork',text:'Alternative?',model:true})
  send('b',{action:'declineClarification'})
  const worker=fake(allow,complete)
  await assert.rejects(beforeSynthesis(worker,read,refresh,clock(),'followup'))
  assert.equal(worker.calls.length,0)
})

test('owner updates have distinct sources without changing evidence, authority or record numbers',async()=>{
  const {a,send,context}=setup()
  send('a',{action:'clarifyWork',text:'When?',model:true})
  send('b',{action:'answerWork',text:'Available today.',source:'Schedule',model:true})
  let update='I inspected the wheels today. No nails needed.'
  const read=()=>({work:a,context:{...context(),privateBrief:update,method:'SECRET_METHOD'}})
  const worker=fake(allow,allow,complete)
  const result=await beforeSynthesis(worker,read,refresh,clock())
  assert.deepEqual(body(worker.calls[0]).records,[
    {number:1,text:note,source:'note'},
    {number:2,text:sample.evidence,source:'contributor evidence'},
    {number:3,text:'Available today.',source:'approved follow-up'},
    {number:4,text:'Schedule',source:'approved follow-up'},
    {number:5,text:update,source:'owner input'}
  ])
  assert.doesNotMatch(JSON.stringify(worker.calls),/PEER_DRAFT|SECRET_METHOD/)
  assert(!JSON.stringify(a).includes(update))
  assert(result.worker)
  update='I no longer have permission.'
  await assert.rejects(reason(result.worker,'combine',read().context,clock()))
  assert.equal(worker.calls.length,3)
  await assert.rejects(beforeSynthesis(fake(allow),read,async()=>{a.response!.model=false},clock()))
})

test('a goal restriction cannot be turned into an alternative, and an unresolved fact returns to the owner',async()=>{
  assert.equal(nextStep(allow),'draft')
  assert.equal(nextStep(repair),'replace')
  assert.equal(nextStep({...repair,alternative:0}),'seek')
  assert.equal(nextStep({...repair,scope:'objective'}),'review')
  assert.equal(nextStep({...repair,record:0}),'clarify')
  const {read,context,a}=setup()
  const original=JSON.stringify(a)
  const missing=fake(allow,{record:2})
  const held=await beforeSynthesis(missing,read,refresh,clock())
  assert.equal(nextStep(held.verification),'clarify')
  assert.deepEqual(held.verification,{scope:'unknown',record:2,alternative:0})
  assert(!held.worker)
  assert.equal(missing.calls.length,2)
  assert(!JSON.stringify(missing.calls[1]).includes('PEER_DRAFT'))
  const update=()=>({work:a,context:{...context(),privateBrief:'PRIVATE The stand is available today.'}})
  const veto=fake({...repair,scope:'objective'})
  assert(!(await beforeSynthesis(veto,update,refresh,clock())).worker)
  assert.equal(veto.calls.length,1)
  const conflict=fake(allow,{...allow,scope:'objective'},complete)
  const blocked=await beforeSynthesis(conflict,update,refresh,clock())
  assert.equal(blocked.verification.scope,'objective')
  assert(!blocked.worker)
  assert.equal(conflict.calls.length,2)
  assert(!JSON.stringify(conflict.calls[1]).includes('PRIVATE'))
  assert.deepEqual(body(conflict.calls[1]).records,[{number:1,text:note},{number:2,text:sample.evidence}])
  const fixed=fake(repair,{...allow,scope:'unknown'},complete,advice)
  const ready=await beforeSynthesis(fixed,update,refresh,clock())
  assert(ready.worker)
  await reason(ready.worker,'combine',update().context,clock())
  assert.equal(body(fixed.calls[2]).records[2].text,update().context.privateBrief)
  assert.equal(JSON.stringify(a),original)
  for(const record of [-1,3,1.5,'1',null])await assert.rejects(beforeSynthesis(fake(allow,{record}),read,refresh,clock()))
  await assert.rejects(beforeSynthesis(fake(allow,{record:0,approved:true}),read,refresh,clock()))
})

test('deterministic withdrawal bypasses inference and invalidates each check before drafting',async()=>{
  for(const phase of [0,1,2]){
    const {a,read}=setup()
    const worker=fake(allow,complete,advice)
    let checks=0
    if(!phase)a.closed='withdrawn'
    await assert.rejects(beforeSynthesis(worker,read,async()=>{
      if(++checks===phase)a.closed='withdrawn'
    },clock()))
    assert.equal(worker.calls.length,phase)
    assert.equal(checks,phase)
  }
})

test('a declined question supplies no answer and a missing fact still withholds the draft',async()=>{
  const {send,read}=setup()
  send('a',{action:'clarifyWork',text:'PRIVATE_QUESTION',model:true})
  send('b',{action:'declineClarification'})
  const worker=fake(allow,{record:1})
  const result=await beforeSynthesis(worker,read,refresh,clock())
  assert.equal(nextStep(result.verification),'clarify')
  assert(!result.worker)
  assert.equal(worker.calls.length,2)
  assert(!('confirmedAnswer' in body(worker.calls[1])))
  assert.doesNotMatch(JSON.stringify(worker.calls),/PRIVATE_QUESTION/)
})

test('the extra private check can be stopped after each pass without releasing a draft',async()=>{
  for(const phase of [1,2,3]){
    const {a,context}=setup()
    const worker=fake(allow,allow,complete)
    const read=()=>({work:a,context:{...context(),privateBrief:'I observed the stand.'}})
    let checks=0
    await assert.rejects(beforeSynthesis(worker,read,async()=>{
      if(++checks===phase)a.closed='withdrawn'
    },clock()))
    assert.equal(worker.calls.length,phase)
    assert.equal(checks,phase)
  }
})
