import { mkdtempSync,writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { startQwen } from '../src/qwen.ts'
import { tasks,packet,hash } from './frontier-bank.ts'
import { requested,owner,screen } from './study-owners.ts'
import { inputs,text } from '../src/collaboration.ts'
import { compareLimits } from '../src/eligibility.ts'
import { localSource } from '../src/limits.ts'
import { reason } from '../src/reason.ts'
import { beforeSynthesis } from '../src/verification.ts'
import { requireThat } from '../src/policy.ts'

const fresh=process.argv.includes('--fresh')
const prose=process.argv.includes('--prose')
requireThat(!(fresh && prose))
const {bank,digest}=prose?await import('./limit-prose.ts'):fresh?await import('./limit-bank.ts'):{bank:tasks.map(c=>packet(c,'ab')),digest:hash}
const dir=mkdtempSync(join(tmpdir(),'planetary-limits-'))
console.log(dir,digest)
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const worker=await startQwen(AbortSignal.timeout(2400000),usage)
const rows=[]
const sync=async()=>{}
const startAt=Number(process.argv.find(arg=>arg.startsWith('--start='))?.slice(8)??1)
requireThat(Number.isInteger(startAt) && startAt>=1 && startAt<=bank.length)
try {
  for(const [i,t] of bank.entries()){
    if(i+1<startAt) continue
    const a=owner('a')(t.a),b=owner('b')(t.b)
    const jobs=new Map<string,{raw:string,input:number,output:number,ms:number}>()
    const arms=fresh && !process.argv.includes('--comparisons-only')?['previous','private','shared']:['private','shared']
    for(const arm of [...arms.slice(i%arms.length),...arms.slice(0,i%arms.length)]){
      const row={n:i+1,arm,state:'failed',choice:'!',calls:0,input:0,output:0,ms:0,bytes:0}
      rows.push(row)
      const model={async choose(job:unknown,signal:AbortSignal){
        const id=JSON.stringify(screen(job))
        let hit=jobs.get(id)
        row.calls++
        if(!hit){
          const before={...usage},start=performance.now()
          const raw=screen(await worker.choose(job,AbortSignal.any([signal,AbortSignal.timeout(25000)])))
          hit={raw,input:usage.promptTokens-before.promptTokens,output:usage.completionTokens-before.completionTokens,
            ms:Math.round(performance.now()-start)}
          jobs.set(id,hit)
        }
        row.ms+=hit.ms
        row.input+=hit.input
        row.output+=hit.output
        return hit.raw
      }}
      const pair=requested(t.objective,t.criterion,t.objective)
      const readB=()=>({work:pair.b,context:{...inputs(pair.b,'b','contribute',Date.now()),knowledge:[b()]}})
      const readA=()=>({work:pair.a,context:{...inputs(pair.a,'a','combine',Date.now()),knowledge:[a()]}})
      const signal=AbortSignal.timeout(80000)
      try {
        let reply:string,summary:string|undefined
        if(arm==='previous') reply=(await reason(model,'contribute',readB().context,signal,true)).proposal
        else {
          const local=await compareLimits(model,'b',readB,sync,signal)
          if(local.state!=='ready'){row.state='contributor-'+local.state;row.choice='X';continue}
          reply=local.matches.join(',')||'X'
          summary=localSource(local.limits[0].name)
        }
        const source=arm==='private'?summary!:text(b(),140)
        pair.send('b',{action:'replyWork',text:reply,source,model:true})
        row.bytes=Buffer.byteLength(reply+source)
        if(arm==='previous'){
          const gate=await beforeSynthesis(model,readA,sync,signal)
          row.state=gate.verification.scope
          row.choice=gate.worker?(await reason(gate.worker,'combine',readA().context,signal,true)).proposal:'X'
        } else {
          const result=await compareLimits(model,'a',readA,sync,signal)
          row.state=result.state
          row.choice=result.state==='ready'?result.matches.join(',')||'X':'X'
        }
      } catch(error) {
        if(!(error instanceof Error) || error.message.includes('Private marker') || worker.closed) throw error
        console.log('Failure',i+1,arm,error.message)
      }
    }
    writeFileSync(join(dir,'result.json'),JSON.stringify({digest,usage,rows}),{mode:0o600})
    console.log(i+1,usage.completed,...(fresh?[]:rows.slice(-2).map(x=>[x.arm,x.state,x.choice])))
  }
} finally { await worker.close() }
