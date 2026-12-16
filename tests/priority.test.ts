import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { bank,batches,hash,criterion,neutral,digest } from '../scripts/priority-bank.ts'
import { confirmation } from '../scripts/priority-confirm.ts'
import { validation } from '../scripts/priority-validation.ts'
import { formatJob } from '../src/qwen.ts'
import { analysisMs,quick } from '../src/effort.ts'

test('the three owner studies have disjoint goals, fixed rubrics and separate effort records',()=>{
  const seen=new Set<string>()
  for(const [name,rows] of [['priority',bank],['priority-confirm',confirmation],['priority-validation',validation]] as const){
    const data=JSON.parse(readFileSync(new URL('./fixtures/'+name+'-scores.json',import.meta.url),'utf8'))
    assert.equal(data.hash,digest({bank:rows,criterion,neutral}))
    if(name==='priority')assert.equal(hash,data.hash)
    assert.equal(data.rows.length,rows.length)
    for(const r of rows.filter(r=>r.kind==='choice')){
      assert(!seen.has(r.goal))
      seen.add(r.goal)
      assert(r.priorities.includes(r.preferred))
      assert(r.b.includes(r.tests[0].split(' ')[2]))
    }
    for(const [i,t] of data.rows.entries()){
      assert.equal(t.n,i)
      assert.equal(t.kind,rows[i].kind)
      assert.equal(t.status==='ask',t.questionWords>0)
      for(const owner of [t.low,t.high]){
        assert.equal(owner.pick==='none',t.status!=='ask')
        if(owner.correct)assert(t.valid && owner.matched && owner.pick==='answered')
        for(const score of [t.base,owner.full,owner.first,owner.revised].filter(Boolean)){
          assert.deepEqual(Object.keys(score).sort(),['action','bits','violation'])
          assert.match(score.bits,rows[i].expected==='plan'?/^(?:[01]{3})?$/:/^[01]?$/)
        }
        if(owner.pick==='skip'||t.status==='pause')assert.notEqual(owner.first.action,'plan')
      }
    }
    for(const role of ['full','tap']){
      assert.equal(data.costs[role+'-low'].reasoning,0)
      assert(data.costs[role+'-high'].reasoning>0)
    }
  }
  assert.equal(seen.size,42)
  for(const ids of batches)assert.equal(new Set(ids.map(i=>bank[i].goal)).size,ids.length)
})
test('recognition and source extraction use bounded quick decoding independent of drafting effort',()=>{
  for(const mode of ['judgment','support','prioritized','detailed']){
    const job=formatJob({[mode]:true,data:'{}',instructions:'test'},{effort:'high',loop:false})
    const drafting=['prioritized','detailed'].includes(mode)
    assert.equal(job.chat_template_kwargs.enable_thinking,drafting)
    assert.equal(job.cache_prompt,false)
  }
  assert.equal(analysisMs(quick),25000)
  assert.equal(analysisMs(quick,undefined,true),60000)
})
