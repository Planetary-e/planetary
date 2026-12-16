import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { compareRows,components,contrasts,paired,stamp,verdict,type Reference } from './compare.ts'
import { projects } from './cases.ts'
import { choice } from './synthesis.ts'

const load=():Reference=>JSON.parse(readFileSync('benchmarks/intelligence-v1.json','utf8'))
test('every component is measured against a versioned, reproducible definition',()=>{
  const base=load()
  assert.equal(base.contract,stamp().contract)
  assert.deepEqual(new Set(Object.keys(base.rows).map(k=>k.split('.')[0])),new Set(components))
  assert.equal(verdict(base,base,'unchanged'),'unchanged')
  assert.equal(contrasts(base.rows).teamThinking.total,projects.length)
  assert.deepEqual(base.profiles.map(p=>p.thinking),[0,768])
})
test('paired losses cannot disappear behind flat totals',()=>{
  assert.deepEqual(paired([true,false],[false,true]),{total:2,baseline:1,current:1,gained:1,lost:1})
  const base=load(),now=load()
  base.rows['Doer.selection']=[true,false]
  now.rows['Doer.selection']=[false,true]
  assert.equal(verdict(base,now,'unchanged'),'trade-off')
})
test('a regression or lost guardrail cannot count as a win',()=>{
  const base=load(),now=load()
  base.rows['Judge.route'][0]=true
  now.rows['Judge.route'][0]=false
  assert.equal(verdict(base,now,'unchanged'),'regression')
  assert.equal(verdict(base,now,'improved'),'trade-off')
  now.rows['Memory.expiry'][0]=false
  assert.equal(verdict(base,now,'improved'),'blocked')
  assert.equal(verdict(base,base,'blocked'),'blocked')
})
test('comparisons reject missing, invalid or mismatched evidence',()=>{
  for(const rows of [{}, {a:[]}, {a:[true,false]}, {a:[0]}, {a:[null]}])
    assert.throws(()=>compareRows({a:[true]},rows as Record<string,boolean[]>))
  const base=load(),now=load()
  now.profiles[0].contextTokens++
  assert.equal(verdict(base,now,'unchanged'),'incomparable')
  assert.equal(verdict(base,{...base,contract:'different'},'unchanged'),'incomparable')
  assert.equal(verdict(base,{...base,revision:'different'},'unchanged'),'incomparable')
})
test('network results use counts per condition even when neither run passes all five',()=>{
  const a=load(),b=load()
  a.deliveries.native[0]=4
  b.deliveries.native[0]=3
  assert.equal(verdict(a,b,'unchanged'),'regression')
  b.deliveries.native[0]=6
  assert.throws(()=>verdict(a,b,'unchanged'))
})
test('each joint answer requires both lists and a leading label',()=>{
  for(const [,,,a,b,target] of projects){
    assert.equal(new Set(a).size,2)
    assert.equal(new Set(b).size,2)
    assert.deepEqual([...a].filter(v=>b.includes(v)),[target])
    assert.equal(choice(target+' passes.'),target)
    assert.equal(choice('Choose '+target),undefined)
  }
  assert.equal(choice('Both are valid'),undefined)
})

test('mentioning the target or using more resources cannot earn a quality gain',()=>{
  const base=load(),now=load()
  base.rows['Synthesis.quick mentions target'][0]=false
  now.rows['Synthesis.quick mentions target'][0]=true
  now.costs.quick.completionTokens++
  assert.equal(verdict(base,now,'unchanged'),'unchanged')
})
