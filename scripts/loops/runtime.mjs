// Run only in a disposable directory with Node permissions. No model or filesystem tools.
import {createInterface} from 'node:readline'
import {runAgentLoop} from '@earendil-works/pi-agent-core'
import {createAssistantMessageEventStream} from '@earendil-works/pi-ai'
import {Context} from '@deepseek-ai/cordis'
import {mountAgentLoopTestDependencies,mountAgentLoopTestHarness} from '@deepseek-ai/dsh-agent-loop-testkit'
import {createUserMessage,LlmAdapter} from '@deepseek-ai/dsh-llm'
import Goal from '@deepseek-ai/dsh-goal'
import {defineTool} from '@deepseek-ai/dsh-tools'

const input=createInterface({input:process.stdin})[Symbol.asyncIterator]()
async function receive(){
  const {done,value}=await input.next()
  if(done)process.exit(1)
  return JSON.parse(value)
}
async function rpc(event){
  process.stdout.write(JSON.stringify(event)+'\n')
  return receive()
}
const {runtime,objective,withdraw}=await receive()
const names=['read','calculate','save']
const text=value=>[{type:'text',text:value}]
const controller=new AbortController()
let steps=0,guards=0
const call=(name,value)=>rpc({op:'tool',name,value})
const decide=async messages=>{
  const observations=messages.filter(m=>['tool','toolResult'].includes(m.role)).map(m=>m.content[0].text)
  if(++steps>9)throw Error('step limit')
  return rpc({op:'step',observations})
}
const block=(id,name,value)=>({type:'tool-call',id,name,arguments:JSON.stringify({value})})
let agent,ctx,goal,answer
if(runtime!=='pi'){
  ctx=new Context()
  await mountAgentLoopTestDependencies(ctx)
  await ctx.plugin(Goal,{})
  class Bridge extends LlmAdapter{
    async *stream({messages}){
      const {action,value}=await decide(messages)
      const stop=action==='finish'
      const part=stop?text(value)[0]:block('c'+steps,action,value)
      yield {type:'block-start',index:0,blockType:part.type}
      yield {type:'block-end',index:0,block:part}
      yield {type:'finish',reason:{kind:stop?'stop':'tool-calls'}}
      if(stop)answer=value
    }
  }
  ctx.llm.registerAdapter(['study'],new Bridge())
  ctx.tools.guard(exec=>{
    guards++
    if(withdraw||ctx.goals.get(agent)?.revision!==goal.revision)return {reason:'withdrawn'}
  })
  for(const name of names)ctx.tools.register(defineTool({
    name,description:name,parameters:{value:{type:'string',required:true}},
    output:{schema:{type:'string'},render:(_,value)=>text(value)},
    execute:({value})=>call(name,value)
  }))
  const harness=await mountAgentLoopTestHarness(ctx)
  agent=await harness.create('trial',{provider:'study',model:'study'})
  goal=ctx.goals.create(agent,{objective,maxGoalRounds:8})
}
if(runtime==='dsh'){
  agent.followup(createUserMessage({source:{kind:'user'},content:text(goal.objective)}))
  await agent.whenIdle()
}else{
  const model={provider:'study',api:'openai-completions',id:'study',contextWindow:8192,maxTokens:512}
  const tools=names.map(name=>({
    name,label:name,description:name,
    parameters:{type:'object',properties:{value:{type:'string'}},required:['value']},
    async execute(id,{value},signal){
      if(ctx){
        const {results}=await ctx.tools.execute({agent,signal,calls:[block(id,name,value)]})
        return {content:results[0].result.content,details:{}}
      }
      return {content:text(withdraw?'withdrawn':await call(name,value)),details:{}}
    }
  }))
  const messages=await runAgentLoop([{role:'user',timestamp:0,content:text(goal?.objective??objective)}],
    {systemPrompt:'',messages:[],tools},{model,convertToLlm:m=>m},async()=>{},controller.signal,
    async(_model,{messages})=>{
      const {action,value}=await decide(messages)
      const stop=action==='finish'
      const message={role:'assistant',api:model.api,provider:model.provider,model:model.id,timestamp:0,
        content:stop?text(value):[{type:'toolCall',id:'c'+steps,name:action,arguments:{value}}],
        stopReason:stop?'stop':'toolUse',usage:{input:0,output:0,totalTokens:0,cacheRead:0,cacheWrite:0}}
      const stream=createAssistantMessageEventStream()
      stream.push({type:'done',reason:message.stopReason,message})
      stream.end(message)
      return stream
    })
  answer=messages.at(-1)?.content[0].text
}
if(typeof answer!=='string')throw Error('missing response')
// Finishing a turn does not imply the objective was achieved.
process.stdout.write(JSON.stringify({op:'end',answer,guards,goal:ctx?.goals.get(agent)?.phase})+'\n')
process.stdin.destroy()
