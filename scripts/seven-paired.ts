import { createHash } from 'node:crypto'
import { mkdirSync,readFileSync,realpathSync,rmSync,statSync,writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { requireThat } from '../src/policy.ts'
import { formatCollaboration,startCollaboration,type AgentUsage } from '../src/qwen.ts'
import { type Evidence,type Infer,type Job } from '../src/seven.ts'
import { round } from './seven-round.ts'
import { probes } from './seven-context-bank.ts'

type Agent='gemma'|'astra'
type Packet={received:Evidence[]}
type Request=(job:Job,signal:AbortSignal)=>Promise<{raw:string,input:number,output:number}>
const vendors:Agent[]=['gemma','astra']
export const pairs=vendors.flatMap(model=>['network','reader','personal','unrelated','alternate'].map(task=>model+'-'+task))
export function answer(job:Job,raw:string){
  const value=JSON.parse(raw)
  const {required:fields,properties}=formatCollaboration(job).response_format.json_schema.schema
  requireThat(value&&typeof value==='object'&&Object.keys(value).length===fields.length&&
    fields.every(k=>Object.hasOwn(value,k)&&typeof value[k]==='string')&&!/<\/?think>|<\|/iu.test(raw))
  for(const [key,field] of Object.entries(properties)){
    if('enum' in field)requireThat(Array.isArray(field.enum)&&field.enum.includes(value[key]))
  }
  return value as Record<string,string>
}
export function writing(i:number,packet:Packet,arm:string):Job{
  const {world,history,unrelated}=probes[i]
  requireThat(['reader','personal','unrelated','alternate'].includes(arm))
  for(const entry of packet.received){
    const records=entry.id==='email'&&world.mail?[world.mail.answer]:
      world.people.find(x=>x.id===entry.id&&!x.unavailable)?.notes
    requireThat(records&&entry.passages.every(p=>records.includes(p)))
  }
  return {stage:'deliver',input:{objective:world.goal,documents:world.notes,received:packet.received,
    earlierWork:arm==='personal'?history:arm==='unrelated'?unrelated:undefined}}
}

// Research only. The caller supplies the CLI, never case text or model settings.
export async function paired(path:string,request:Request){
  const home=prepareStudy(path)
  const signal=AbortSignal.timeout(45*60000)
  let ledger:(AgentUsage&{stage:string})[]=[],stage:string
  let disabled=false
  const startup=performance.now()
  const engine=await startCollaboration('gemma',signal,m=>ledger.push({...m,stage}))
  console.log('Gemma startup ms',Math.round(performance.now()-startup))
  const call=(model:Agent):Infer=>async job=>{
    stage=job.stage
    const deadline=AbortSignal.any([signal,AbortSignal.timeout(job.stage==='offer'?39000:105000)])
    if(model==='gemma')return engine.infer(job,deadline)
    requireThat(!disabled)
    const began=performance.now()
    const result=await request(job,deadline).catch(()=>{
      disabled=true
      console.log('Astra stopped. No further external requests.')
      throw Error('Unavailable')
    })
    ledger.push({stage,input:result.input,output:result.output,ms:Math.round(performance.now()-began),rssKiB:0,finish:'stop'})
    return answer(job,result.raw)
  }
  try{
    for(const [i,{world}] of probes.entries()){
      const order=i%2?[...vendors].reverse():vendors
      const packets:Partial<Record<Agent,Packet>>={}
      async function run(model:Agent,task:string,source?:Packet){
        signal.throwIfAborted()
        ledger=[]
        const arm=model+'-'+task,root=join(home,i+'-'+arm),began=performance.now()
        let row:object={failed:true}
        try{
          if(model==='astra'&&disabled)return
          if(task==='network'){
            const approved=world.people.filter(p=>!p.unavailable).map(p=>p.id)
            if(world.mail)approved.push('email')
            const {artifact,received,attempted,decisions,stop}=await round(world,{root,approved,retention:[],
              now:Date.UTC(2027,1,1,12),config:{personal:false,relationships:false},learn:false,infer:()=>call(model),signal})
            packets[model]={received}
            row={artifact,received,attempted,first:decisions[0],stop}
          }else if(source){
            const {artifact}=await call(model)(writing(i,source,task))
            requireThat(artifact?.trim()&&artifact.length<=6000)
            row={artifact,received:source.received}
          }
        }catch{
          console.log('Incomplete',i,arm,stage)
        }finally{
          rmSync(root,{recursive:true,force:true})
          const ms=Math.round(performance.now()-began)
          writeFileSync(join(home,i+'-'+arm+'.json'),JSON.stringify({i,arm,ms,ledger,...row}),{flag:'wx',mode:0o600})
          console.log(JSON.stringify({i,arm,ms,calls:ledger.length,failed:'failed' in row}))
        }
      }
      for(const model of order)await run(model,'network')
      for(const task of i%2?['alternate','unrelated','personal','reader']:['reader','personal','unrelated','alternate']){
        for(const model of order)await run(model,task,task==='alternate'?packets.astra:packets.gemma)
      }
    }
  }finally{await engine.close()}
}

export function prepareStudy(path:string,existing=false){
  process.umask(0o077)
  const bank=readFileSync(new URL('./seven-context-bank.ts',import.meta.url))
  requireThat(createHash('sha256').update(bank).digest('hex')==='8434fd3d37f45f796a03dd271c4935322dc82f2727df746ff8e8cf901db6cb48')
  const parent=realpathSync(path)
  requireThat(/^\/private\/tmp\/planetary-seven-[a-zA-Z0-9.-]+$/.test(parent)&&!(statSync(parent).mode&0o077))
  const home=join(parent,'context')
  if(!existing)mkdirSync(home,{mode:0o700})
  return home
}
