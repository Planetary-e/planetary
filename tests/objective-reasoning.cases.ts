import { test } from 'node:test'
import assert from 'node:assert/strict'
import { objectiveJob,parseDraft,parseExample,reason,type Request } from '../src/objective/reasoning.ts'
import { formatJob } from '../src/qwen.ts'

const request:Request={goal:'Invent a portable gallery.',criterion:'No mains electricity.',context:['Fictional sawmill offers scrap wood.']}
const response={criterion:'Small enough to carry',strategy:'Prototype a folding screen.',first:'Sketch a hinge.',
  second:'Try the hinges under weight.',third:'',mode:'proceed',question:'Irrelevant',gap:'Hinge strength'}
const signal=new AbortController().signal

test('Objective reasoning · one scoped, cache-free offline request and no model override of confirmed intent',async()=>{
  let closed=0,called=0
  const result=await reason(request,signal,async(_,usage,config)=>({
    async choose(input){
      called++
      const job=formatJob(input,config)
      assert.equal(job.max_tokens,192)
      assert.equal(job.cache_prompt,false)
      assert.equal(job.chat_template_kwargs.enable_thinking,false)
      assert.deepEqual(JSON.parse(job.messages[1].content),request)
      assert.equal(job.response_format.json_schema.name,'objective')
      Object.assign(usage,{completed:1,promptTokens:412,completionTokens:118})
      return JSON.stringify(response)
    },async close(){closed++}
  }))
  assert.equal(closed,1)
  assert.equal(called,1)
  assert.equal(result.draft.criterion,request.criterion)
  assert.equal(result.draft.question,'')
  assert.deepEqual(result.draft.tasks,[response.first,response.second])
  assert.equal(result.input,412)
  assert.equal(result.output,118)
  assert.equal(result.calls,1)
})

test('Objective reasoning · malformed inputs and invented capabilities fail before use',async()=>{
  for(const extra of [{goal:''},{context:['one\ntwo']},{context:['x'.repeat(221)]},{context:Array(9).fill('fact')},
    {criterion:'<|dev'},{goal:'x'.repeat(601)},{goal:'a\u202eb'},{tool:'send'},{provider:'remote'}]){
    assert.throws(()=>objectiveJob({...request,...extra}))
  }
  for(const extra of [{mode:'clarify',question:''},{mode:'execute'},{first:response.second},{strategy:'\u2028text'},
    {question:'<think>'},{second:''},{third:'a'.repeat(241)},{strategy:'x\nTask'},{send:true}]){
    assert.throws(()=>parseDraft(JSON.stringify({...response,...extra}),''))
  }
  const question='Which audience?'
  assert.equal(parseDraft(JSON.stringify({...response,mode:'clarify',question}),'').question,question)
})

test('Objective reasoning · cancellation, invalid usage and malformed replies all close the worker',async()=>{
  let opened=0,closed=0
  for(const error of ['before','after','usage','response']){
    const control=new AbortController()
    if(error==='before')control.abort()
    await assert.rejects(reason(request,control.signal,async(_,usage)=>{
      opened++
      return {
        async choose(){
          if(error==='after')control.abort()
          Object.assign(usage,{completed:1,promptTokens:512,completionTokens:error==='usage'?193:124})
          return error==='response'?'{}':JSON.stringify(response)
        },async close(){closed++}
      }
    }))
  }
  assert.equal(opened,3)
  assert.equal(closed,3)
})

test('Objective reasoning · one example has its own schema, guardrails and bounded verification step',async()=>{
  const answer={mode:'proceed',example:'Fold the paper into a zigzag display.',trial:'Try it on a desk.'}
  const job=await reason(request,signal,async(_,usage,config)=>({
    async choose(input){
      assert.equal(formatJob(input,config).response_format.json_schema.name,'example')
      Object.assign(usage,{completed:1,promptTokens:421,completionTokens:81})
      return JSON.stringify(answer)
    },async close(){}
  }),'example')
  assert.equal(job.draft.strategy,answer.example)
  assert.deepEqual(job.draft.tasks,[answer.trial])
  for(const extra of [{tool:'post'},{mode:'publish'},{example:'<|bad'},{example:'x'.repeat(621)},{trial:''}])
    assert.throws(()=>parseExample(JSON.stringify({...answer,...extra}),request.criterion))
  const waiting=parseExample(JSON.stringify({...answer,mode:'clarify',example:'Which room?'}),'')
  assert.equal(waiting.question,'Which room?')
  assert.deepEqual(waiting.tasks,[])
})
