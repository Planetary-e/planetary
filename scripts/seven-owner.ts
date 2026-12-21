import { startCollaboration } from '../src/qwen.ts'
import { decide,synthesize,type Context,type Infer } from '../src/seven.ts'
import { line,requireThat } from '../src/policy.ts'
import { shape } from '../src/tools/contract.ts'

export type DraftEngine=typeof startCollaboration
let working=false

function approved(goal:string,criterion:string,source?:string):Context{
  return {objective:line(goal,600),documents:[criterion,source].flatMap(s=>s?[line(s,200)]:[]),received:[]}
}

// Start a fresh local engine for each approval. No draft-time conversation,
// tool or connection is available to the second pass.
async function run<T extends object>(signal:AbortSignal,start:DraftEngine,task:(infer:Infer)=>Promise<T>){
  requireThat(!working,'Finish the other private review first.')
  const began=performance.now()
  let calls=0,input=0,output=0
  const stop=AbortSignal.any([signal,AbortSignal.timeout(115000)])
  working=true
  try{
    const engine=await start('gemma',stop,m=>{calls++;input+=m.input;output+=m.output})
    try{
      const answer=await task(job=>engine.infer(job,stop))
      stop.throwIfAborted()
      return {...answer,calls,input,output,ms:Math.round(performance.now()-began)}
    }finally{await engine.close()}
  }finally{working=false}
}

export async function think(goal:string,criterion:string,signal:AbortSignal,source?:string,start:DraftEngine=startCollaboration){
  const context=approved(goal,criterion,source)
  return run(signal,start,async infer=>{
    const decision=await decide(infer,context,[])
    requireThat(['clarify','abstain','finish'].includes(decision.next))
    const artifact=await synthesize(infer,context,decision)
    return {...decision,artifact}
  })
}

export async function reread(goal:string,criterion:string,artifact:string,signal:AbortSignal,source?:string,start:DraftEngine=startCollaboration){
  const context=approved(goal,criterion,source)
  return run(signal,start,async infer=>{
    const answer=await infer({stage:'review',input:{...context,artifact}})
    shape(answer,'artifact,issue,verdict')
    const {verdict,issue,artifact:suggestion}=answer
    requireThat(['retain','revise','hold'].includes(verdict)&&typeof issue==='string'&&issue.trim()&&issue.length<=1200&&
      typeof suggestion==='string'&&suggestion.trim()&&suggestion.length<=6000)
    const changedOnRetain=verdict==='retain'&&artifact!==suggestion
    return {verdict,issue,changedOnRetain,artifact:verdict==='retain'?artifact:suggestion}
  })
}
