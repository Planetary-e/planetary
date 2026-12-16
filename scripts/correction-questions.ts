import { consultObservation, consultOwner } from '../src/consult.ts'
import { inputs } from '../src/collaboration.ts'
import { startQwen } from '../src/qwen.ts'
import { fresh } from './correction-bank.ts'
import { owner, requested, screen } from './study-owners.ts'

const zero=()=>({promptTokens:0,completionTokens:0,maxCompletion:0,completed:0})
const usage=zero()
const costs={broad:zero(),notes:zero()}
const worker=await startQwen(AbortSignal.timeout(600000),usage)
try {
  for(const [i,c] of fresh.entries()) {
    const pair=requested(c.goal,c.criterion,c.request)
    for(const role of ['a','b'] as const) {
      const task=role==='a'?'plan':'contribute'
      const note=owner(role)(c[role])
      const read=()=>screen({...inputs(pair[role],role,task,Date.now()),knowledge:[note()]})
      const order=['broad','notes'] as const
      for(const arm of i%2?[...order].reverse():order) {
        const check=arm==='notes'?consultObservation:consultOwner
        const before={...usage}
        const q=await check(worker,task,read,async()=>{},AbortSignal.timeout(25000))
        const cost=costs[arm]
        cost.completed++
        cost.promptTokens+=usage.promptTokens-before.promptTokens
        cost.completionTokens+=usage.completionTokens-before.completionTokens
        cost.maxCompletion=Math.max(cost.maxCompletion,usage.completionTokens-before.completionTokens)
        console.log(JSON.stringify([i+1,role,arm,screen(q)]))
      }
    }
  }
  console.log(costs)
} finally { await worker.close() }
