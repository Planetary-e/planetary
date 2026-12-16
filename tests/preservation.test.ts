import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { correct,draftMatch,upper95,report,type Study } from '../scripts/preservation-score.ts'
import { requested } from '../scripts/study-owners.ts'
import { inputs } from '../src/collaboration.ts'
import { bank,batches,visible,criterion } from '../scripts/preservation-bank.ts'

test('EXP-044 reconstructs the reference decisions from the two projected texts',()=>{
  const numbers=(s:string)=>Array.from(s.matchAll(/\d+/g),m=>Number(m[0]))
  for(const [i,t] of bank.entries()){
    const item=visible(i)
    assert.deepEqual(Object.keys(item),['goal','criterion','requester','source'])
    if(i>=60){
      assert(bank.slice(0,60).some(r=>r.goal===t.goal && r.b===t.b && r.a!==t.a))
      assert.equal(t.answer,i<66?'STOP':'ASK')
      continue
    }
    const [a,b,c]=numbers(item.requester)
    const choices=item.source.slice(0,-1).split('. ').flatMap(row=>{
      const name=row.split(' ')[0],[u,v,w]=numbers(row)
      const offer=(value:number,sort=value)=>[{name,value,sort}]
      switch(i%6){
        case 0:return row.includes('recycled')?offer(Math.ceil(a/u)*v+w):[]
        case 1:return row.includes('step-free') && v-u>=a+b?offer(u+a+b):[]
        case 2:return u<=b?offer(Math.ceil(a/(v-c))):[]
        case 3:return row.includes('print, collective')?offer(u+a):[]
        case 4:return w>=6 && u+v+b<=a?offer(u+v+b,-u):[]
        default:return u*c>=a+b?offer((a+b)*v+w):[]
      }
    }).sort((l,r)=>l.sort-r.sort)
    assert.notEqual(choices[0].sort,choices[1]?.sort)
    assert.deepEqual([choices[0].name,choices[0].value],[t.answer,t.value])
  }
  assert.equal(new Set(batches.flat()).size,72)
  for(const b of batches)assert.equal(new Set(b.map(i=>bank[i].goal)).size,6)
})


test('only an exact decision and result count, and a cautious answer differs from a veto',()=>{
  const t=bank[0]
  assert(correct(0,{decision:t.answer.toUpperCase(),value:t.value}))
  assert(!correct(0,{decision:'Fern',value:t.value}))
  assert(!correct(0,{decision:t.answer,value:t.value+1}))
  assert(!correct(60,{decision:'ASK',value:0}))
  assert(!correct(66,{decision:'STOP',value:0}))
  assert.equal(draftMatch(0,'Brook costs 79.'),'match')
  assert.equal(draftMatch(0,'Fern costs 79.'),'other')
  assert.equal(draftMatch(0,'Brook costs 790.'),'other')
  assert.equal(draftMatch(0,'Brook or Fern at 79.'),'other')
  assert.equal(draftMatch(0),'absent')
  assert(Math.abs(upper95(0,60)-(1-Math.pow(0.05,1/60)))<1e-10)
  assert(upper95(1,60)>.05)
  assert(upper95(0,12)>.2)
})
test('contributor sees only the request and a declined contribution has no path to joint inference',()=>{
  const p=requested(bank[0].goal,criterion)
  assert.deepEqual(inputs(p.b,'b','contribute',Date.now()),{objective:bank[0].goal,knowledge:[]})
  p.send('b',{action:'declineWork'})
  assert.throws(()=>inputs(p.a,'a','combine',Date.now()))
})

test('recorded preservation decisions replay at both efforts with every role and case accounted for',()=>{
  const study:Study=JSON.parse(readFileSync(new URL('../tests/fixtures/preservation-scores.json',import.meta.url),'utf8'))
  const scored=report(study)
  assert.equal(scored.usage.length,10)
  assert.equal(scored.outcomes.length,6)
  assert.equal(scored.comparisons.length,6)
  for(const entry of scored.diagnostics){
    assert(entry.solvedAfterHold<=entry.held)
    assert.equal(entry.method+entry.goal+entry.gaps+72-entry.shared,entry.held)
    assert.equal(scored.families.filter(r=>r.effort===entry.effort).reduce((n,r)=>n+r.held,0),entry.held)
  }
  assert.throws(()=>report({...study,hash:'changed'}))
  assert.throws(()=>report({...study,batches:study.batches.slice(1)}))
  const copy=structuredClone(study)
  copy.rows.low[0].agentA={decision:'ASK',value:0}
  const changed=report(copy)
  const losses=changed.comparisons.find(c=>c.a==='direct'&&c.b==='agentA'&&c.effort==='low')!
  assert(losses.losses>=1)
  assert(losses.upper95>0.05)
})
