import { rmSync,writeFileSync,readdirSync,statSync,realpathSync } from 'node:fs'
import { join } from 'node:path'
import { requireThat } from '../src/policy.ts'
import type { Job } from '../src/seven.ts'
import type { AgentUsage } from '../src/qwen.ts'
import { probes } from './seven-context-bank.ts'
import { answer,prepareStudy } from './seven-paired.ts'
import { round } from './seven-round.ts'

// Fixed research assignments. The caller cannot supply a profile or objective.
const luna={model:'gpt-6-luna',effort:'low'} as const
const terra={model:'gpt-6.1-terra',effort:'low'} as const
const astra={model:'gpt-6.3-astra',effort:'high'} as const
export const limit=60
export const arms=['routed-network','astra-writer']
export function route(stage:Job['stage'],reference=false){
  if(reference){requireThat(stage==='deliver');return astra}
  if(stage==='outreach'||stage==='offer')return luna
  if(stage==='choose'||stage==='deliver')return terra
  requireThat(stage==='inspect')
  return astra
}
type Request=(job:Job,profile:ReturnType<typeof route>,signal:AbortSignal)=>Promise<{raw:string,input:number,output:number}>
export function broker(request:Request,signal:AbortSignal){
  let attempted=0,stopped=false
  return async(job:Job,reference=false)=>{
    const profile=route(job.stage,reference)
    signal.throwIfAborted()
    requireThat(!stopped&&attempted<limit)
    attempted++
    const began=performance.now()
    const deadline=AbortSignal.any([signal,AbortSignal.timeout(job.stage==='offer'?39000:105000)])
    try{
      const {raw,input,output}=await request(job,profile,deadline)
      deadline.throwIfAborted()
      const usage={...profile,stage:job.stage,input,output,ms:Math.round(performance.now()-began),rssKiB:0,finish:'stop'}
      return {usage,reply:answer(job,raw)}
    }catch{
      stopped=true
      throw Error('Routed trial stopped without fallback.')
    }
  }
}

// Operator-only continuation for the two untouched private jobs after
// the fourth comparator stopped. Never replay a question or a draft.
export function untouchedSolo(files:string[]){
  const expected=Array.from({length:7},(_,i)=>Math.floor(i/2)+'-'+arms[i%2]+'.json')
  requireThat(files.length===expected.length&&expected.every(name=>files.includes(name)))
  const todo=probes.slice(4)
  requireThat(todo.length===2&&todo.every(p=>!p.world.people.length&&!p.world.mail))
  return [4,5]
}
export async function routed(path:string,request:Request,solo=false){
  const home=prepareStudy(path,solo)
  let todo:number[]|undefined
  if(solo){
    requireThat(realpathSync(home)===home&&!(statSync(home).mode&0o077))
    todo=untouchedSolo(readdirSync(home))
    writeFileSync(join(home,'solo-started'),'1',{flag:'wx',mode:0o600})
  }
  const signal=AbortSignal.timeout(45*60000)
  const call=broker(request,signal)
  for(const [i,{world}] of probes.entries()){
    if(todo&&!todo.includes(i))continue
    const root=join(home,'nodes-'+i)
    let final:Job|undefined
    const approved=world.people.filter(p=>!p.unavailable).map(p=>p.id)
    if(world.mail)approved.push('email')
    const ledger:(AgentUsage&{stage:string})[]=[]
    function save(arm:string,start:number,data:object){
      const ms=Math.round(performance.now()-start)
      writeFileSync(join(home,i+'-'+arm+'.json'),JSON.stringify({i,arm,ms,ledger,...data}),{flag:'wx',mode:0o600})
      console.log(i,arm,ledger.length,'calls',ms,'ms')
    }
    const start=performance.now()
    const result=await round(world,{root,approved,retention:[],now:Date.UTC(2027,1,1,12),
      config:{personal:false,relationships:false},learn:false,signal,infer:actor=>async job=>{
        requireThat((actor==='owner')===(job.stage!=='offer'))
        if(job.stage==='deliver'){
          requireThat(!final)
          final=structuredClone(job)
        }
        const {reply,usage}=await call(job)
        ledger.push(usage)
        return reply
      }
    }).finally(()=>rmSync(root,{recursive:true,force:true}))
    const {artifact,received,attempted,decisions,stop}=result
    requireThat(final&&final.stage==='deliver')
    save(arms[0],start,{artifact,received,attempted,first:decisions[0],stop})
    // Same final job, including the decision and verification. No second outreach.
    ledger.length=0
    const began=performance.now()
    const {reply,usage}=await call(final,true)
    ledger.push(usage)
    requireThat(reply.artifact?.trim()&&reply.artifact.length<=6000)
    save(arms[1],began,{artifact:reply.artifact,received})
  }
}
