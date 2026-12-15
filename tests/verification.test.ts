import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { beforeSynthesis, canSynthesize } from '../src/verification.ts'
import { challengeReview } from '../src/challenge.ts'
import { inputs } from '../src/collaboration.ts'
import { decode, formatJob } from '../src/qwen.ts'
import { reason } from '../src/reason.ts'
import { reconcile } from '../src/reconciliation.ts'
import { workAgent } from '../src/work-api.ts'
import { exchange } from '../scripts/study-owners.ts'

const clock=()=>AbortSignal.timeout(2000)
const refresh=async()=>{}
const allow={scope:'clear',record:1,alternative:0}
const repair={scope:'approach',record:1,alternative:2}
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
  const worker=fake(repair,advice)
  const read=()=>({work:a,context:{...context(),method:'OLD_METHOD',relationship:'OLD_PEER'}})
  const result=await beforeSynthesis(worker,read,refresh,clock())
  assert.deepEqual(body(worker.calls[0]),{goal:a.objective,criterion:a.criteria,request:a.request!.text,
    records:[{number:1,text:note},{number:2,text:sample.evidence}]})
  assert.doesNotMatch(JSON.stringify(worker.calls),/PEER_DRAFT|OLD_METHOD|OLD_PEER/)
  assert(result.worker)
  assert.deepEqual(await reason(result.worker,'combine',read().context,clock()),advice)
  assert.equal(body(worker.calls[1]).constraint,note)
  assert.equal(body(worker.calls[1]).alternative,sample.evidence)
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
    const worker=fake(repair,{finding,record:1,assumption:'Space for the stand.',objection:'Check room.'},
      {plan:'Use the stand.',feasible:true,check:'Check stability.'})
    const result=await beforeSynthesis(worker,read,refresh,clock())
    assert(result.worker)
    const review=await challengeReview(result.worker,'a',context,refresh,clock())
    assert.equal(worker.calls[1].countercheck,true)
    assert(!('constraint' in body(worker.calls[1])))
    if(finding==='supported') {
      assert.equal(review.outcome,'proposal')
      assert.equal(body(worker.calls[2]).alternative,sample.evidence)
      assert.equal(worker.calls[2].resolution,true)
    } else {
      assert.equal(review.outcome,'hold')
      assert.equal(worker.calls.length,2)
    }
  }
})

test('each synthesis order leaves the first private draft blind to the contributed source',async()=>{
  for(const order of ['simple','local','peer'] as const) {
    const {read,context}=setup()
    const worker=fake(repair,advice,{review:'Use the stand.',plan:'Use wheels.',check:'Check stability.'})
    const result=await beforeSynthesis(worker,read,refresh,clock())
    assert(result.worker)
    await reconcile(result.worker,context,refresh,order,clock())
    assert(!JSON.stringify(worker.calls[1]).includes(sample.evidence))
    assert.equal(body(worker.calls[2]).alternative,sample.evidence)
    assert.equal(worker.calls[2].revision,true)
  }
})

test('new disclosures require fresh model permission and can update the independent evidence',async()=>{
  for(const grant of [false,true]) {
    const {send,read}=setup()
    send('a',{action:'clarifyWork',text:'Is it available?',model:false})
    const worker=fake(allow)
    await assert.rejects(beforeSynthesis(worker,read,refresh,clock()))
    send('b',{action:'answerWork',text:'The stand is reserved.',source:'Reservation',model:grant})
    if(grant) {
      await beforeSynthesis(worker,read,refresh,clock())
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
    const worker=fake(allow,advice)
    const guarded={async choose(input:unknown) {
      const value=await worker.choose(input)
      if(stage==='after' && worker.calls.length===2) edit()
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
    assert.equal(worker.calls.length,stage==='after'?2:1)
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
  const worker=fake(allow)
  await assert.rejects(beforeSynthesis(worker,read,refresh,clock(),'followup'))
  assert.equal(worker.calls.length,0)
})
