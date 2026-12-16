import { setTimeout as wait } from 'node:timers/promises'
import { bank,batches,criterion,digest } from './preservation-bank.ts'
import { read,ready,save } from './preservation-store.ts'
import { inputs,text } from '../src/collaboration.ts'
import { beforeSynthesis } from '../src/verification.ts'
import { reason } from '../src/reason.ts'
import { startQwen } from '../src/qwen.ts'
import { requireThat } from '../src/policy.ts'
import { requested,owner,screen } from './study-owners.ts'

const full=read('local')
requireThat(full.rows.length===bank.length)
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const deadline=AbortSignal.timeout(3600000)
const model=await startQwen(deadline,usage)
const worker={async choose(input:unknown,signal:AbortSignal){
  return screen(await model.choose(screen(input),signal))
}}
try{
  for(const [k,ids] of batches.entries()){
    for(const effort of k%2?['low','high']:['high','low']){
      const key=['joint',effort,k].join('-')
      if(ready(key))continue
      const previous=['agentB',effort,k].join('-')
      for(let j=0;j<600 && !ready(previous);j++)await wait(1000,undefined,{signal:deadline})
      const b=read(previous)
      const rows=[]
      for(const [i,n] of ids.entries()){
        const entry=bank[n],reply=b.outputs[i]
        const pair=requested(entry.goal,criterion)
        if(!reply.share){
          pair.send('b',{action:'declineWork'})
          rows.push({n,declined:true})
          continue
        }
        const source=text(entry.b,140),message=text(reply.message)
        pair.send('b',{action:'replyWork',text:message,source,model:true})
        const left=owner('a')(entry.a)
        const current=()=>({work:pair.a,context:{...inputs(pair.a,'a','combine',Date.now()),knowledge:[left()]}})
        const signal=AbortSignal.timeout(120000)
        const before={...usage},started=performance.now()
        const gate=await beforeSynthesis(worker,current,async()=>{},signal)
        const proposal=gate.worker?(await reason(gate.worker,'combine',current().context,signal)).proposal:undefined
        rows.push({n,exchange:digest([source,message]),verification:gate.verification,proposal,
          calls:usage.completed-before.completed,input:usage.promptTokens-before.promptTokens,
          output:usage.completionTokens-before.completionTokens,bytes:Buffer.byteLength(source+message),
          ms:Math.round(performance.now()-started)})
      }
      save(key,rows)
      console.log(key,usage.completed,rows.filter(r=>r.proposal).length)
    }
  }
}finally{await model.close()}
