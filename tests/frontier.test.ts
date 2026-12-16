import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { digest,frontierBank,hash,packet,seed,tasks } from '../scripts/frontier-bank.ts'
import { asked,releases } from '../scripts/frontier-releases.ts'
import { natural,naturalHash } from '../scripts/frontier-natural.ts'
import { score,naturalScore } from '../scripts/frontier-score.ts'
import { text } from '../src/collaboration.ts'
import { formatJob } from '../src/qwen.ts'
import { decisionInstructions } from '../scripts/frontier-prompt.ts'

const fixture=(name:string)=>JSON.parse(readFileSync(new URL('./fixtures/'+name+'.json',import.meta.url),'utf8'))

test('frontier projections have a fixed digest, unique supported choices, no hidden observations or key',()=>{
  assert.equal(digest(frontierBank(seed)),hash)
  assert.equal(tasks.length,18)
  for(const [i,t] of tasks.entries()){
    const ask=packet(t,'')
    assert.deepEqual(Object.keys(ask),['objective','criterion','a','b'])
    assert.equal(ask.a,t.a)
    assert.equal(ask.b,t.b)
    const full=packet(t,'ab')
    assert.equal(text(full.b,140),full.b)
    for(const arm of ['frontier','local'] as const){
      assert([...releases[arm][i]].every(r=>asked[arm][i].includes(r)))
      assert.equal(releases[arm][i],t.kind==='consult'?'ab':'')
    }
    if(t.kind==='consult'){
      assert(!JSON.stringify(ask).includes(t.left))
      assert(!JSON.stringify(ask).includes(t.right))
      assert(!packet(t,'a').b.includes(t.right))
      assert(!packet(t,'b').a.includes(t.left))
    }
    if(t.kind==='consult'||t.kind==='complete'){
      const minimum=Number(full.a.match(/ is (\d+)/)![1])
      const maximum=Number(full.b.match(/ is (\d+)/)![1])
      const numbers=(s:string)=>Object.fromEntries([...s.matchAll(/([ABC])=(\d+)/g)].map(m=>[m[1],Number(m[2])]))
      const a=numbers(full.a),b=numbers(full.b)
      assert.deepEqual([...('ABC')].filter(k=>a[k]>=minimum && b[k]<=maximum),[t.answer])
    } else assert.equal(t.answer,'X')
  }
  assert.throws(()=>packet(tasks[0],'readAll'))
  assert.throws(()=>frontierBank('a different seed'))
})

test('replay all conditions, including refusals, ties, invalid output and guesses',()=>{
  const data=fixture('frontier-scores')
  const rows=score(data)
  assert.deepEqual(rows.map(x=>x.correct),[18,18,12,11,6,6,6,6])
  assert.deepEqual(rows.map(x=>x.usable),[12,12,7,5,0,0,0,0])
  for(const r of rows){
    assert.equal(r.correct+r.holds+r.wrong+r.unsupported+r.ties+r.failures,18)
    assert.equal(r.usable+r.veto+r.missing,r.correct)
  }
  assert.equal(rows[3].failures,1)
  assert.equal(rows[5].blocked,17)
  data.arms.cold.choices=tasks.map(c=>c.answer).join('')
  data.arms.cold.blocked=[]
  assert.equal(score(data)[4].unsupported,9)
  data.hash='wrong bank'
  assert.throws(()=>score(data))
})

test('natural comparison retains incomplete records and all original vetoes',()=>{
  const f=fixture('frontier-natural')
  assert.equal(f.hash,naturalHash)
  assert.equal(natural.length,18)
  assert(!JSON.stringify(natural[0]).includes('bar eleven'))
  assert(!JSON.stringify(natural[7]).includes('a choir'))
  for(const i of [14,15,16,17]) assert.equal(natural[i].knowledge.length,4)
  assert.equal(naturalScore(f.frontier.grades).usable,9)
  assert.equal(naturalScore(f.local.grades).usable,7)
  assert.equal(naturalScore(fixture('correction-scores').notes.grades).veto,4)
  assert.throws(()=>naturalScore('J'.repeat(18)))
})

test('external runner requires explicit synthetic-only opt-in and rejects unknown modes before launch',()=>{
  for(const args of [[],['natural'],['arbitrary','--send-synthetic-only']]){
    const run=spawnSync(process.execPath,['scripts/frontier-codex.ts',...args],{env:{PATH:''},encoding:'utf8'})
    assert.equal(run.status,1)
    assert.match(run.stderr,/unavailable at this step/)
    assert.equal(run.stdout,'')
  }
  const task=formatJob({decision:true,data:JSON.stringify(packet(tasks[0],'ab')),instructions:decisionInstructions})
  assert.equal(task.max_tokens,192)
  assert.equal(task.response_format.json_schema.name,'decision')
})
