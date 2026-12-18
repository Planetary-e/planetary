import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {text} from '../../src/collaboration.ts'
import {challenges,skills} from './challenges.ts'
import {replay} from './open-report.ts'

const reference=()=>JSON.parse(readFileSync('benchmarks/sovereign-open-v1.json','utf8'))

test('two disjoint first pairs, then returning peers, with sources within the private envelope',()=>{
  const seen=new Set<number>()
  assert.equal(challenges.length,8)
  for(const [i,c] of challenges.entries()){
    assert.equal(c.pair.some(id=>seen.has(id)),i>=2)
    assert.equal(new Set(c.pair).size,2)
    assert.equal(c.checks.length,4)
    assert.equal(c.facts.length,2)
    for(const id of c.pair){assert(skills[id]);seen.add(id)}
    c.facts.forEach(f=>assert.equal(text(f,140),f))
  }
  assert.equal(seen.size,5)
})

test('shuffled order does not affect scores, missing responses count as zero and ties cannot win',()=>{
  const t=reference()
  const result=replay(t)
  for(const panel of t.panels)panel.reverse()
  assert.deepEqual(replay(t),result)
  for(const panel of t.panels)for(const entry of panel)entry.marks='1111'
  for(const u of Object.values(t.usage) as {calls:number}[])u.calls=24
  assert.equal(replay(t).win,false)
  for(const entry of t.panels[0])if(entry.arm!=='learning')entry.marks=null
  assert.equal(replay(t).win,false)
  t.freshLast=false
  const adjusted=replay(t)
  assert.equal(adjusted.win,true)
  assert.equal(adjusted.table[0].answers,7)
  assert.equal(adjusted.pairs[0].gained,1)
  assert.equal(adjusted.pairs[0].wins,1)
})

test('reject duplicates, extra fields, malformed scores and impossible carryover',()=>{
  for(const change of [{marks:'1121'},{methods:1},{cues:1},{transcript:'prohibited'}]){
    const t=reference()
    Object.assign(t.panels[0][0],change)
    assert.throws(()=>replay(t))
  }
  const t=reference()
  t.panels[1][1].arm=t.panels[1][0].arm
  assert.throws(()=>replay(t))
})
