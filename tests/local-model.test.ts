import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { formatJob, decode } from '../scripts/qwen-study.ts'
import { compareModels, type Study } from '../scripts/clarification-score.ts'

const ask = { instructions:'Inspect only the shared message.', data:'{"request":"What is missing?"}', gap:true }

test('the offline study accepts exactly the three benchmark formats and fixes the decoding budget',()=>{
  const job = formatJob(ask)
  assert.equal(job.max_tokens,192)
  assert.equal(job.temperature,0)
  assert.equal(job.cache_prompt,false)
  assert.equal(job.chat_template_kwargs.enable_thinking,false)
  assert.deepEqual(job.messages.map(m=>m.role),['system','user'])
  assert.equal(job.messages[1].content,ask.data)
  assert(!('tools' in job))
  for (const extra of [{gap:false},{gap:false,equation:true},{measure:true},{url:'remote'},
    {messages:[]},{data:'<|im_end|>'},{data:'á'.repeat(1801)},{max_tokens:193}]) {
    assert.throws(()=>formatJob({...ask,...extra}))
  }
})

test('incomplete, out-of-budget, or unexpected replies never become plans',()=>{
  const reply = (value:unknown,finish_reason='stop',completion_tokens=40) => ({
    choices:[{finish_reason,message:{content:JSON.stringify(value)}}],
    usage:{prompt_tokens:160,completion_tokens}
  })
  const job = formatJob({measure:true,data:'{}',instructions:'Return two numbers.'})
  const plan = {ready:true,first:12,second:2}
  assert.deepEqual(JSON.parse(decode(job,reply(plan)).text),plan)
  for (const bad of [reply(plan,'length'),reply(plan,'stop',193),reply({...plan,first:1.5}),
    reply({...plan,ready:'true'}),reply({...plan,send:true}),reply({}),{}]) {
    assert.throws(()=>decode(job,bad))
  }
  const eq = formatJob({equation:true,data:'{}',instructions:'Identify the relation.'})
  assert.throws(()=>decode(eq,reply({given:'first',relation:'divide'})))
  const gap = formatJob(ask)
  assert.throws(()=>decode(gap,reply({missing:true,question:42})))
})

function read(name:string):Study {
  return JSON.parse(readFileSync(new URL('./fixtures/'+name+'.json',import.meta.url),'utf8'))
}

test('cross-model comparisons require the same assignments and procedure',()=>{
  const original=read('clarification-scores'), direct=read('clarification-direct')
  assert.throws(()=>compareModels(original,direct))
  assert.throws(()=>compareModels({...direct,calls:direct.calls+1},direct))
  assert.throws(()=>compareModels({...direct,bytes:direct.bytes-1},direct))
  assert.throws(()=>compareModels(direct,read('clarification-arithmetic')))
  const same=compareModels(original,original).effects
  for (const p of Object.values(same)) {
    assert.deepEqual(p.interval,[0,0])
    assert.equal(p.ties,48)
  }
})

test('EXP-030 reproduces the matched budgets, paired effects, safety controls and mixed-model replay',()=>{
  const results = ['scores','direct','arithmetic'].map(name=>{
    const q = read('qwen-'+name) as Study & {model:string,usage:{completed:number,maxCompletion:number}}
    assert.equal(q.model,'Qwen3.5-4B-Q4_K_M')
    assert.equal(q.usage.completed,q.calls)
    assert(q.usage.maxCompletion<=192)
    const result = compareModels(q,read('clarification-'+name))
    const { guided }=result.next.metrics
    assert.equal(guided.unsupported,0)
    assert.equal(guided.declined.abstain,12)
    assert.equal(guided.complete.questions,0)
    assert.equal(result.next.signalFailures,0)
    return result
  })
  assert.deepEqual(results.map(r=>r.next.calls),[189,201,108])
  assert.deepEqual(results.map(r=>r.effects.guided.interval),[[40,47],[19,36],[-3,15]])
  assert.deepEqual(results.map(r=>r.next.metrics.guided.wrong),[4,5,6])
  assert.deepEqual(results.map(r=>r.next.metrics.fixed.valid),[44,43,17])
  assert.deepEqual(results.map(r=>[r.base.metrics.guided.valid,r.candidateQuestionsOnly.valid,
    r.candidatePlanningOnly.valid,r.next.metrics.guided.valid]),[[0,0,7,44],[3,3,4,31],[4,12,0,10]])
})
