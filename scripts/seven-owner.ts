import { startCollaboration } from '../src/qwen.ts'
import { decide,synthesize,type Context,type Job } from '../src/seven.ts'
import { line,requireThat } from '../src/policy.ts'

let working=false
export async function think(goal:string,criterion:string,signal:AbortSignal,source?:string){
  requireThat(!working,'Finish the other private review first.')
  const context:Context={objective:line(goal,600),documents:[criterion,source].flatMap(s=>s?[line(s,200)]:[]),received:[]}
  const began=performance.now()
  let calls=0,input=0,output=0
  const stop=AbortSignal.any([signal,AbortSignal.timeout(115000)])
  working=true
  try{
    const engine=await startCollaboration('gemma',stop,m=>{calls++;input+=m.input;output+=m.output})
    try{
      const infer=(job:Job)=>engine.infer(job,stop)
      const decision=await decide(infer,context,[])
      requireThat(['clarify','abstain','finish'].includes(decision.next))
      const artifact=await synthesize(infer,context,decision)
      stop.throwIfAborted()
      return {...decision,artifact,calls,input,output,ms:Math.round(performance.now()-began)}
    }finally{await engine.close()}
  }finally{working=false}
}
