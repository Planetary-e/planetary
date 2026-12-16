import { mkdtempSync,writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { cases,criterion,hash,order } from './working-bank.ts'
import { reviews } from './working-history.ts'
import { updates } from './working-updates.ts'
import { owner,requested,screen } from './study-owners.ts'
import { inputs,text } from '../src/collaboration.ts'
import { startStudyCandidate } from '../src/qwen.ts'
import { reason } from '../src/reason.ts'
import { beforeSynthesis } from './study-verification.ts'
import { requireThat } from '../src/policy.ts'
import { meter,pressure } from './field-meter.ts'

const [name]=process.argv.slice(2)
requireThat(['e4b','9b'].includes(name) && !pressure())
const root=mkdtempSync(join(tmpdir(),'planetary-pair-'))
console.log(root,name)
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const worker=await startStudyCandidate(name,AbortSignal.timeout(3600000),usage)
const policies=['cold','fixed','evolving'] as const
type Cost={calls:number,input:number,output:number,ms:number}
type Trial=Cost & {n:number,arm:string,state:string,proposal?:string,bytes:number}
const rows:Trial[]=[]
function save(stats?:ReturnType<ReturnType<typeof meter>>){
  writeFileSync(join(root,'result.json'),JSON.stringify({name,mode:'pair',hash,rows,usage,stats}),{mode:0o600})
}
function measured(){
  const cost:Cost={calls:0,input:0,output:0,ms:0}
  const model={async choose(job:unknown,signal:AbortSignal){
    const before={...usage},started=performance.now()
    const projected=screen(job)
    cost.calls++
    try{
      return screen(await worker.choose(projected,AbortSignal.any([signal,AbortSignal.timeout(25000)])))
    }finally{
      cost.ms+=Math.round(performance.now()-started)
      cost.input+=usage.promptTokens-before.promptTokens
      cost.output+=usage.completionTokens-before.completionTokens
    }
  }}
  return {model,cost}
}

const finish=meter()
try{
  for(const i of order){
    requireThat(!pressure(),'Pressure stop')
    const c=cases[i],n=i+1
    const a=owner('a')(c.a), b=owner('b')(c.b)
    const memory=reviews(c.pair,c.round || c.veto?updates[c.pair]:undefined)
    const pair=requested(c.goal,criterion)
    const alone=measured()
    const signal=AbortSignal.timeout(200000)
    try{
      const answer=await reason(alone.model,'plan',{...inputs(pair.a,'a','plan',Date.now()),knowledge:[a()]},signal)
      rows.push({n,arm:'requester',...alone.cost,state:'draft',proposal:answer.proposal,bytes:0})
    }catch(e){
      if(!(e instanceof Error) || e.message.includes('Private marker') || worker.closed) throw e
      rows.push({n,arm:'requester',...alone.cost,state:'failure',bytes:0})
    }
    const start=measured()
    // Reuse only the common, explicitly released contribution and blind check.
    // The guard sees the original context before and after each synthesis.
    let bytes=0
    try{
      const answer=await reason(start.model,'contribute',{...inputs(pair.b,'b','contribute',Date.now()),knowledge:[b()]},signal)
      const reply=text(answer.proposal),source=text(b(),140)
      pair.send('b',{action:'replyWork',text:reply,source,model:true})
      bytes=Buffer.byteLength(reply+source)
      const cache=new Map<string,{raw:string,cost:Cost}>()
      for(let j=0;j<policies.length;j++){
        const arm=policies[(i+j)%policies.length]
        const read=()=>({work:pair.a,context:{...inputs(pair.a,'a','combine',Date.now()),knowledge:[a()],
          ...memory.use(arm,!!pair.a.mutual)}})
        const cost={...start.cost}
        const adapter={async choose(input:unknown,deadline:AbortSignal){
          const id=JSON.stringify(screen(input))
          let hit=cache.get(id)
          if(!hit){
            const one=measured()
            const raw=await one.model.choose(input,deadline)
            hit={raw,cost:one.cost}
            cache.set(id,hit)
          }
          for(const k of ['calls','input','output','ms'] as const) cost[k]+=hit.cost[k]
          return hit.raw
        }}
        const result=await beforeSynthesis(adapter,read,async()=>{},signal)
        const proposal=result.worker?(await reason(result.worker,'combine',read().context,signal)).proposal:undefined
        rows.push({n,arm,...cost,state:proposal?'draft':'hold',proposal,bytes})
      }
    }catch(e){
      if(!(e instanceof Error) || e.message.includes('Private marker') || worker.closed) throw e
      for(const arm of policies)if(!rows.some(r=>r.arm===arm && r.n===n))
        rows.push({n,arm,...start.cost,state:'failure',bytes})
    }finally{memory.close()}
    console.log(rows.length/4,n,usage.completed)
    save()
  }
}finally{const stats=finish();await worker.close();save(stats);console.log(stats)}
