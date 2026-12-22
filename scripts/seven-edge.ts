import { rmSync,writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { requireThat } from '../src/policy.ts'
import type { Infer,Job } from '../src/seven.ts'
import { startCollaboration,type AgentUsage } from '../src/qwen.ts'
import { probes } from './seven-context-bank.ts'
import { prepareStudy,writing } from './seven-paired.ts'
import { round } from './seven-round.ts'

export function allowStage(actor:string,stage:Job['stage']){
  return actor==='owner'?['outreach','choose','inspect','deliver'].includes(stage):stage==='offer'
}

async function edge(path:string){
  const home=prepareStudy(path)
  const signal=AbortSignal.timeout(45*60000)
  const startup=performance.now()
  let stage:Job['stage'],attempts=0
  let ledger:(AgentUsage&{stage:Job['stage']})[]=[]
  const engine=await startCollaboration('gemma',signal,usage=>ledger.push({...usage,stage}),undefined,'edge')
  console.log('Startup ms',Math.round(performance.now()-startup))
  const infer=(actor:string):Infer=>async job=>{
    requireThat(allowStage(actor,job.stage)&&++attempts<=60)
    stage=job.stage
    const timeout=stage==='offer'?39000:105000
    return engine.infer(job,AbortSignal.any([signal,AbortSignal.timeout(timeout)]))
  }
  try{
    for(const [i,{world}] of probes.entries()){
      const root=join(home,'nodes-'+i)
      const approved=world.people.filter(p=>!p.unavailable).map(p=>p.id)
      if(world.mail)approved.push('email')
      let began=performance.now()
      const save=(arm:string,data:object)=>{
        const ms=Math.round(performance.now()-began)
        writeFileSync(join(home,i+'-'+arm+'.json'),JSON.stringify({i,arm,ms,ledger,...data}),{flag:'wx',mode:0o600})
        console.log(i,arm,ledger.length,'calls',ms,'ms','failed' in data?'failed':'complete')
        ledger=[]
        began=performance.now()
      }
      let result:Awaited<ReturnType<typeof round>>
      try{
        result=await round(world,{root,approved,retention:[],now:Date.UTC(2027,1,1,12),infer,
          config:{personal:false,relationships:false},learn:false,signal})
      }catch{
        save('edge-network',{failed:true})
        signal.throwIfAborted()
        continue
      }finally{rmSync(root,{recursive:true,force:true})}
      const {artifact,received,attempted,decisions,stop}=result
      save('edge-network',{artifact,received,attempted,first:decisions[0],stop})
      let output:object={failed:true}
      try{
        const answer=await infer('owner')(writing(i,{received},'reader'))
        requireThat(answer.artifact?.trim()&&answer.artifact.length<=6000)
        output={artifact:answer.artifact,received}
      }catch{signal.throwIfAborted()}
      save('edge-reader',output)
    }
  }finally{await engine.close()}
}
if(import.meta.main){
  requireThat(process.argv.length===4&&process.argv[2]==='--synthetic-only')
  await edge(process.argv[3])
}
