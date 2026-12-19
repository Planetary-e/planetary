import { choices, instruction, questions } from './before-search.ts'
import { text } from './collaboration.ts'
import { exact } from './connection.ts'
import { requireThat } from './policy.ts'
import { startGemma } from './qwen.ts'

export type Opening=keyof typeof choices

// Use the existing opening classifier. Output is a fixed local question or
// a readiness indication. No candidate, notebook, answer or channel handle.
export async function inspectNeed(worker:Pick<Awaited<ReturnType<typeof startGemma>>,'choose'>,
  wording:string,signal:AbortSignal):Promise<Opening>{
  const data=JSON.stringify({request:text(wording,240),choices})
  signal.throwIfAborted()
  const result=JSON.parse(await worker.choose({instructions:instruction,data,opening:true},signal))
  signal.throwIfAborted()
  exact(result,'choice')
  requireThat(typeof result.choice==='string'&&Object.hasOwn(choices,result.choice))
  return result.choice
}

export async function checkWording(data:{action:'checkWording',approved:true,wording:string},signal:AbortSignal,start=startGemma){
  exact(data,'action,approved,wording')
  requireThat(data.action==='checkWording'&&data.approved===true)
  const wording=text(data.wording,240)
  const deadline=AbortSignal.any([signal,AbortSignal.timeout(90000)])
  deadline.throwIfAborted()
  const worker=await start(deadline)
  let code:Opening
  try{code=await inspectNeed(worker,wording,deadline)}
  finally{await worker.close()}
  deadline.throwIfAborted()
  return {question:code==='S'?null:questions[code]}
}
