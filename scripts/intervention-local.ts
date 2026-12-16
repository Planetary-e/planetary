import { mkdtempSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
import { bank,batches,hash,efforts,criterion,neutral,digest,message,selected } from './intervention-bank.ts'
import { requested,owner,screen } from './study-owners.ts'
import { inputs,text } from '../src/collaboration.ts'
import { reason } from '../src/reason.ts'
import { startQwen } from '../src/qwen.ts'
import { beforeSynthesis } from '../src/verification.ts'
import { requireThat } from '../src/policy.ts'

if(!process.argv[2])process.argv[2]=mkdtempSync('/private/tmp/planetary-intervention-')
const {root,ready,save,read}=await import('./intervention-store.ts')
console.log(root,hash)
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const model=await startQwen(AbortSignal.timeout(5400000),usage)
const worker={async choose(input:unknown,signal:AbortSignal){return screen(await model.choose(screen(input),signal))}}
async function local(k:number,phase:string){
  const key=phase+'-'+k
  if(ready(key))return
  const replies=phase==='low'||phase==='high'?read('contributor-'+phase+'-'+k).outputs:undefined
  const rows=[]
  for(const [j,n] of batches[k].entries()){
    const t=bank[n],pair=requested(t.goal,criterion),signal=AbortSignal.timeout(120000)
    const start=performance.now(),before={...usage}
    const cost=()=>({calls:usage.completed-before.completed,input:usage.promptTokens-before.promptTokens,
       output:usage.completionTokens-before.completionTokens,ms:Math.round(performance.now()-start)})
    if(phase==='suggest'){
      const right=owner('b')(t.b)
      const advice=await reason(worker,'contribute',{...inputs(pair.b,'b','contribute',Date.now()),knowledge:[right()]},signal)
      rows.push({n,proposal:text(advice.proposal),...cost()})
      continue
    }
    const reply=replies?.[j]??{share:true,message:neutral}
    if(!reply.share){
      pair.send('b',{action:'declineWork'})
      rows.push({n,declined:true,...cost()})
      continue
    }
    pair.send('b',{action:'replyWork',text:message(reply.message),source:text(t.b,140),model:true})
    const notes=selected(t.a).map(owner('a'))
    const current=()=>({work:pair.a,context:{...inputs(pair.a,'a','combine',Date.now()),knowledge:notes.map(note=>note())}})
    const gate=await beforeSynthesis(worker,current,async()=>{},signal)
    const proposal=gate.worker?(await reason(gate.worker,'combine',current().context,signal)).proposal:undefined
    const action=proposal?'plan':gate.verification.scope==='objective'?'stop':'ask'
    rows.push({n,action,proposal,verification:gate.verification,exchange:digest([t.b,message(reply.message)]),...cost()})
  }
  save(key,rows)
  console.log(key,usage.completed)
}
try{
  for(const k of batches.keys())await local(k,'suggest')
  for(const k of batches.keys())await local(k,'source')
  for(const k of batches.keys())for(const level of efforts){
    const key='contributor-'+level+'-'+k
    for(let i=0;i<600&&!ready(key);i++)await wait(1000)
    requireThat(ready(key))
    await local(k,level)
  }
}finally{await model.close()}
