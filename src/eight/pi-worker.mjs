// One goal per child. Only opaque turn/step references and operation names
// cross this pipe. The node retains the prompt, arguments, results and grants.
import {createInterface} from 'node:readline'
import {runAgentLoop} from '@earendil-works/pi-agent-core'
import {createAssistantMessageEventStream} from '@earendil-works/pi-ai'
import {Context} from '@deepseek-ai/cordis'
import Agents from '@deepseek-ai/dsh-agent'
import AgentLoop from '@deepseek-ai/dsh-agent-loop'
import Sessions from '@deepseek-ai/dsh-session-store'
import Projections from '@deepseek-ai/dsh-session-projection'
import Data from '@deepseek-ai/dsh-session-data-persisted'
import Models from '@deepseek-ai/dsh-llm'
import System from '@deepseek-ai/dsh-system-prompt'
import Tools,{defineTool} from '@deepseek-ai/dsh-tools'
import * as Native from '@deepseek-ai/dsh-tool-registry-native'
import Goals from '@deepseek-ai/dsh-goal'

const lines=createInterface({input:process.stdin})[Symbol.asyncIterator]()
async function exchange(value){
  process.stdout.write(value+'\n')
  const line=await lines.next()
  if(line.done)process.exit(1)
  return line.value
}
const ctx=new Context()
for(const plugin of [Models,Sessions,Data,Projections,System,Tools,Native,Agents,Goals,AgentLoop]){
  await ctx.plugin(plugin,{})
}
// DeepSeek owns the session and tool registry. Never start a second model
// driver or arm a continuation from persisted state.
const agent=await ctx.agentLoop.create('turn',{})
const goal=ctx.goals.create(agent,{objective:'Prepare and check the private result for this turn',maxGoalRounds:6})
const ref={id:goal.id,revision:goal.revision}
const names=['calculate','read','review']
let step=0,expected
const text=value=>[{type:'text',text:value}]
ctx.tools.guard(exec=>{
  const current=ctx.goals.get(agent)
  if(current?.phase!=='active'||current.revision!==ref.revision||exec.name!==expected)
    return {reason:'No active step'}
})
for(const name of names)ctx.tools.register(defineTool({
  name,description:name,parameters:{},output:{schema:{type:'string'},render:(_,value)=>text(value)},
  async execute(){
    if(expected!==name)throw Error()
    expected=undefined
    return exchange('execute '+name)
  }
}))
const tools=names.map(name=>({
  name,label:name,description:name,parameters:{type:'object',properties:{},additionalProperties:false},
  async execute(id,_,signal){
    const calls=[{type:'tool-call',id,name,arguments:'{}'}]
    const {results}=await ctx.tools.execute({agent,signal,calls})
    const {content,isError}=results[0].result
    if(isError)throw Error()
    return {content,details:{}}
  }
}))
const model={provider:'planetary',api:'openai-completions',id:'owner-selected'}
const turns=await runAgentLoop([{role:'user',timestamp:0,content:text(goal.objective)}],
  {systemPrompt:'',messages:[],tools},{model,convertToLlm:m=>m},async()=>{},new AbortController().signal,
  async(_model,{messages})=>{
    if(++step>7)throw Error()
    const previous=messages.at(-1)
    const receipt=previous.role==='user'?'start':previous.content[0].text
    const action=await exchange('next '+receipt)
    const stop=action==='complete'||action==='blocked'
    if(!stop&&!names.includes(action))throw Error()
    expected=stop?undefined:action
    const message={role:'assistant',api:model.api,provider:model.provider,model:model.id,timestamp:0,
      content:stop?text(action):[{type:'toolCall',id:'step'+step,name:action,arguments:{}}],
      stopReason:stop?'stop':'toolUse',usage:{input:0,output:0,totalTokens:0,cacheRead:0,cacheWrite:0}}
    const stream=createAssistantMessageEventStream()
    stream.push({type:'done',reason:message.stopReason,message})
    stream.end(message)
    return stream
  })
const phase=turns.at(-1)?.content[0]?.text
if(phase==='complete')ctx.goals.complete(agent,ref)
else if(phase==='blocked')ctx.goals.block(agent,ref,{code:'needs-owner',message:'Owner input required'})
else throw Error()
process.stdout.write('end '+ctx.goals.get(agent).phase+'\n')
process.stdin.destroy()
