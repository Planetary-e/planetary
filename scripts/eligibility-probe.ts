import { packet,tasks } from './frontier-bank.ts'
import { startQwen } from '../src/qwen.ts'
import { beforeSynthesis } from '../src/verification.ts'
import { inspectLimits } from '../src/eligibility.ts'
import { inputs } from '../src/collaboration.ts'
import { exchange } from './study-owners.ts'
const worker=await startQwen(AbortSignal.timeout(600000))
try {
  for(const [i,t] of tasks.entries()){
    const {a,b,objective,criterion}=packet(t,'ab')
    const {a:work}=exchange(objective,{proposal:'excluded',evidence:b},criterion,objective)
    const read=()=>({work,context:{...inputs(work,'a','combine',Date.now()),knowledge:[a]}})
    const verdict=await beforeSynthesis(worker,read,async()=>{},AbortSignal.timeout(25000))
    const status=await inspectLimits(worker,{goal:objective,criterion,request:objective,records:[a,b]},AbortSignal.timeout(25000))
    console.log(i+1,t.kind,verdict.verification,status)
  }
} finally {await worker.close()}
