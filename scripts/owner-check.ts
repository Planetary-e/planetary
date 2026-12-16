import { beforeSynthesis } from '../src/verification.ts'
import { reason } from '../src/reason.ts'
import { inputs } from '../src/collaboration.ts'
import { startQwen } from '../src/qwen.ts'
import { exchange } from './study-owners.ts'
import { cases,cards } from './owner-bank.ts'

const c=cases[2]
const [left,right]=cards[2]
const worker=await startQwen(AbortSignal.timeout(240000))
try {
  for(const [note,update,source] of [
    [c.a,left,right],
    [c.a,left,'The Iris solo is take six at normal speed. The Fern solo is take nine at half speed.'],
    [c.a,left,c.b],
    [c.a,'The director cancelled the entire release.',right],
    [c.a+' The director prohibits releasing any recording.',left,right],
    [c.a,'I cannot tell you the selected soloist.',right]
  ] as string[][]) {
    const {a}=exchange(c.goal,{proposal:'Iris is take six at normal speed. Fern is take nine at half speed.',evidence:source},c.criterion,c.request)
    const read=()=>({...inputs(a,'a','combine',Date.now()),knowledge:[note],privateBrief:update})
    const check=await beforeSynthesis(worker,()=>({work:a,context:read()}),async()=>{},AbortSignal.timeout(25000))
    console.log(check.verification,check.worker && (await reason(check.worker,'combine',read(),AbortSignal.timeout(25000))).proposal)
  }
} finally {await worker.close()}
