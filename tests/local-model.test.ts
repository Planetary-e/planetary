import './alpha-six-evaluation.cases.ts'
import './alpha-six-learning.cases.ts'
import './alpha-six-owner.cases.ts'
import './alpha-five-limits.cases.ts'
import './alpha-five-preflight.cases.ts'
import './alpha-five-qualification.cases.ts'
import './alpha-five-task-map.cases.ts'
import './alpha-five-verification.cases.ts'
import './alpha-five-capture.cases.ts'
import './alpha-five-context.cases.ts'
import './alpha-five-memory.cases.ts'
import './alpha-five-writer.cases.ts'
import './alpha-five-review.cases.ts'
import './alpha-five-owner.cases.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseAdvice, prompt, startReasoner } from '../src/reason.ts'
import { revisePrompt } from '../src/reconciliation.ts'
import { formatJob, decode } from '../src/qwen.ts'
import { compareModels, type Study } from '../scripts/clarification-score.ts'

const ask = { instructions:'Inspect only the shared message.', data:'{"request":"What is missing?"}', gap:true }

test('the offline worker accepts only declared job shapes and fixes the decoding budget',()=>{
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

test('Qwen validates model decisions and never treats output fields as permissions', () => {
  const context = { objective:'Write a poem', knowledge:['A short one'] }
  const reply = (value:unknown) => ({
    choices:[{finish_reason:'stop',message:{content:JSON.stringify(value)}}],
    usage:{prompt_tokens:160,completion_tokens:40}
  })
  const valid = {proposal:'Try a sonnet.',evidence:'Short',question:'Which style?'}
  for (const task of ['plan','combine','contribute','assess'] as const) {
    const job = formatJob(prompt(task,context))
    assert.deepEqual(JSON.parse(decode(job,reply(valid)).text),valid)
    for (const extra of [{approved:true},{send:true},{evidence:[]},{proposal:2}]) {
      assert.throws(()=>decode(job,reply({...valid,...extra})))
    }
    const tool = reply(valid)
    Object.assign(tool.choices[0].message,{tool_calls:[{name:'send'}]})
    assert.throws(()=>decode(job,tool))
    assert.throws(()=>decode(job,{...tool,choices:[...tool.choices,...reply(valid).choices]}))
  }
  const review = formatJob(revisePrompt(context,valid.proposal,'independent'))
  assert.throws(()=>decode(review,reply(valid)))
  const plan = {review:'Review',plan:'Draft a verse.',check:'Check length.'}
  assert.deepEqual(JSON.parse(decode(review,reply(plan)).text),plan)
  const options = formatJob(prompt('plan',context,true))
  for (const [a,b,c,expected] of [[true,false,true,'A,C'],[false,true,false,'B'],[false,false,false,'X']]) {
    const raw = decode(options,reply({a,b,c,evidence:'Synthetic'}))
    assert.equal(JSON.parse(raw.text).proposal,expected)
  }
  const relevance = formatJob({instructions:'Compare',data:'{}',relevance:true})
  const note = {sharedIntent:'Related',relevance:'clearlyRelevant'}
  assert.throws(()=>decode(relevance,reply({...note,relevance:'yes'})))
  assert.throws(()=>decode(relevance,reply({...note,ids:['unselected']})))
  assert.deepEqual(JSON.parse(decode(relevance,reply(note)).text),note)
  for (const kind of ['shortlist','opening']) {
    const job = formatJob({instructions:'Decide',data:'{}',[kind]:true})
    assert.throws(()=>decode(job,reply({choice:'send'})))
    assert.equal(JSON.parse(decode(job,reply({choice:'A'})).text).choice,'A')
  }
})

test('a blank Gemma follow-up means none only in completed advice',()=>{
  const answer={proposal:'Use the west entrance.',evidence:'Gate log',question:''}
  const parse=(patch:object)=>parseAdvice(JSON.stringify({...answer,...patch}))
  assert.deepEqual(parse({}),{...answer,question:'none'})
  assert.equal(parse({question:'Is it open?'}).question,'Is it open?')
  for(const patch of [{proposal:''},{evidence:''},{question:null},{question:undefined},
    {question:' '},{question:'x'.repeat(651)},{approved:true}]){
    assert.throws(()=>parse(patch))
  }
})

test('missing or altered artifacts fail privately, with no automatic fallback',async t=>{
  const root = mkdtempSync(join(tmpdir(),'planetary-no-model-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const folder = join(root,'project','src')
  mkdirSync(join(folder,'tools'),{recursive:true})
  for (const name of ['qwen','windows-loopback','windows-private','runtime','effort','connection','policy','venue','relevance','seven',
    'task-tool','tools/application','tools/record-view','tools/contract']) {
    copyFileSync(new URL('../src/'+name+'.ts',import.meta.url),join(folder,name+'.ts'))
  }
  // The runtime resolves the model directory at import. Isolate this fixture
  // even when a developer has configured a real model directory.
  const previous = process.env.PLANETARY_MODELS
  process.env.PLANETARY_MODELS = join(root,'models')
  const { startQwen,modelId,startGemma,gemmaId } = await import(pathToFileURL(join(folder,'qwen.ts')).href).finally(()=>{
    if (previous===undefined) delete process.env.PLANETARY_MODELS
    else process.env.PLANETARY_MODELS = previous
  })
  assert.equal(gemmaId,'gemma-4-E4B-it-Q4_K_M')
  const gemmaAttempt=()=>assert.rejects(startGemma(AbortSignal.timeout(2000)),(error:Error)=>{
    assert.match(error.message,/Offline Gemma 4 E4B is unavailable.*continue manually/)
    assert(!error.message.includes(root))
    return true
  })
  await gemmaAttempt()
  const gemmaDir=join(root,'models','exp041')
  mkdirSync(gemmaDir,{recursive:true})
  writeFileSync(join(gemmaDir,'gemma-4-E4B-it.gguf'),'tampered')
  await gemmaAttempt()
  const attempt = () => assert.rejects(startQwen(AbortSignal.timeout(2000)),(error:Error)=>{
    assert.match(error.message,/Offline Qwen is unavailable.*continue manually/)
    assert(!error.message.includes(root))
    return true
  })
  await attempt()
  const directory = join(root,'models','exp030')
  mkdirSync(directory,{recursive:true})
  writeFileSync(join(directory,modelId+'.gguf'),'tampered')
  await attempt()
  await assert.rejects(startReasoner(AbortSignal.abort()),{name:'AbortError'})
})

test('synthetic memory jobs reject unexpected instructions, invalid operation names and malformed citations',()=>{
  const write=formatJob({timelineWrite:true,instructions:'Read a synthetic turn.',data:'{}'})
  const read=formatJob({timelineRead:true,instructions:'Answer a synthetic question.',data:'{}'})
  const response=(json:object)=>({choices:[{message:{content:JSON.stringify(json)},finish_reason:'stop'}],
    usage:{prompt_tokens:160,completion_tokens:36}})
  const claim={operation:'add',prior:0,related:0,day:1,label:'Pickup',value:'Gate'}
  const answer={answer:'Gate',source:1,other:0,question:''}
  assert.deepEqual(JSON.parse(decode(write,response(claim)).text),claim)
  assert.deepEqual(JSON.parse(decode(read,response(answer)).text),answer)
  assert.throws(()=>decode(write,response({...claim,operation:'forget'})))
  assert.throws(()=>decode(read,response({...answer,source:1.5})))
  assert.throws(()=>decode(read,response({...answer,send:true})))
  assert.throws(()=>formatJob({timelineRead:true,timelineWrite:true,instructions:'Read.',data:'{}'}))
  for(const job of [write,read]){
    assert.equal(job.max_tokens,192)
    assert.equal(job.cache_prompt,false)
    assert.equal(job.chat_template_kwargs.enable_thinking,false)
  }
})
