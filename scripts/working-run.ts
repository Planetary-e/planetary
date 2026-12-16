import { mkdtempSync,writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { cases,criterion,hash,order } from './working-bank.ts'
import { arms,reviews } from './working-history.ts'
import { updates } from './working-updates.ts'
import { owner,requested,screen } from './study-owners.ts'
import { inputs,text } from '../src/collaboration.ts'
import { startQwen,modelId } from '../src/qwen.ts'
import { reason } from '../src/reason.ts'
import { beforeSynthesis } from './study-verification.ts'
import { requireThat } from '../src/policy.ts'

const phase=process.argv[2]
requireThat(phase==='first' || ((phase==='transfer' || phase==='withdrawals') && updates.length===6))
const root=mkdtempSync(join(tmpdir(),'planetary-working-'))
console.log(root,phase,hash)
const book=Array.from({length:6},(_,i)=>({a:owner('a'),b:owner('b'),lessons:reviews(i,phase==='first'?undefined:updates[i])}))
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const deadline=AbortSignal.timeout(2400000)
let worker=await startQwen(deadline,usage)
const rows=[]
type Job={raw?:string,input:number,output:number,ms:number}
const sync=async()=>{}
try {
  for(const round of phase==='first'?[0]:phase==='transfer'?[1,2]:[3]){
    for(const i of order.filter(i=>(cases[i].veto?3:cases[i].round)===round)){
      const c=cases[i],memory=book[c.pair]
      const a=memory.a(c.a),b=memory.b(c.b)
      const shared=new Map<string,Job>()
      const shift=i%arms.length
      for(const arm of [...arms.slice(shift),...arms.slice(0,shift)]){
        const row={n:i+1,arm,state:'failure',gate:'none',plans:[] as string[],calls:0,input:0,output:0,ms:0,bytes:0}
        const model={async choose(job:unknown,signal:AbortSignal){
          const id=JSON.stringify(screen(job))
          let hit=shared.get(id)
          if(!hit){
            if(worker.closed) worker=await startQwen(deadline,usage)
            const before={...usage},start=performance.now()
            let raw
            try { raw=await worker.choose(job,AbortSignal.any([signal,AbortSignal.timeout(25000)])) }
            catch { deadline.throwIfAborted() }
            hit={raw:screen(raw??''),ms:Math.round(performance.now()-start),
              input:usage.promptTokens-before.promptTokens,output:usage.completionTokens-before.completionTokens}
            shared.set(id,hit)
          }
          row.calls++
          row.ms+=hit.ms
          row.input+=hit.input
          row.output+=hit.output
          requireThat(hit.raw)
          return hit.raw
        }}
        const signal=AbortSignal.timeout(80000)
        const pair=requested(c.goal,criterion)
        const solo=async(knowledge:string[])=>(await reason(model,'plan',{
          ...inputs(pair.a,'a','plan',Date.now()),knowledge},signal)).proposal
        try {
          if(arm==='pooled') row.plans=[await solo([a(),b()])]
          else if(arm==='independent') row.plans=[await solo([a()]),await solo([b()])]
          else {
            const reply=await reason(model,'contribute',{...inputs(pair.b,'b','contribute',Date.now()),knowledge:[b()]},signal)
            const source=text(b(),140)
            pair.send('b',{action:'replyWork',text:text(reply.proposal),source,model:true})
            row.bytes=Buffer.byteLength(source+reply.proposal)
            const read=()=>({work:pair.a,context:{...inputs(pair.a,'a','combine',Date.now()),knowledge:[a()],
              ...memory.lessons.use(arm,!!pair.a.mutual)}})
            const gate=await beforeSynthesis(model,read,sync,signal)
            row.gate=gate.verification.scope
            if(gate.worker) row.plans=[(await reason(gate.worker,'combine',read().context,signal)).proposal]
          }
          row.state=row.plans.length?'draft':'hold'
        } catch(e) {
          if(!(e instanceof Error) || e.message.includes('Private marker')) throw e
          deadline.throwIfAborted()
          console.log('Failed',i+1,arm,e.message)
        }
        rows.push(row)
      }
      writeFileSync(join(root,'result.json'),JSON.stringify({hash,phase,model:modelId,usage,rows}),{mode:0o600})
      console.log('Finished',i+1,usage.completed)
    }
  }
} finally { await worker.close();for(const m of book)m.lessons.close() }
