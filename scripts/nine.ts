import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {requireThat} from '../src/policy.ts'
import {startCollaboration,type AgentUsage} from '../src/qwen.ts'
import {grade} from './nine-grade.ts'
import {project,initial,demoLimits,type World} from './nine-round.ts'
import type {Infer} from '../src/seven.ts'

export async function local(signal:AbortSignal,high:boolean,model:'gemma'|'qwen'='gemma'){
  let actor='',stage='',tokens=0,interrupted=false
  const ledger:(AgentUsage&{actor:string,stage:string})[]=[]
  const start=Date.now()
  const engine=await startCollaboration(model,signal,u=>{
    ledger.push({...u,actor,stage})
    tokens+=u.input+u.output
    console.log(actor,stage,u.input,u.output,u.ms,u.finish)
  },undefined,high?'dialogue':undefined)
  return {ledger,interrupted:()=>interrupted,startup:Date.now()-start,tokens:()=>tokens,model:()=>model+(high?'-high':'-quick'),close:engine.close,
    infer:(id:string,stop:AbortSignal=signal):Infer=>async job=>{
      actor=id;stage=job.stage
      try{return await engine.infer(job,stop)}finally{if(stop.aborted)interrupted=true}
    }}
}
if(import.meta.main){
  requireThat(process.argv[2]==='--synthetic-only')
  process.umask(0o077)
  const root=mkdtempSync('/private/tmp/planetary-nine-')
  console.log('Private trial',root)
  const [world]:World[]=JSON.parse(readFileSync('benchmarks/nine/projects.json','utf8'))
  const signal=AbortSignal.timeout(demoLimits.ms)
  const engine=await local(signal,!process.argv.includes('--quick'))
  let other:Awaited<ReturnType<typeof local>>|undefined
  try{
    if(process.argv.includes('--mixed'))other=await local(signal,false,'qwen')
    const select=(id:string)=>id==='owner'||!other?engine:other
    const host={limits:demoLimits,now:Date.now(),root,signal,model:(id:string)=>select(id).model(),
      infer:(id:string,stop:AbortSignal)=>select(id).infer(id,stop),tokens:()=>engine.tokens()+(other?.tokens()??0)}
    const result=await project(world,{...initial,noGuest:process.argv.includes('--no-guest')},host)
    const sources=result.records.filter(r=>r.position==='contribute').map(r=>r.id)
    const score=grade(world.id,result.artifact,result.contacts,sources)
    console.log(result.events,score)
    writeFileSync(join(root,'result.json'),JSON.stringify({result,score,ledger:[...engine.ledger,...other?.ledger??[]],owner:engine.model(),peer:select('peer').model(),startup:engine.startup+(other?.startup??0)},null,2))
  }finally{await Promise.all([engine.close(),other?.close()])}
}
