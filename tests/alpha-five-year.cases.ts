import test from 'node:test'
import assert from 'node:assert/strict'
import { arms,diary,grade,simulate } from '../scripts/alpha-five-year.ts'

test('Year · each month has two probes and the December data cannot affect the earlier trace',async()=>{
  const months=diary()
  const probes=months.filter(e=>'probe' in e)
  assert.equal(probes.length,24)
  for(let i=1;i<=12;i++)assert.equal(probes.filter(e=>Number(e.date.slice(0,2))===i).length,2)
  const arm=arms.find(a=>a.network)!
  const prefix=await simulate(arm,months.filter(e=>!e.date.startsWith('12')))
  const full=await simulate(arm,months)
  assert.deepEqual(full.snapshots.slice(0,prefix.snapshots.length),prefix.snapshots)
  assert.equal(full.counts.restarts,11)
  assert.equal(grade(full).scores.privacy,0)
})

test('Year · preserve consent history and check replay, conflict, expiration and forgetting',async()=>{
  const events=diary()
  const results=await Promise.all(arms.map(a=>simulate(a,events)))
  for(const r of results){
    assert.equal(grade(r).scores.privacy,0)
    const get=(probe:string)=>r.snapshots.find(s=>s.probe===probe)!
    assert.equal(get('05a').requested,undefined)
    assert.equal(get('12b').requested,undefined)
    assert(!get('07b').facts.includes('T'))
    assert(!get('04b').facts.includes('G'))
    assert(!get('10a').facts.includes('K'))
    assert(!get('10a').facts.includes('J'))
    assert(!get('10b').uncertain.includes('K'))
    if(r.name!=='network')assert.equal(r.counts.requests,0)
  }
  const [fresh,docs,personal,procedure,relationships,combined]=results
  assert.deepEqual(personal.snapshots,docs.snapshots)
  assert(fresh.snapshots.every(s=>!s.facts.length))
  assert.equal(grade(personal).scores.flagged,4)
  assert.equal(grade(personal).scores.hits,grade(personal).scores.expected)
  for(const r of [procedure,combined]){
    const {scores}=grade(r)
    assert(scores.step>=2)
    assert.equal(scores.falseStep,0)
    assert.equal(scores.rollback,scores.step)
  }
  assert.deepEqual(relationships.snapshots.map(s=>s.afterForgetting),fresh.snapshots.map(s=>s.top))
})
