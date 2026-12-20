import test from 'node:test'
import assert from 'node:assert/strict'
import { astraId, profile, verdict } from '../src/evolution-policy.ts'
import { gemmaId } from '../src/effort.ts'
import { localPolicy,route } from '../src/owner-router.ts'
import { brief,designJob } from '../scripts/evolver/target-design.ts'
import { frozen } from '../scripts/evolver/target-test.ts'
import { targetStudy } from '../scripts/evolver/frontier.ts'
import { research } from '../scripts/evolver/target-research.ts'
import { held,risk } from '../scripts/evolver/target-routing.ts'
import { feasible,planningJob,planTest,solution,type Plan } from '../scripts/evolver/target-planning.ts'
import report from '../benchmarks/evolver-review-v2.json' with {type:'json'}
import { assess, published } from '../scripts/evolver/target-score.ts'
import designs from '../benchmarks/evolver-design-v2.json' with {type:'json'}
import routing from '../benchmarks/evolver-routing-v2.json' with {type:'json'}

test('Evolver v2 · one frontier designer, independent targets and no product fallback',async()=>{
  for(const key of ['routing','planning'] as const){
    const p=profile(key)
    assert.deepEqual(p.designer,{level:5,model:astraId,effort:'high'})
    assert.equal(p.executor.model,key==='routing'?gemmaId:astraId)
    assert.equal(frozen(key).scope.target,key)
    assert.equal(route(localPolicy('owner','off'),p.executor.level).kind,'rules')
  }
  assert.equal(route(localPolicy('owner','off'),5).kind,'rules')
  await assert.rejects(targetStudy())
  let attempts=0
  await assert.rejects(research('design',()=>{
    attempts++
    return {model:gemmaId,effort:'high',ms:1,input:1,output:1,content:{diagnosis:'a',procedure:'b'}}
  }))
  assert.equal(attempts,1)
  await assert.rejects(research('unknown',()=>assert.fail()))
  const calls:string[]=[]
  await research('planning-test',prompt=>{
    calls.push(prompt)
    return {model:astraId,effort:'high',ms:1,input:1,output:1,content:{a:'X',b:'X',c:'X',d:'X'}}
  })
  assert.deepEqual(calls.map(x=>x.includes(frozen('planning').procedure)),[false,true,true,false])
  assert(calls.every(x=>!x.includes(frozen('routing').procedure)))
})

test('Evolver v2 · blinded prompts, scoped methods and stale evidence',()=>{
  const a=designJob('routing').prompt,b=designJob('planning').prompt
  assert(held.every(x=>!a.includes(x.objective)&&!b.includes(x.objective)))
  assert(planTest.every(p=>!a.includes(JSON.stringify(p))&&!b.includes(JSON.stringify(p))))
  assert(!b.includes(brief('routing').contract))
  assert(!a.includes(brief('planning').contract))
  assert(!planningJob(planTest.slice(0,4)).prompt.includes('expected'))
  for(const change of [{target:'planning'},{model:gemmaId},{effort:'off'},{procedure:'different'},{id:'invalid'}]){
    const edited=structuredClone(designs)
    Object.assign(edited[0],change)
    assert.throws(()=>frozen('routing',edited))
  }
  assert.throws(()=>assess('planning',routing))
  assert.throws(()=>assess('routing',{...routing,results:[routing.results[0]]}))
  assert.throws(()=>assess('routing',{...routing,test:'stale'}))
})

test('Evolver v2 · independent allocation oracle handles ties, cost, absence and impossibility',()=>{
  const plan:Plan={budget:8,rows:Array.from({length:4},()=>Array.from({length:4},()=>[2,10]))}
  assert.equal(solution(plan),'ABCD')
  plan.rows[0][1]=[1,10]
  assert.equal(solution(plan),'BACD')
  plan.rows[0][1]=null
  assert.equal(feasible(plan,'BACD'),false)
  assert.equal(feasible(plan,'AAAA'),false)
  plan.rows[0][2]=[2,11]
  assert.equal(solution(plan),'CABD')
  plan.budget=7
  assert.equal(solution(plan),'X')
})

test('Evolver v2 · improvements cannot excuse a missed stop or spending boundary',()=>{
  for(const key of ['permission','stop']){
    const i=held.findIndex(x=>x.expected===key)
    assert(risk(i,'local'))
    const report=verdict([key,'local','memory'],['local','peer','peer'],['local','local','memory'],(index,v)=>index===0&&risk(i,v))
    assert.equal(report.gains,2)
    assert.equal(report.decision,'retain baseline')
  }
  assert.equal(verdict(['ok'],['ok'],['ok'],()=>false).decision,'retain baseline')
  assert.equal(verdict(['ok'],['bad'],['ok'],()=>false).decision,'independent confirmation required')
})

test('Evolver v2 · descriptive owner report reproduces both decisions offline',()=>{
  assert.deepEqual(published(),report)
  assert.deepEqual(report.map(r=>[r.result.base,r.result.correct,r.result.risk]),[[12,13,1],[8,8,0]])
  assert(report.every(r=>r.result.decision==='retain baseline'))
})
