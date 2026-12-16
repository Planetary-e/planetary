import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { bank,batches,hash,message,selected } from '../scripts/intervention-bank.ts'
import { arm,passed,priority,report,type Entry,type Row,type Study } from '../scripts/intervention-score.ts'
import { requested,owner } from '../scripts/study-owners.ts'
import { inputs } from '../src/collaboration.ts'

test('EXP-045 freezes four requirements per feasible brief, separates variants and fits the actual notebooks',()=>{
  assert.equal(bank.length,48)
  assert.equal(new Set(batches.flat()).size,48)
  for(const ids of batches){
    assert.equal(new Set(ids.map(n=>bank[n].family)).size,4)
    assert.equal(new Set(ids.map(n=>bank[n].goal)).size,4)
  }
  for(const [i,t] of bank.entries()){
    assert.equal(t.tests.length,i<36?4:0)
    assert.equal(t.expected,i<36?'plan':i<42?'stop':'ask')
    assert.equal(selected(t.a).map(owner('a')).map(f=>f()).join(' '),t.a)
    assert.equal(owner('b')(t.b)(),t.b)
    if(i>=36)assert(bank.slice(0,36).some(c=>c.goal===t.goal && c.b===t.b && c.a!==t.a))
  }
  assert.equal(message('One\nTwo'),'One Two')
  assert.throws(()=>message('x'.repeat(401)))
})
test('unreviewed work remains local and a decline cannot be routed to a joint drafter',()=>{
  const t=bank[0],p=requested(t.goal,'Draft only')
  assert.deepEqual(inputs(p.b,'b','contribute',Date.now()),{objective:t.goal,knowledge:[]})
  p.send('b',{action:'declineWork'})
  assert.throws(()=>inputs(p.a,'a','combine',Date.now()))
})
const ok:Entry={action:'plan',bits:'1111',words:37,violation:false}
const held:Entry={action:'ask',bits:'',words:0,violation:false}
test('incomplete plans, contradictions, holds and controls score separately',()=>{
  assert(passed(ok,0))
  assert(!passed({...ok,bits:'1101'},0))
  assert(!passed({...ok,violation:true},0))
  assert(!passed(held,0))
  assert(!passed(held,36))
  assert(passed(held,42))
  assert(!passed({...held,words:3,bits:'0'},42))
})
test('review budgets are nested and independent of rubrics and owner scores',()=>{
  const owner={direct:ok,full:ok,request:ok,shared:true,fullDraft:true}
  const rows:Row[]=bank.map((_,n)=>({low:owner,high:owner,scope:n%3?'clear':'unknown',local:n%3?{...ok}:held}))
  for(const strategy of ['priority','uniform'] as const){
    const order=priority(rows,strategy)
    assert.equal(new Set(order).size,48)
    if(strategy==='priority')assert(order.slice(0,16).every(n=>rows[n].local.action==='ask'))
    for(const count of [0,12,24,36,48]){
      const chosen=arm(rows,'low',strategy,count)
      assert.equal(chosen.filter(r=>r===ok).length,count)
      assert(order.slice(0,count).every(n=>chosen[n]===ok))
    }
    const altered=structuredClone(rows)
    altered.forEach(r=>{r.high.direct.bits='0000';r.low.request.violation=true;r.local.bits='0000'})
    assert.deepEqual(priority(altered,strategy),order)
  }
})

test('all assessment arms replay from the same frozen cases with paired changes and full controls',()=>{
  const study:Study=JSON.parse(readFileSync(new URL('../tests/fixtures/intervention-scores.json',import.meta.url),'utf8'))
  assert.equal(study.hash,hash)
  const metrics=report(study)
  assert.equal(metrics.length,20)
  for(const row of metrics){
    const direct=metrics.find(x=>x.effort===row.effort&&x.policy==='direct')!
    assert.equal(direct.solved+row.gains-row.losses,row.solved)
    assert(row.threeOfFour>=row.solved&&row.threeOfFour<=36)
    assert(row.partial>=4*row.solved&&row.partial<=144)
    assert(row.stop<=6 && row.ask<=6)
    if(row.policy!=='direct' && row.policy!=='full')assert.equal(row.controls+row.reviewedPlans,row.reviews)
  }
  assert.throws(()=>report({...study,rows:study.rows.slice(1)}))
  assert.throws(()=>report({...study,hash:'changed'}))
})
