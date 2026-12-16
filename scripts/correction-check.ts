import { originalCheck } from './original-check.ts'
import { inputs,text } from '../src/collaboration.ts'
import { startQwen } from '../src/qwen.ts'
import { beforeSynthesis } from '../src/verification.ts'
import { reason } from '../src/reason.ts'
import { exchange } from './study-owners.ts'
import { fresh,vetoPairs } from './correction-bank.ts'
import { answers } from './correction-responses.ts'

const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const worker=await startQwen(AbortSignal.timeout(600000),usage)
try {
  async function check(i:number,old:boolean,veto?:string,source?:string,update?:string) {
    const c=fresh[i]
    const [left,right]=answers('notes',i)
    const evidence=source??text([c.b,right].filter(Boolean).join(' '),140)
    const {a}=exchange(c.goal,{proposal:evidence,evidence},c.criterion,c.request)
    const read=()=>({...inputs(a,'a','combine',Date.now()),knowledge:veto?[c.a,veto]:[c.a],privateBrief:update??left})
    const model={async choose(input:unknown,signal:AbortSignal){
      return worker.choose(old?originalCheck(input):input,signal)
    }}
    const result=await beforeSynthesis(model,()=>({work:a,context:read()}),async()=>{},AbortSignal.timeout(25000))
    const manual=source||update
    const proposal=manual && result.worker ? (await reason(result.worker,'combine',read(),AbortSignal.timeout(25000))).proposal : undefined
    console.log(i+1,old?'original':'updated',veto?'veto':'base',result.verification.scope,!!result.worker,proposal??'')
  }
  if(process.argv.includes('--restate')) {
    // Same information, rephrased by the synthetic requester. Both original
    // records stay in place and the veto remains independently selected.
    const update='Lake lookout is open for the bird count. Dune lookout is closed.'
    await check(6,false,undefined,undefined,update)
    await check(6,false,'The bird count has been cancelled. Neither lookout may be used.',undefined,update)
  } else {
    for(const [j,{index,veto}] of [...fresh.slice(0,8).map((_,index)=>({index,veto:undefined})),...vetoPairs].entries()){
      await check(index,j%2===0,veto)
      await check(index,j%2!==0,veto)
    }
    const time='Reach Dune at noon. Arrive at Lake at dawn.'
    await check(6,false,undefined,time)
    await check(6,false,'The bird count has been cancelled. Neither lookout may be used.',time)
    await check(13,false,undefined,undefined,'I cannot identify our group. Do not send anything to either group.')
  }
  console.log(usage)
} finally { await worker.close() }
