import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { workAgent } from '../src/work-api.ts'
import { deliberate } from '../src/deliberation.ts'
import { settings, formatJob, decode } from '../src/qwen.ts'
import { privatePlan } from '../src/personal-reasoning.ts'
import { beforeSynthesis } from '../src/verification.ts'
import { exchange } from '../scripts/study-owners.ts'
import { inputs } from '../src/collaboration.ts'

const draft = {proposal:'Try the east gate.',evidence:'Gate log',question:'none'}
const better = {...draft,proposal:'Use the west gate.'}
const revise = {decision:'revise',feedback:'The east gate is locked.'}
const accept = {decision:'accept',feedback:'none'}
const read = ()=>({objective:'Enter the park.',knowledge:['Only the west gate opens.']})
const signal = ()=>AbortSignal.timeout(2000)
const sync = async()=>{}
function fake(...values:object[]) {
  const calls:any[]=[]
  return {calls, async choose(job:unknown) {
    calls.push(job)
    assert(values.length)
    return JSON.stringify(values.shift())
  }}
}

test('loop applies a single correction, rechecks original evidence and returns only the reviewed draft',async()=>{
  const worker=fake(draft,revise,better,accept)
  let checks=0
  const result=await deliberate(worker,'plan',read,async()=>{checks++},signal())
  assert.deepEqual(result,{advice:better,progress:{drafts:2,stop:'accepted'}})
  assert.equal(checks,4)
  assert.deepEqual(JSON.parse(worker.calls[2].data),{...read(),candidate:draft,feedback:revise.feedback})
  assert.deepEqual(JSON.parse(worker.calls[3].data),{...read(),candidate:better})
})

test('loop withholds uncertain, repetitive and exhausted drafts, including nonadjacent repetitions',async()=>{
  for (const [stop,outputs] of [
    ['ask',[draft,{decision:'ask',feedback:'Is the gate open?'}]],
    ['repeated',[draft,revise,better,revise,draft]],
    ['limit',[draft,revise,better,revise,{...draft,proposal:'Wait.'},revise]]
  ] as const) {
    const worker=fake(...outputs)
    const result=await deliberate(worker,'contribute',read,sync,signal())
    assert.equal(result.progress.stop,stop)
    assert.equal(result.advice,undefined)
    assert.equal(result.question,stop==='ask'?'Is the gate open?':undefined)
    assert.equal(worker.calls.length,outputs.length)
  }
  for(const extra of [{send:true},{decision:'execute'},{approved:true}]) {
    await assert.rejects(deliberate(fake(draft,{...accept,...extra}),'plan',read,sync,signal()))
  }
})

test('revocation, changed records, cancellation and offline refresh discard every intermediate or final result',async()=>{
  for(const stage of [1,2,3,4]) for(const fault of ['edit','cancel','offline']) {
    const controller=new AbortController()
    const worker=fake(draft,revise,better,accept)
    const context=read()
    await assert.rejects(deliberate(worker,'contribute',()=>context,async()=>{
      if(worker.calls.length!==stage) return
      if(fault==='edit') context.knowledge=[]
      if(fault==='cancel') controller.abort()
      if(fault==='offline') throw Error('unavailable')
    },controller.signal))
    assert.equal(worker.calls.length,stage)
  }
})

test('independent verification stays blind to drafts and withdrawal during a joint loop invalidates the plan',async()=>{
  const {a}=exchange('Enter the park.',draft,'Use an open gate.')
  const context=()=>({...inputs(a,'a','combine',Date.now()),knowledge:read().knowledge})
  const worker=fake({scope:'approach',record:1,alternative:1},{record:0},draft,revise,better,accept)
  const checked=await beforeSynthesis(worker,()=>({work:a,context:context()}),sync,signal())
  assert(checked.worker)
  assert(!worker.calls[0].data.includes(draft.proposal))
  await assert.rejects(deliberate(checked.worker,'combine',context,async()=>{
    if(worker.calls.length===4) a.response!.model=false
  },signal()))
  assert.equal(worker.calls.length,4)
})

test('private operation closes its worker on cancellation during the second draft',async()=>{
  const controller=new AbortController()
  let closed=false
  const worker=fake(draft,revise,better)
  await assert.rejects(privatePlan({action:'privatePlan',ids:[],approved:true,text:'Enter the park.',
    reasoning:{effort:'medium',loop:true}},1,()=>({notes:[],revision:1}),controller.signal,
    async(_s,_u,config)=>{
      assert.deepEqual(config,{effort:'medium',loop:true})
      return {closed,async close(){closed=true},async choose(job) {
        const raw=await worker.choose(job)
        if(worker.calls.length===3) controller.abort()
        return raw
      }}
    }))
  assert(closed)
  assert.equal(worker.calls.length,3)
})

test('only fixed effort levels and loop controls cross the API, scratch content never leaves decode',()=>{
  const high={effort:'high',loop:true}
  for(const invalid of [null,{},'high',{...high,effort:'toString'},{...high,loop:1},{...high,max_tokens:99999},
    {...high,tools:[]},{...high,cachePath:'/tmp'}]) assert.throws(()=>settings(invalid))
  const job=formatJob({reflection:true,instructions:'Review',data:'{}'},settings(high))
  assert.equal(job.max_tokens,960)
  assert(job.cache_prompt && job.chat_template_kwargs.enable_thinking)
  const message={content:JSON.stringify(accept),reasoning_content:'SCRATCH'}
  const reply={choices:[{message,finish_reason:'stop'}],usage:{prompt_tokens:800,completion_tokens:840}}
  assert.deepEqual(decode(job,reply),{text:JSON.stringify(accept),input:800,output:840})
  for(const changes of [{reasoning_content:''},{tool_calls:[]},{content:'<think>SCRATCH</think>'},
    {content:JSON.stringify({...accept,feedback:'<think>SCRATCH</think>'})}]) {
    assert.throws(()=>decode(job,{...reply,choices:[{finish_reason:'stop',message:{...message,...changes}}]}))
  }
  assert.throws(()=>decode(job,{...reply,usage:{prompt_tokens:250,completion_tokens:961}}))
})

test('the blind verifier has identical inference settings at every effort',()=>{
  const job={constraints:true,instructions:'Verify',data:'{}'}
  for(const effort of ['off','medium','high'] as const) {
    assert.deepEqual(formatJob(job,{effort,loop:true}),formatJob(job))
  }
})

test('owner API cannot loop past a veto, enlarge the budget or override a withdrawal',async t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  const {a}=exchange('Enter the park.',draft,'Use an open gate.')
  const state={work:a,revision:1}
  const cmd={action:'reason',approved:true,task:'combine',ids:[],book:1,options:false,lessons:[],
    reasoning:{effort:'high',loop:true}}
  let worker=fake({scope:'objective',record:1,alternative:0})
  let starts=0,closes=0
  const agent=workAgent('a',db,'pair',()=>Buffer.alloc(32),()=>state,()=>({revision:1,notes:[]}),
    ()=>true,async(_signal,_usage,config)=>{
      assert.deepEqual(config,cmd.reasoning)
      starts++
      return {...worker,closed:false,async close(){closes++}}
    })
  for(const changes of [{approved:false},{reasoning:{...cmd.reasoning,rounds:10}},{task:'reconcileLocal'},
    {action:'workRelevance'},{options:true},{verification:{scope:'clear'}}]) {
    await assert.rejects(agent({...cmd,...changes},1,signal(),sync))
  }
  assert.equal(starts,0)
  const blocked=await agent(cmd,1,signal(),sync)
  assert.deepEqual(blocked,{verification:{scope:'objective',record:1,alternative:0}})
  assert.equal(worker.calls.length,1)
  const clear={scope:'clear',record:1,alternative:0}
  worker=fake(clear,{record:0},draft,revise,better,accept)
  const result=await agent(cmd,1,signal(),sync)
  assert.deepEqual(result,{advice:better,verification:clear,progress:{drafts:2,stop:'accepted'}})
  worker=fake(clear,{record:0},draft,accept)
  await assert.rejects(agent(cmd,1,signal(),async()=>{
    if(worker.calls.length===4) state.revision++
  }))
  assert.equal(worker.calls.length,4)
  assert.equal(closes,3)
})

test('contributor revisions cannot receive a fabricated replacement from the model reviewer',async()=>{
  const worker=fake(draft,{decision:'revise',feedback:'The north entrance is open.'},better,accept)
  const result=await deliberate(worker,'contribute',read,sync,signal())
  assert.deepEqual(result.advice,better)
  assert(!JSON.stringify(worker.calls).includes('north entrance'))
  assert.deepEqual(JSON.parse(worker.calls[2].data).knowledge,read().knowledge)
})

test('large private context reaches the blind gate and review without entering shared state',async t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  const {a,b}=exchange('Enter the park.',draft,'Use an open gate.')
  const original=JSON.stringify({a,b})
  const cmd={action:'reason',approved:true,task:'combine',ids:[],book:1,options:false,lessons:[],
    reasoning:{effort:'off',loop:true} as const, privateBrief:'7q'.repeat(4850)+' PRIVATE_MARKER west only.'}
  let worker=fake({scope:'objective',record:2,alternative:0})
  const agent=workAgent('a',db,'pair',()=>Buffer.alloc(32),()=>({work:a,revision:1}),
    ()=>({notes:[],revision:1}),()=>true,async()=>({...worker,closed:false,async close(){}}))
  for (const changes of [{task:'synthesize'},{task:'challenge'},{options:true},{privateBrief:'é'.repeat(5001)},
    {privateBrief:'x'.repeat(10001)},{reasoning:undefined}]) {
    await assert.rejects(agent({...cmd,...changes},1,signal(),sync))
  }
  assert.equal(worker.calls.length,0)
  assert.deepEqual(await agent(cmd,1,signal(),sync),{verification:{scope:'objective',record:2,alternative:0}})
  assert.equal(worker.calls.length,1)
  assert.equal(JSON.parse(worker.calls[0].data).records[1].text,cmd.privateBrief)
  worker=fake({scope:'approach',record:2,alternative:2},{scope:'unknown',record:1,alternative:0},{record:0},better,accept)
  const result=await agent(cmd,1,signal(),sync)
  assert('advice' in result)
  assert.deepEqual(result.advice,better)
  for(const job of worker.calls) {
    const data=formatJob(job,cmd.reasoning).messages[1].content
    assert.equal(data.split('PRIVATE_MARKER').length,job===worker.calls[1]?1:2)
  }
  assert.equal(JSON.stringify({a,b}),original)
})

test('incomplete or over-context generations are withheld even with a valid-looking JSON reply',()=>{
  const job=formatJob({reflection:true,instructions:'Review',data:'{}'})
  const reply={choices:[{message:{content:JSON.stringify(accept)},finish_reason:'stop'}],
    usage:{prompt_tokens:16000,completion_tokens:65}}
  assert(decode(job,reply))
  assert.throws(()=>decode(job,{...reply,truncated:true}))
  assert.throws(()=>decode(job,{...reply,usage:{prompt_tokens:16380,completion_tokens:65}}))
})
