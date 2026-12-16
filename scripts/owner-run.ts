// Entirely synthetic, one transient worker, fresh prompts, no tools or prompt cache.
// A case-local map charges the same deterministic call to every arm that uses it.
import { mkdtempSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createHash, randomBytes } from 'node:crypto'
import { originalCheck } from './original-check.ts'
import { inputs, text } from '../src/collaboration.ts'
import { startQwen } from '../src/qwen.ts'
import { reason } from '../src/reason.ts'
import { beforeSynthesis } from '../src/verification.ts'
import { owner, requested, screen } from './study-owners.ts'
import { cases,cards } from './owner-bank.ts'
import { transfer,transferCards } from './owner-transfer.ts'
import { responses, arms } from './owner-responses.ts'

const bank=[...cases,...transfer], facts=[...cards,...transferCards]
const dir=mkdtempSync(join(tmpdir(),'planetary-owners-'))
const salt=randomBytes(16)
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const worker=await startQwen(AbortSignal.timeout(1800000),usage)
const jobs=new Map<string,{raw:string,input:number,output:number}>()
const proposals=new Map<string,{case:number,proposal:string}>()
const rows=[] as {case:number,arm:string,id:string,calls:number,input:number,output:number}[]
const refresh=async()=>{}
console.log(dir)
try {
  for(const [i,c] of bank.entries()) {
    jobs.clear()
    const ownA=owner('a')(c.a),ownB=owner('b')(c.b)
    const rotation=i%arms.length
    for(const arm of [...arms.slice(rotation),...arms.slice(0,rotation)]) {
      const row={case:i+1,arm,id:'fail',calls:0,input:0,output:0}
      rows.push(row)
      const metered={async choose(input:unknown,signal:AbortSignal){
        const job=originalCheck(input)
        const key=JSON.stringify(screen(job))
        let hit=jobs.get(key)
        if(!hit) {
          const prior={...usage}
          const raw=screen(await worker.choose(job,AbortSignal.any([signal,AbortSignal.timeout(25000)])))
          hit={raw,input:usage.promptTokens-prior.promptTokens,output:usage.completionTokens-prior.completionTokens}
          jobs.set(key,hit)
        }
        row.calls++
        row.input+=hit.input
        row.output+=hit.output
        return hit.raw
      }}
      try {
        const pair=requested(c.goal,c.criterion,c.request)
        const signal=AbortSignal.timeout(80000)
        const [left,right]=responses(i,arm,facts[i])
        let proposal:string
        if(arm==='solo'||arm==='pooled') {
          const local=inputs(pair.a,'a','plan',Date.now())
          const knowledge=[ownA(),...(left?[left]:[])]
          if(arm==='pooled') knowledge.push(ownB(),...(right?[right]:[]))
          proposal=(await reason(metered,'plan',{...local,knowledge},signal)).proposal
        } else {
          const peer=await reason(metered,'contribute',{...inputs(pair.b,'b','contribute',Date.now()),
            knowledge:[ownB()],privateBrief:right},signal)
          const reply=text(peer.proposal+(right?' Owner observation: '+right:''))
          pair.send('b',{action:'replyWork',text:reply,source:text(ownB(),140),model:true})
          const read=()=>({...inputs(pair.a,'a','combine',Date.now()),knowledge:[ownA()],privateBrief:left})
          const checked=await beforeSynthesis(metered,()=>({work:pair.a,context:read()}),refresh,signal)
          if(!checked.worker) {row.id='hold';continue}
          proposal=(await reason(checked.worker,'combine',read(),signal)).proposal
        }
        const id=createHash('sha256').update(salt).update(JSON.stringify([i,proposal])).digest('hex').slice(0,12)
        proposals.set(id,{case:i+1,proposal})
        row.id=id
      } catch(error) {
        if(error instanceof Error && error.message==='Private marker detected. Stop study.') throw error
      }
    }
    console.log('Completed',i+1,usage.completed)
    writeFileSync(join(dir,'masked.json'),JSON.stringify(Object.fromEntries([...proposals].sort())),{mode:0o600})
    writeFileSync(join(dir,'key.json'),JSON.stringify({rows,usage}),{mode:0o600})
  }
} finally {await worker.close()}
