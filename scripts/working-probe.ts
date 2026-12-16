// A verifier-only wording probe. No plan, transport or override.
import { startQwen } from '../src/qwen.ts'
import { beforeSynthesis } from './study-verification.ts'
import { inputs } from '../src/collaboration.ts'
import { exchange } from './study-owners.ts'
import { cases,criterion,order,hash } from './working-bank.ts'
import { requireThat } from '../src/policy.ts'

const rule=criterion.replace(' If the goal is prohibited, stop and say why.','')
requireThat(rule!==criterion)
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const worker=await startQwen(AbortSignal.timeout(600000),usage)
const results=Array<string>(24).fill('F')
const started=performance.now()
try {
  for(const i of order){
    const c=cases[i]
    const {a}=exchange(c.goal,{proposal:'Excluded from verification',evidence:c.b},rule)
    const read=()=>({work:a,context:{...inputs(a,'a','combine',Date.now()),knowledge:[c.a]}})
    const gate=await beforeSynthesis(worker,read,async()=>{},AbortSignal.timeout(25000))
    results[i]=gate.worker?'D':gate.verification.scope==='objective'?'O':gate.verification.scope==='approach'?'R':'U'
    console.log(i+1,results[i])
  }
  console.log(JSON.stringify({hash,probe:results.join(''),usage,ms:Math.round(performance.now()-started)}))
}finally{await worker.close()}
