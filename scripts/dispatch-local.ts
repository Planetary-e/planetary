import { dispatch,shared,type Role,type Stage } from '../src/dispatch.ts'
import { startQwen } from '../src/qwen.ts'
import { meter } from './field-meter.ts'
import { cases,evidence,transfer } from './dispatch-bank.ts'
import { ready,save } from './dispatch-store.ts'
for(const mode of ['high','off'] as const){
 if(transfer&&mode==='off')continue
 const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
 const profile={effort:mode,loop:true}
 let worker:Awaited<ReturnType<typeof startQwen>>|undefined
 const meterEnd=meter()
 try{
  for(const n of cases.keys()){
    const key=mode+'-'+n
    if(ready(key))continue
    const stages:Stage[]=[],calls:{role:Role,input:unknown,output:string,ms:number}[]=[]
    const before={...usage}
    const agents=shared({async choose(){throw Error()}})
    for(const role of Object.keys(agents) as Role[])agents[role]={async choose(input,signal){
      const start=performance.now()
      worker??=await startQwen(AbortSignal.timeout(5400000),usage,profile)
      const output=await worker.choose(input,signal)
      calls.push({role,input,output,ms:Math.round(performance.now()-start)})
      return output
    }}
    const start=performance.now()
    const signal=AbortSignal.timeout(210000)
    let result
    try{result=await dispatch(agents,()=>evidence(n),signal,s=>stages.push(s))}
    catch{result={route:'error'};await worker?.close();worker=undefined}
    const ms=Math.round(performance.now()-start)
    save(key,{result,calls,stages,ms,input:usage.promptTokens-before.promptTokens,output:usage.completionTokens-before.completionTokens})
    console.log(key,result.route,ms,stages.join(' '))
  }
 }finally{
  await worker?.close()
  const measured=meterEnd()
  if(!ready(mode+'-meter'))save(mode+'-meter',measured)
 }
}
