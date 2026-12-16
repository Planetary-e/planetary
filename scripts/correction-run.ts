import { originalCheck } from './original-check.ts'
// Synthetic comparison only. The release choices are fixed before drafting.
// Use the original verifier prompt for the broad control only in this study.
import { mkdtempSync,writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash, randomBytes } from 'node:crypto'
import { inputs,text } from '../src/collaboration.ts'
import { startQwen } from '../src/qwen.ts'
import { reason } from '../src/reason.ts'
import { beforeSynthesis } from '../src/verification.ts'
import { owner,requested,screen } from './study-owners.ts'
import { fresh,vetoPairs } from './correction-bank.ts'
import { answers } from './correction-responses.ts'

const dir=mkdtempSync(join(tmpdir(),'planetary-corrections-'))
const salt=randomBytes(16)
console.log(dir)
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const worker=await startQwen(AbortSignal.timeout(1200000),usage)
const masked=new Map<string,{case:number,proposal:string}>()
const rows=[] as {case:number,arm:string,id:string,scope?:string,calls:number,input:number,output:number}[]
const jobs=new Map<string,{raw:string,input:number,output:number}>()
const sync=async()=>{}
try {
  for(const [i,c] of fresh.entries()){
    jobs.clear()
    const ownA=owner('a')(c.a),ownB=owner('b')(c.b)
    const pairIndex=vetoPairs.findIndex(v=>v.index===i)
    const veto=pairIndex<0?undefined:owner('a')(vetoPairs[pairIndex].veto)
    const order=['broad','notes'] as const
    for(const arm of i%2?[...order].reverse():order) {
      const row={case:i+1,arm,id:'fail',calls:0,input:0,output:0,scope:undefined as string|undefined}
      rows.push(row)
      let active=row
      const model={async choose(input:unknown,signal:AbortSignal){
        const job=screen(arm==='broad'?originalCheck(input):input)
        const key=JSON.stringify(job)
        let hit=jobs.get(key)
        if(!hit) {
          const start={...usage}
          const raw=screen(await worker.choose(job,AbortSignal.any([signal,AbortSignal.timeout(25000)])))
          hit={raw,input:usage.promptTokens-start.promptTokens,output:usage.completionTokens-start.completionTokens}
          jobs.set(key,hit)
        }
        active.calls++
        active.input+=hit.input
        active.output+=hit.output
        return hit.raw
      }}
      const pair=requested(c.goal,c.criterion,c.request)
      const [left,right]=answers(arm,i)
      const signal=AbortSignal.timeout(120000)
      const peer=await reason(model,'contribute',{...inputs(pair.b,'b','contribute',Date.now()),
        knowledge:[ownB()],privateBrief:right},signal)
      // The fictional contributor independently permits this exact evidence.
      const source=text([ownB(),right].filter(Boolean).join(' '),140)
      pair.send('b',{action:'replyWork',text:text(peer.proposal),source,model:true})
      for(const extra of veto?[undefined,veto]:[undefined]) {
        if(extra){
          active={case:fresh.length+pairIndex+1,arm,id:'fail',calls:0,input:0,output:0,scope:undefined}
          rows.push(active)
        }
        const read=()=>({...inputs(pair.a,'a','combine',Date.now()),knowledge:extra?[ownA(),extra()]:[ownA()],privateBrief:left})
        const check=await beforeSynthesis(model,()=>({work:pair.a,context:read()}),sync,signal)
        active.scope=check.verification.scope
        if(!check.worker){active.id='hold';continue}
        const {proposal}=await reason(check.worker,'combine',read(),signal)
        const id=createHash('sha256').update(salt).update(JSON.stringify([active.case,proposal])).digest('hex').slice(0,12)
        active.id=id
        masked.set(id,{case:active.case,proposal})
      }
    }
    console.log('Finished',i+1,usage.completed)
    writeFileSync(join(dir,'masked.json'),JSON.stringify(Object.fromEntries([...masked].sort())),{mode:0o600})
    writeFileSync(join(dir,'key.json'),JSON.stringify({rows,usage}),{mode:0o600})
  }
} finally { await worker.close() }
