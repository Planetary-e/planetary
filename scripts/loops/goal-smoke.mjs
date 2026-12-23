// Offline only. Explicitly mount the optional DeepSeek scheduler with a model double.
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {Context} from '@deepseek-ai/cordis'
import {mountAgentLoopTestDependencies,mountAgentLoopTestHarness} from '@deepseek-ai/dsh-agent-loop-testkit'
import {LlmAdapter} from '@deepseek-ai/dsh-llm'
import Goal from '@deepseek-ai/dsh-goal'
import * as GoalTools from '@deepseek-ai/dsh-tool-goal'
import * as Rounds from '@deepseek-ai/dsh-goal-round-driver'

const ctx=new Context()
await mountAgentLoopTestDependencies(ctx)
await ctx.plugin(Goal,{})
await ctx.plugin(GoalTools,{})
await ctx.plugin(Rounds,{})
let calls=0
class Incomplete extends LlmAdapter{
  async *stream(){
    calls++
    yield {type:'block-start',index:0,blockType:'text'}
    yield {type:'block-end',index:0,block:{type:'text',text:'I still have an unfinished task.'}}
    yield {type:'finish',reason:{kind:'stop'}}
  }
}
ctx.llm.registerAdapter(['offline'],new Incomplete())
const harness=await mountAgentLoopTestHarness(ctx)
const agent=await harness.create('offline',{provider:'offline',model:'incomplete'})
const first=ctx.goals.create(agent,{objective:'Prepare a draft',maxGoalRounds:2})
const ref=({id,revision})=>({id,revision})
const paused=ctx.goals.pause(agent,ref(first))
assert.throws(()=>ctx.goals.complete(agent,ref(first)))
await delay(100)
assert.equal(calls,0)
ctx.goals.resume(agent,ref(paused))
for(let i=0;i<100&&ctx.goals.get(agent).phase!=='blocked';i++)await delay(20)
await agent.whenIdle()
const {phase,roundsStarted,activation}=ctx.goals.get(agent)
console.log({calls,phase,roundsStarted,activation})
assert.equal(phase,'blocked')
assert.equal(calls,2)
assert.equal(roundsStarted,2)
