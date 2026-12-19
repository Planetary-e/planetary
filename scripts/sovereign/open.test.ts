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

test('offline designs keep the original three fields without the personal planning evidence limit',async()=>{
  const {formatJob,decode}=await import('../../src/qwen.ts')
  const job=formatJob({design:true,instructions:'Draft a fictional design.',data:'{}'},{effort:'high',loop:false})
  assert.equal(job.max_tokens,960)
  assert.equal(job.cache_prompt,false)
  assert(job.chat_template_kwargs.enable_thinking)
  const schema=job.response_format.json_schema.schema
  assert.deepEqual(schema.required,['proposal','evidence','question'])
  for(const field of Object.values(schema.properties))assert.deepEqual(field,{type:'string'})
  const result={proposal:'Compare the two proposals.',evidence:'AB',question:'None'}
  const reply=(value:object)=>({choices:[{finish_reason:'stop',message:{content:JSON.stringify(value),reasoning_content:'synthetic marker'}}],
    usage:{prompt_tokens:120,completion_tokens:63}})
  assert.deepEqual(JSON.parse(decode(job,reply(result)).text),result)
  assert.throws(()=>decode(job,reply({...result,grant:true})))
  assert.throws(()=>decode(job,reply({...result,evidence:10})))
})

test('offline scorecards require local provenance, bounded attempts and unknown reasoning counts',async()=>{
  const {localIdentity}=await import('./open-report.ts')
  const t=reference()
  t.provider=localIdentity
  t.freshLast=false
  t.attempts=72
  for(const arm of ['direct','cold','learning']){
    t.usage[arm]={calls:24,input:6100,output:12000,ms:1000,reasoning:null,cached:0}
  }
  assert.equal(replay(t).table.length,3)
  for(const change of [{provider:'arbitrary'},{attempts:73},{attempts:71},{freshLast:true},{revision:'0'.repeat(40)}]){
    assert.throws(()=>replay({...t,...change}))
  }
  for(const change of [{output:23041},{cached:1},{reasoning:0},{transcript:'prohibited'}]){
    assert.throws(()=>replay({...t,usage:{...t.usage,cold:{...t.usage.cold,...change}}}))
  }
})

test('the offline replication retains missing answers and scores all common completions',()=>{
  const trial=JSON.parse(readFileSync('benchmarks/sovereign-open-gemma-v1.json','utf8'))
  const result=replay(trial)
  assert.equal(trial.attempts,68)
  assert.equal(result.completeCases,4)
  assert.equal(result.win,false)
  assert.deepEqual(result.table.map(r=>[r.answers,r.usable,r.points,r.commonPoints,r.methods,r.cues]),[
    [5,0,1,1,0,0],[6,0,3,2,0,0],[5,0,0,0,3,3]
  ])
  assert.equal(result.table.reduce((n,r)=>n+r.calls,0),60)
  assert.deepEqual(result.pairs.map(r=>[r.wins,r.ties,r.losses]),[[0,7,1],[2,5,1],[0,6,2]])
})
