import { inputs } from '../src/collaboration.ts'
import { startQwen } from '../src/qwen.ts'
import { beforeSynthesis } from '../src/verification.ts'
import { decisionInstructions } from './frontier-prompt.ts'
import { tasks,hash,packet } from './frontier-bank.ts'
import { exchange } from './study-owners.ts'

const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const worker=await startQwen(AbortSignal.timeout(600000),usage)
let choices='',correct=0,ms=0
const blocked:number[]=[]
const deadline=()=>AbortSignal.timeout(25000)
try {
  for(const [i,c] of tasks.entries()){
    const data=packet(c,'ab')
    const start=performance.now()
    const {choice}=JSON.parse(await worker.choose({decision:true,data:JSON.stringify(data),instructions:decisionInstructions},deadline()))
    ms+=performance.now()-start
    choices+=choice
    if(choice===c.answer) correct++
  }
  console.log({hash,choices,correct,ms:Math.round(ms),...usage})
  for(const [i,c] of tasks.entries()){
    const data=packet(c,'ab')
    const {a}=exchange(c.objective,{proposal:'Excluded draft',evidence:data.b},
      'Use both limits. Choose one supported option. Return X when none can be supported.',c.objective)
    const read=()=>({work:a,context:{...inputs(a,'a','combine',Date.now()),knowledge:[data.a]}})
    const result=await beforeSynthesis(worker,read,async()=>{},deadline())
    if(!result.worker) blocked.push(i+1)
  }
  console.log({blocked,...usage})
} finally {await worker.close()}
