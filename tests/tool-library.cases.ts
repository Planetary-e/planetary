import { execFileSync } from 'node:child_process'
import evidence from '../benchmarks/tool-results-v1.json' with {type:'json'}
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync,readFileSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { firstStore } from '../src/first-store.ts'
import { databasePath } from '../src/storage.ts'
import { caller,callScope } from '../src/tools/call.ts'
import { goals,builtin,validate,type Request,type Program } from '../src/tools/contract.ts'
import { isolated,scenarios,invoke,evaluate } from '../src/tools/runner.ts'
import { blank,changeLibrary,pack,unpack,type Context,type Command,type Library } from '../src/tools/library.ts'
import kit from '../benchmarks/toolsmith-v1.json' with {type:'json'}
import { opportunity } from '../scripts/tools/opportunity.ts'
import { toolsmith,assignmentStudy } from '../scripts/evolver/frontier.ts'
import { tasks } from '../scripts/tools/tasks.ts'
import prior from '../benchmarks/evolver-planning-v2.json' with {type:'json'}
import { solution,feasible } from '../scripts/evolver/target-planning.ts'

const reach=kit.reach as Program
const plan=scenarios(345,1)[0]
const input:Request={goal:'reach',plan:{...plan,budget:40},reserve:10}
function context(now=1000):Context{
  return {owner:'x',revision:'test',now,until:now+60000,clock:()=>now,signal:new AbortController().signal}
}
const apply=(lib:Library,c:Command,ctx=context())=>changeLibrary(lib,c,ctx)
const run={op:'run',request:input,engine:'builtin',recipe:false,judge:'owner'} as const

test('Tools · recurrence threshold, fixed frontier modes and a real generated diagnostic',async()=>{
  assert.equal(opportunity()?.repeats,8)
  const rows=structuredClone(prior.results)
  rows[0].ms=1
  assert.equal(opportunity(rows),null)
  await assert.rejects(toolsmith())
  await assert.rejects(assignmentStudy())
  const {costs,budget}=kit.diagnostic
  const rows4=costs.map((c,i)=>costs.map((_,j)=>i===j?[c,1] as [number,number]:null))
  for(const goal of goals){
    const program=kit[goal] as Program
    const results=await isolated(program,[{rows:rows4,budget},{rows:rows4,budget:budget-1}],1)
    assert.deepEqual(results.map(r=>r.choice),['ABCD','X'])
  }
})

test('Tools · reject host instructions, excess work, invalid input and plausible wrong answers',async()=>{
  for(const where of ['fetch','eval','cost','c0 c1','+','c0 neg '.repeat(15),'c0'+' neg'.repeat(24)]){
    assert.throws(()=>pack({...reach,where}))
  }
  assert.throws(()=>pack({...reach,order:[]}))
  assert.throws(()=>unpack(' '.repeat(1537)))
  assert.throws(()=>unpack(JSON.stringify({...pack(reach),id:'tampered'})))
  assert.throws(()=>unpack(JSON.stringify({...pack(reach),grant:true})))
  for(const reserve of [41,NaN,-1,0.5,Infinity])assert.throws(()=>validate({...input,reserve}))
  await assert.rejects(isolated(reach,Array(129).fill(plan),1))
  await assert.rejects(isolated(reach,[plan],1,AbortSignal.abort()))
  const wrong={...reach,where:'c0'}
  await assert.rejects(invoke(input,wrong),/disagreement/)
  await assert.rejects(apply(blank(),{op:'import',file:JSON.stringify(pack(wrong))}),/failed independent/)
})

test('Tools · same cases as independent historical solver plus held out max-min assignments',async()=>{
  // Transfer the arithmetic to a different scale. Assign maintenance teams
  // to four schools. Costs now include a fixed travel fee per school and
  // the benefit counts restored seats, including zero and tied estimates.
  const plans=scenarios(18271,128).map(({budget,rows},i)=>({
    budget:budget*100+4*(i+1),
    rows:rows.map(row=>row.map(cell=>cell?
      [cell[0]*100+i+1,Math.floor(cell[1]/4)] as [number,number]:null))
  }))
  const held=tasks.map(({plan,reserve})=>({...plan,budget:plan.budget-reserve}))
  const alphabet=[...'ABCD']
  const all=alphabet.flatMap(a=>alphabet.flatMap(b=>alphabet.flatMap(c=>alphabet.map(d=>a+b+c+d))))
    .filter(x=>new Set(x).size===4)
  for(const goal of goals){
    const program=kit[goal] as Program
    const check=await evaluate(program,1)
    const optimized=await evaluate(program,2)
    assert.equal(check.cases,64)
    assert(optimized.work<check.work)
    for(const batch of [plans,held]){
      const expected=batch.map(p=>{
        if(goal==='reach')return solution(p)
        const valid=all.flatMap(choice=>{
          const v=feasible(p,choice)
          const minimum=v?Math.min(...[...choice].map((c,i)=>p.rows[i][alphabet.indexOf(c)]![1])):0
          return v?[{choice,...v,minimum}]:[]
        })
        return valid.sort((a,b)=>b.minimum-a.minimum||b.people-a.people||a.cost-b.cost)[0]?.choice??'X'
      })
      for(const revision of [1,2] as const){
        const answers=await isolated(program,batch,revision)
        assert.deepEqual(answers.map(x=>x.choice),expected)
        assert(answers.every(r=>r.work<=2400))
      }
      assert.deepEqual(batch.map(plan=>builtin({plan,reserve:0,goal}).choice),expected)
    }
  }
})

test('Tools · exact owner, request, tool version, decision, cancellation and deadline',async()=>{
  const call=caller('x',()=>1000)
  const entry={program:reach,revision:1 as const}
  const scope=callScope('x','a',input,entry)
  const grant={...scope,approved:true,expires:1001}
  for(const bad of [{owner:'y'},{expires:1000},{revoked:true},{approved:false},{task:'b'}])
    await assert.rejects(call('a',scope.operation,input,entry,{...grant,...bad}))
  await assert.rejects(call('a',scope.operation,input,{...entry,revision:2},grant))
  await assert.rejects(call('a',scope.operation,{...input,reserve:0},entry,grant))
  await assert.rejects(call('a','allocate/balance',input,entry,grant))
  const inFlight={...grant,revoked:false}
  const pending=call('a',scope.operation,input,entry,inFlight)
  inFlight.revoked=true
  await assert.rejects(pending)
  await call('a',scope.operation,input,entry,grant)
  await assert.rejects(call('a',scope.operation,input,entry,grant))
  const delegated={...run,judge:'gemma'} as const
  await assert.rejects(apply(blank(),delegated))
  await assert.rejects(apply(blank(),delegated,{...context(),judge:async()=> 'allocate/balance'}))
  let now=1000
  await assert.rejects(apply(blank(),delegated,{...context(),clock:()=>now,judge:async()=>{
    now+=60000
    return scope.operation
  }}))
})

test('Tools · private composition, distinct evidence, expiration and withdrawal',async()=>{
  assert(!((await apply(blank(),run)).library.learning))
  let lib=(await apply(blank(),{op:'learn'})).library
  for(const n of [1,1,1,2,3]){
    assert(!lib.learning?.recipe)
    const request=structuredClone(input)
    request.plan.rows[1][1]=[0,n]
    lib=(await apply(lib,{...run,request})).library
  }
  assert.deepEqual(lib.learning?.recipe,{version:1,goal:'reach',reserve:10,checks:24})
  assert(!lib.learning?.examples)
  assert(!JSON.stringify(lib).includes('rows'))
  const recipe={...run,recipe:true}
  await apply(lib,recipe)
  await assert.rejects(apply(lib,{...recipe,request:{...input,reserve:0}}))
  await assert.rejects(apply(lib,recipe,context(lib.learning!.until)))
  await assert.rejects(apply((await apply(lib,{op:'forget'})).library,recipe))
})

test('Tools · independent checks, rollback, retirement, encrypted restart and owner erase',async()=>{
  const goal='reach'
  const {library}=await apply(blank(),{op:'inspect',goal})
  const id=library.pending!.id
  const installed={...run,engine:'installed'} as const
  await assert.rejects(apply(library,installed))
  let lib=(await apply(library,{op:'install',id})).library
  lib=(await apply(lib,{op:'optimize',id,goal})).library
  assert.equal(lib.slots.reach?.revision,2)
  const {file}=await apply(lib,{op:'share',id,goal})
  assert.deepEqual(JSON.parse(file!),pack(reach))
  const other=await apply(blank(),{op:'import',file:file!})
  assert.equal(other.library.pending?.revision,1)
  await assert.rejects(apply(other.library,installed))
  lib=(await apply(lib,{op:'retire',id,goal})).library
  await assert.rejects(apply(lib,installed))
  await assert.rejects(apply(lib,{op:'share',id,goal}))
  lib=(await apply(lib,{op:'restore',id,goal})).library
  assert.equal(lib.slots.reach?.revision,1)
  assert.equal((await apply(lib,installed)).preview?.answer.choice,'ABCD')
  const root=mkdtempSync(join(tmpdir(),'planetary-workshop-'))
  const prior=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  const open=()=>firstStore('tools')
  let store=open()
  try{
    store.saveTools(lib)
    assert(!readFileSync(databasePath('a','tools','first-owner.sqlite')).includes(id))
    store.close()
    store=open()
    assert.deepEqual(store.tools(),lib)
    assert(!JSON.stringify(store.initial).includes(id))
    store.save(store.initial,'erase')
    assert.deepEqual(store.tools(),blank())
  }finally{
    store.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})

test('Tools · a valid-looking import can pass screening and fail later, so quarantine it',async()=>{
  const bundle=pack({...reach,where:reach.where+' p0 min'})
  const {library}=await apply(blank(),{op:'import',file:JSON.stringify(bundle)})
  const copy=await apply(library,{op:'install',id:bundle.id})
  const request=structuredClone(input)
  for(const cell of request.plan.rows[0])if(cell)cell[1]=0
  assert.equal(builtin(request).choice,'ABCD')
  const attempt={...run,engine:'installed',request} as const
  const result=await apply(copy.library,attempt)
  assert(!result.preview)
  assert.equal(result.library.slots.reach?.failed,true)
  assert.equal(result.library.slots.reach?.active,false)
  await assert.rejects(apply(result.library,attempt))
  for(const op of ['share','restore','optimize'] as const)
    await assert.rejects(apply(result.library,{op,id:bundle.id,goal:'reach'}))
  assert.deepEqual((await apply(result.library,{op:'remove',id:bundle.id,goal:'reach'})).library,blank())
})

test('Tools · paired replay keeps the recorded inputs, models, decisions and exact results',()=>{
  const report=JSON.parse(execFileSync(process.execPath,['scripts/tools/study.ts'],{encoding:'utf8'}))
  const stable=(r:typeof evidence)=>r.arms.map(({replayMs,breakEvenBatches,...record})=>record)
  assert.deepEqual(report.stamps,evidence.stamps)
  assert.deepEqual(stable(report),stable(evidence))
  assert.equal(report.overlap,1)
  assert.equal(report.impossible,2)
})
