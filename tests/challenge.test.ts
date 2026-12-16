import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { challenge, challengeReview, displayReview } from '../src/challenge.ts'
import { inputs, type Work } from '../src/collaboration.ts'
import { workAgent } from '../src/work-api.ts'
import { formatJob, decode } from '../src/qwen.ts'
import { requested, exchange } from '../scripts/study-owners.ts'
import type { Context } from '../src/reason.ts'

const objection = { assumption:'The light is portable.',record:1,finding:'conflict',
  objection:'The cable is fixed. Can we use the spare lamp?' }
const supported = {...objection,finding:'supported',objection:'The charged lamp is available.'}
const feasible = { feasible:true,plan:'Take the spare lamp.',check:'Check battery charge.' }
const brief:Context = { objective:'Illuminate the desk', knowledge:['Use only the portable light.'],
  contribution:'Move the ceiling light. Evidence: Workshop log' }
const noop = async()=>{}
const active = ()=>AbortSignal.timeout(2000)
function stub(...values:unknown[]) {
  const calls:string[] = []
  return { calls,async choose(input:unknown) {
    calls.push(JSON.stringify(input))
    return JSON.stringify(values.shift())
  }}
}

test('two actual owner projections separate a private objection from a shared challenge',async()=>{
  const {a,b,send}=requested('A_PRIVATE','CONFIDENTIAL','Move the ceiling light?')
  const lee=stub(objection)
  const readB=()=>({...inputs(b,'b','contribute',Date.now()),knowledge:['B_PRIVATE']})
  const first=await challengeReview(lee,'b',readB,noop,active())
  assert.equal(first.outcome,'review')
  assert.equal(first.plan,undefined)
  assert.equal(lee.calls.length,1)
  assert.match(lee.calls[0],/B_PRIVATE/)
  assert.doesNotMatch(lee.calls[0],/A_PRIVATE|CONFIDENTIAL/)
  assert.equal(a.response,undefined)
  assert.equal(b.response,undefined)
  // Owner edits the suggestion, excludes its evidence and authorizes one message.
  send('b',{action:'replyWork',text:'Try another light.',source:'Owner review',model:true})
  const readA=()=>({...inputs(a,'a','combine',Date.now()),knowledge:['A_RECORD']})
  const alex=stub(supported,feasible)
  const before=structuredClone(a)
  let checks=0
  const result=await challengeReview(alex,'a',readA,async()=>{checks++},active())
  assert.deepEqual(result,{challenge:supported,outcome:'proposal',plan:feasible.plan,check:feasible.check})
  assert.equal(checks,2)
  assert.equal(alex.calls.length,2)
  for(const input of alex.calls) {
    assert.match(input,/Try another light/)
    assert.match(input,/A_RECORD/)
    assert.doesNotMatch(input,/B_PRIVATE/)
  }
  assert.doesNotMatch(alex.calls[0],/charged lamp/)
  assert.equal(JSON.parse(alex.calls[0]).countercheck,true)
  assert.equal(JSON.parse(alex.calls[1]).resolution,true)
  assert.match(alex.calls[1],/charged lamp/)
  assert.deepEqual(a,before)
  assert(!JSON.stringify(b).includes('A_RECORD'))
})

test('incomplete evidence, refusal and an infeasible answer cannot surface a joint plan',async()=>{
  for(const finding of [{...objection,record:0},{...objection,finding:'uncertain'},objection,supported]) {
    const worker=stub(finding,feasible)
    const result=await challengeReview(worker,'a',()=>finding===supported ?
      {...brief,clarification:{question:'Charge?',declined:true}} : brief,noop,active())
    assert.equal(result.outcome,'hold')
    assert(!('plan' in result))
    assert(!('objection' in displayReview(result).challenge))
    assert.equal(worker.calls.length,1)
    if(!finding.record) assert.equal(result.challenge.finding,'uncertain')
  }
  const rejected=stub(supported,{...feasible,feasible:false,plan:'Ignore the objection.'})
  const hold=await challengeReview(rejected,'a',()=>brief,noop,active())
  assert.equal(hold.outcome,'hold')
  assert(!JSON.stringify(hold).includes('Ignore'))
  assert(!('check' in displayReview(hold)))
})

test('review discards changed inputs and permission loss at either boundary',async()=>{
  for(const at of [1,2]) for(const fault of ['withdraw','edit','cancel','expire']) {
    const controller=new AbortController()
    const worker=stub(supported,feasible)
    let current=true
    const read=()=>{
      if(!current && fault==='expire') throw Error('Expired')
      return current ? brief : {...brief,knowledge:['Changed note']}
    }
    const refresh=async()=>{
      if(worker.calls.length!==at) return
      if(fault==='withdraw') throw Error('Withdrawn')
      if(fault==='cancel') controller.abort()
      current=false
    }
    await assert.rejects(challengeReview(worker,'a',read,refresh,controller.signal))
    assert.equal(worker.calls.length,at)
  }
  const worker=stub(objection)
  await assert.rejects(challengeReview(worker,'a',()=>brief,noop,AbortSignal.abort()))
  assert.equal(worker.calls.length,0)
})

test('a citation must index the actual selection and model replies cannot add actions',async()=>{
  for(const patch of [{record:-1},{record:2},{record:'1'},{record:0.5},{assumption:''},{objection:17},
    {finding:'approved'},{send:true},{plan:'unreviewed'}]) {
    await assert.rejects(challenge(stub({...objection,...patch}),'a',brief,active()))
  }
  for(const patch of [{feasible:'true'},{plan:''},{check:null},{approved:true}]) {
    await assert.rejects(challengeReview(stub(supported,{...feasible,...patch}),'a',()=>brief,noop,active()))
  }
  for(const context of [{...brief,knowledge:[]},{...brief,method:'send'}, {...brief,relationship:'trust'}]) {
    const worker=stub(objection)
    await assert.rejects(challenge(worker,'a',context,active()))
    assert.equal(worker.calls.length,0)
  }
  await assert.rejects(challenge(stub(objection),'b',brief,active()))
  for(const [mode,value] of [['challenge',objection],['countercheck',supported],['resolution',feasible]] as const) {
    const job=formatJob({[mode]:true,data:'{}',instructions:'Test'})
    const reply=(v:object)=>({choices:[{message:{content:JSON.stringify(v)},finish_reason:'stop'}],
      usage:{prompt_tokens:128,completion_tokens:60}})
    assert.deepEqual(JSON.parse(decode(job,reply(value)).text),value)
    assert.throws(()=>decode(job,reply({...value,action:'approve'})))
  }
})

test('new disclosures require their own grants and expose no earlier answer to the contributor',async()=>{
  const {a,b,send}=exchange('goal',{proposal:'first reply',evidence:'source'},'criterion')
  send('a',{action:'clarifyWork',text:'Fresh question?',model:true})
  const input=inputs(b,'b','contribute',Date.now())
  const worker=stub(objection)
  await challengeReview(worker,'b',()=>({...input,knowledge:['selected']}),noop,active())
  assert.match(worker.calls[0],/Fresh question/)
  assert.doesNotMatch(worker.calls[0],/first reply|criterion/)
  send('b',{action:'answerWork',text:'manual only',source:'log',model:false})
  assert.throws(()=>inputs(a,'a','combine',Date.now()))
})

test('the owner API rejects excluded tasks, missing grants and stale scopes before opening notes',async()=>{
  const {a,b}=exchange('goal',{proposal:'reply',evidence:'source'},'criterion')
  const db=new DatabaseSync(':memory:')
  let reads=0
  const key=randomBytes(32)
  function agent(side:'a'|'b',work:Work,ready=true) {
    return workAgent(side,db,'pair',()=>key,()=>({work,revision:1}),
      ()=>{reads++;return {notes:[],revision:3}},()=>ready)
  }
  const cmd={action:'reason',approved:true,book:3,ids:[randomUUID()],lessons:[],task:'challenge',options:false}
  try {
    for(const patch of [{action:'workRelevance'},{approved:false},{options:true},{ids:[]},{lessons:['one']},
      {send:true},{task:'resolution'},{challenge:objection}]) {
      await assert.rejects(agent('a',a)({...cmd,...patch},1,active(),noop))
    }
    await assert.rejects(agent('a',a)(cmd,1,active()))
    await assert.rejects(agent('a',a)(cmd,2,active(),noop))
    await assert.rejects(agent('a',a,false)(cmd,1,active(),noop))
    await assert.rejects(agent('a',{...a,closed:'withdrawn'})(cmd,1,active(),noop))
    await assert.rejects(agent('a',{...a,expires:Date.now()})(cmd,1,active(),noop))
    a.response!.model=false
    await assert.rejects(agent('a',a)(cmd,1,active(),noop))
    delete b.response
    b.request!.model=false
    await assert.rejects(agent('b',b)(cmd,1,active(),noop))
    assert.equal(reads,0)
  } finally {db.close();key.fill(0)}
})
