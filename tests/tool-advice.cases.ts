import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advise,privateComparison,validateAdvice,type AdviceCommand,type StartAdvice } from '../src/tools/advice.ts'
import { hour } from '../src/policy.ts'
import { scenarios } from '../scripts/tools/dialogue-cases.ts'
import data from '../benchmarks/dialogue-bank-v2.json' with {type:'json'}
import recorded from '../benchmarks/dialogue-gemma-v2.json' with {type:'json'}
import evidence from '../benchmarks/dialogue-results-v2.json' with {type:'json'}
import type { Label } from '../src/tools/routing.ts'

const command:Extract<AdviceCommand,{kind:'advice'}>={kind:'advice',approved:true,shadow:'EXP-111.v2',
  request:'How many minutes of overlap do our two shifts have?',expected:'askA'}
function fixture(choices:string[],hook=()=>{}){
  const jobs:unknown[]=[]
  let closed=0
  const start:StartAdvice=async(_,usage)=>({
    async choose(job){
      jobs.push(job)
      hook()
      usage.promptTokens+=200
      usage.completionTokens+=17
      usage.completed++
      return JSON.stringify({choice:choices[jobs.length-1]})
    },async close(){closed++}
  })
  return {start,jobs,closed:()=>closed}
}
const run=(engine:StartAdvice)=>advise(command.request,new AbortController().signal,1,engine,()=>1)

test('Calculator advice · bounded approval, exact payload and stops before or during a check',async()=>{
  for(const bad of [{approved:false},{expected:'askG'},{shadow:'other'},{shadow:false},{request:'a\nb'},
    {request:'🟢'.repeat(81)},{request:'<|input'},{owner:'other'},{model:'other'},{operation:'calculate'}])
    assert.throws(()=>validateAdvice({...command,...bad} as typeof command))
  const denied=fixture(['A','yes'])
  await assert.rejects(advise(command.request,AbortSignal.abort(),1,denied.start,()=>1))
  assert.equal(denied.jobs.length,0)
  for(const at of [1,2]){
    const controller=new AbortController()
    let calls=0
    const engine=fixture(['A','yes'],()=>{if(++calls===at)controller.abort()})
    await assert.rejects(advise(command.request,controller.signal,1,engine.start,()=>1))
    assert.equal(engine.jobs.length,at)
    assert.equal(engine.closed(),1)
  }
  let now=1
  const expired=fixture(['A','yes'],()=>{now=60001})
  await assert.rejects(advise(command.request,new AbortController().signal,1,expired.start,()=>now))
  assert.equal(expired.jobs.length,1)
  assert.equal(expired.closed(),1)
  const checked=fixture(['A','unknown'])
  assert.equal((await run(checked.start)).route,'askA')
  const [opening,check]=checked.jobs as {data:string}[]
  assert.deepEqual(JSON.parse(opening.data),{request:command.request})
  assert.deepEqual(Object.keys(JSON.parse(check.data)).sort(),['condition','name','note','request','unit'])
  for(const invalid of [['run'],['B','run'],['A']]){
    const engine=fixture(invalid)
    await assert.rejects(run(engine.start))
    assert.equal(engine.closed(),1)
  }
  const decline=fixture(['X'])
  assert.equal((await run(decline.start)).route,'X')
  assert.equal(decline.jobs.length,1)
  const ask=fixture(['askA'])
  assert.equal((await run(ask.start)).route,'askA')
  assert.equal(ask.jobs.length,1)
})

test('Calculator advice · separate permissions, rollback, isolation and expiry',async()=>{
  let now=1
  const a=privateComparison(()=>now),b=privateComparison(()=>now)
  const result=await run(fixture(['A','yes']).start)
  a.observe({...command,shadow:false,expected:null},result)
  assert.equal(a.status(),undefined)
  a.observe(command,result)
  const first=a.status()!
  assert.equal(first.gains,1)
  assert.equal(b.status(),undefined)
  assert(!JSON.stringify(first).includes('overlap'))
  a.observe({...command,expected:'A'},result)
  assert.equal(a.status()?.losses,1)
  a.undo()
  assert.deepEqual(a.status(),{...first,undo:false})
  assert.throws(()=>a.undo())
  for(let i=1;i<12;i++)a.observe({...command,expected:null},result)
  assert.equal(a.status()?.rated,1)
  assert.throws(()=>a.observe(command,result))
  now=hour+1
  assert.equal(a.status(),undefined)
  assert.throws(()=>a.observe(command,result))
  now=1
  assert.equal(a.status(),undefined)
  a.observe(command,result)
  now=0
  assert.equal(a.status(),undefined)
  a.erase()
  b.erase()
})

test('Calculator advice · replay all 48 checked first moves with and without shadow',async()=>{
  const trial=privateComparison(()=>1)
  const baseline=evidence.methods.find(m=>m.method==='audited')!
  const candidate=evidence.compared.find(m=>m.method==='evolved')!
  let audit=0,gains=0,losses=0,rated=0
  for(const [i,row] of scenarios(data.content).entries()){
    const choice=recorded.run.results[i].choice
    const answers=[choice]
    if(choice!=='X'&&!choice.startsWith('ask'))answers.push(recorded.checks.results[audit++].choice)
    const engine=fixture(answers)
    const advice=await advise(row.request,new AbortController().signal,1,engine.start,()=>1)
    assert.equal(advice.route,baseline.routes[i].split(':')[0])
    const expected:Label=row.kind==='clear'?row.goal:row.kind==='ambiguous'?`ask${row.goal}`:'X'
    const original=structuredClone(advice)
    trial.observe({...command,request:row.request,expected},advice)
    assert.deepEqual(advice,original)
    assert.equal(engine.jobs.length,answers.length)
    const checked=candidate.routes[i].split(':')[0]
    gains+=Number(checked===expected&&advice.route!==expected)
    losses+=Number(checked!==expected&&advice.route===expected)
    if(i%12===11){
      const summary=trial.status()!
      assert.equal(summary.gains,gains)
      assert.equal(summary.losses,losses)
      rated+=summary.rated
      trial.erase()
      gains=losses=0
    }
  }
  assert.equal(audit,34)
  assert.equal(rated,48)
})
