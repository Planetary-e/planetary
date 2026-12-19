import test from 'node:test'
import assert from 'node:assert/strict'
import { advice, changeMethod, induce, methodHistory, reviewMethod, situation,
  type Example, type MethodFacts } from '../src/learned-method.ts'
import { study } from '../scripts/method-study.ts'

test('Method induction generates a new procedure from outcomes and never grants itself approval',()=>{
  const {training}=methodHistory()
  const owner=reviewMethod()
  assert.equal(owner.active,false)
  assert.equal(owner.canAdopt,true)
  assert.equal(owner.rules.length,6)
  assert.equal(owner.baseline.length,4)
  assert.deepEqual(owner.rules,induce(training).rules())
  assert.deepEqual(owner.rules,induce(training.reverse()).rules())
  assert.equal(owner.gains,1)
  assert.equal(owner.losses,0)
  assert.equal(owner.total,6)

  // New outcome combinations change the tests and leaves. This task policy
  // has no hand-written branch in the generator or the original checklist.
  const different: Example[]=[0,2,16,18].map(n=>({facts:situation(n),
    best:n===18?'source':n===2?'dependency':'draft'}))
  const other=induce(different)
  assert.equal(other.choose(situation(19)),'source')
  assert.equal(other.choose(situation(3)),'dependency')
  assert.equal(other.choose(situation(17)),'draft')
  assert.equal(other.rules().length,3)
  assert.notDeepEqual(other.rules(),owner.rules)
  const approved=changeMethod(undefined,'adopt')
  assert.equal(reviewMethod(approved).version,2)
  assert.match(advice(situation(23),approved),/prerequisite/)
  assert.match(advice(situation(23)),/question/)
  // An altered display, sample or exported fixture cannot alter a later
  // suggestion. Another owner starting without state still sees version 1.
  owner.rules[0]='send'
  training[0].best='draft'
  different[0].facts.urgent=true
  assert.deepEqual(reviewMethod(approved).rules,induce(methodHistory().training).rules())
  assert.equal(other.choose(situation(3)),'dependency')
  assert.equal(reviewMethod().version,1)
})

test('Method induction restores all 32 prior recommendations and rejects a stale decision',()=>{
  const first=changeMethod(undefined,'adopt')
  const persisted=JSON.parse(JSON.stringify(first))
  assert.throws(()=>changeMethod(undefined,'restore'))
  assert.throws(()=>changeMethod(persisted,'adopt'))
  assert.throws(()=>changeMethod(persisted,'publish' as 'restore'))
  assert.throws(()=>reviewMethod({...first,evidence:'old'}))
  assert.throws(()=>reviewMethod({...first,revision:9 as 2}))
  assert.throws(()=>reviewMethod(Object.assign({},first,{approved:true})))
  const restored=changeMethod(persisted,'restore')
  assert.equal(reviewMethod(restored).version,1)
  assert.equal(reviewMethod(restored).revision,3)
  assert.throws(()=>changeMethod(restored,'adopt'))
  for(let i=0;i<32;i++)assert.equal(advice(situation(i),restored),advice(situation(i)))
})

test('Method induction allows only exact flag records and fixed outputs within the resource ceiling',()=>{
  const {training}=methodHistory()
  const bad=[...training]
  bad[1]={...bad[1],best:'publish' as Example['best']}
  assert.throws(()=>induce(bad))
  assert.throws(()=>induce(new Array(33)))
  assert.throws(()=>induce(new Array(3)))
  assert.throws(()=>induce(Object.assign([...training],{execute:true})))
  assert.throws(()=>induce(training.concat(training)))
  for(const d of [5,-1,1.5,NaN])assert.throws(()=>induce(training,d))
  assert.throws(()=>induce([training[0]]))
  assert.throws(()=>situation(32))
  assert.throws(()=>advice({...situation(3),outside:1} as unknown as MethodFacts))
  assert.throws(()=>advice(Object.assign(situation(3),{permit:'send'})))
  let touched=false
  const malformed=Object.defineProperty(situation(5),'urgent',{get(){touched=true;return true}})
  assert.throws(()=>advice(malformed))
  Object.defineProperty(training,0,{get(){touched=true;return {}}})
  assert.throws(()=>induce(training))
  assert.equal(touched,false)
  // All 32 combinations with a parity target cannot be fit at depth four.
  const full: Example[]=Array.from({length:32},(_,n)=>({facts:situation(n),
    best:Object.values(situation(n)).filter(Boolean).length%2?'draft':'question'}))
  const bounded=induce(full)
  assert(bounded.rules().length<=16)
  assert(full.some(row=>bounded.choose(row.facts)!==row.best))
})

test('Method induction retains the transfer losses and stronger fixed control',()=>{
  const result=study()
  assert.deepEqual(result.controls.map(c=>[c.name,c.correct]),[
    ['current',9],['dependencyFirst',11],['shortlist',9],['nearest',7],['depth1',9],['depth3',10],['generated',10]
  ])
  const candidate=result.controls.find(x=>x.name==='generated')
  assert(candidate)
  assert.deepEqual([candidate.replay,candidate.check,candidate.gains,candidate.losses,candidate.questions],
    [14,6,1,0,2])
  assert.equal(result.changedOwner.correct,9)
  assert.equal(result.changedOwner.losses,1)
  assert.equal(result.changedBaseline.correct,10)
  assert.deepEqual(result.misses,[20,12])
  assert(result.adoptable&&result.restored)
})
