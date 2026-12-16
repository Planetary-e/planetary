import { mkdtempSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
import { bank,batches,hash,efforts,criterion,neutral } from './priority-bank.ts'
import { requested,owner,screen } from './study-owners.ts'
import { inputs } from '../src/collaboration.ts'
import { startQwen } from '../src/qwen.ts'
import { consultOwner } from '../src/consult.ts'
import { consultJudgment,independentDraft,judgmentDraft,type Assessment } from '../src/judgment.ts'
import { requireThat } from '../src/policy.ts'
if(!process.argv[2])process.argv[2]=mkdtempSync('/private/tmp/planetary-priority-')
const {root,ready,save,read}=await import('./priority-store.ts')
console.log(root,hash)
const revised=process.argv[3]==='revised'
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const model=await startQwen(AbortSignal.timeout(5400000),usage)
const worker={async choose(input:unknown,signal:AbortSignal){return screen(await model.choose(screen(input),signal))}}
const sync=async()=>{}
function context(n:number){
 const t=bank[n],pair=requested(t.goal,criterion)
 pair.send('b',{action:'replyWork',text:neutral,source:t.b,model:true})
 const note=owner('a')(t.a)
 return ()=>({work:pair.a,context:{...inputs(pair.a,'a','combine',Date.now()),knowledge:[note()]}})
}
function meter(){
 const start=performance.now(),u={...usage}
 return ()=>({calls:usage.completed-u.completed,input:usage.promptTokens-u.promptTokens,
   output:usage.completionTokens-u.completionTokens,ms:Math.round(performance.now()-start)})
}
try{
 if(!revised)for(const [k,ids] of batches.entries()){
  const key='decision-'+k
  if(ready(key))continue
  const rows=[]
  for(const n of ids){
    const current=context(n),signal=AbortSignal.timeout(120000)
    const cost=meter()
    const result=await consultJudgment(worker,'combine',current,sync,signal)
    const detection=cost()
    const old=meter()
    const prior=await consultOwner(worker,'combine',()=>current().context,sync,signal)
    rows.push({n,result,detection,prior,old:old()})
  }
  save(key,rows)
  console.log(key,usage.completed)
 }
 if(!revised)for(const [k,ids] of batches.entries()){
  const key='draft-'+k
  if(ready(key))continue
  const rows=[]
  for(const n of ids){
    const cost=meter()
    const baseline=await independentDraft(worker,'combine',context(n),sync,AbortSignal.timeout(120000))
    rows.push({n,baseline,cost:cost()})
  }
  save(key,rows)
  console.log(key,usage.completed)
 }
 for(const [k,ids] of batches.entries()){
  const key=(revised?'revised-':'finish-')+k
  if(ready(key))continue
  const rows=[]
  const decisions=read('decision-'+k)
  for(const [j,n] of ids.entries()){
    const result:Assessment=decisions[j].result
    const chosen:Record<string,unknown>={}
    if(result.status==='ask')for(const level of efforts){
      const answer='tap-'+level+'-'+k
      for(let i=0;i<1200&&!ready(answer);i++)await wait(1000)
      const pick=read(answer).outputs[decisions.slice(0,j).filter((t:{result:Assessment})=>t.result.status==='ask').length].pick
      requireThat(['left','right','skip'].includes(pick))
      if(pick==='skip'||chosen[pick])continue
      const cost=meter()
      const draft=await judgmentDraft(worker,'combine',context(n),sync,AbortSignal.timeout(120000),{...result.choice,pick})
      chosen[pick]={draft,cost:cost()}
    }
    rows.push({n,chosen})
  }
  save(key,rows)
  console.log(key,usage.completed)
 }
}finally{await model.close()}
