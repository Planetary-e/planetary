import {randomUUID} from 'node:crypto'
import {dispatch,shared,type Stage,type Outcome} from '../dispatch.ts'
import {analysisMs} from '../effort.ts'
import {requireThat,line} from '../policy.ts'
import {privateText} from '../reason.ts'
import {startGemma,type Usage} from '../qwen.ts'
import type {ObjectiveView} from '../objective/contract.ts'
import {shape} from '../tools/contract.ts'

type Turn={message:string,outcome:Outcome}
export type AgentJob={
  id:string,project:string,message:string,stage:Stage,until:number,started:number,
  usage:Usage,history:Turn[],sources:string[],outcome?:Outcome,error?:string,ms?:number
}
const settings={effort:'high',loop:true} as const

// Owned by the node. WebKit can sleep or reload without owning the worker.
// Only the current revision can read the thread. No model gets a release,
// provider credentials, an address book, guest mail or a write capability.
type Start=(...args:Parameters<typeof startGemma>)=>Promise<Pick<Awaited<ReturnType<typeof startGemma>>,'choose'|'close'>>
export function nodeAgent(start:Start=startGemma){
  let job:AgentJob|undefined,controller:AbortController|undefined
  let cleanup:Promise<void>|undefined,timer:NodeJS.Timeout|undefined,valid:(()=>boolean)|undefined
  function discard(){
    clearTimeout(timer)
    job=valid=undefined
    controller?.abort()
  }
  function status(){
    if(job&&(!valid?.()||Date.now()<job.started||Date.now()>=job.until))discard()
    return job
  }
  function submit(command:{kind:string,id?:string,project:string,message:string,approved:true,previous:string|null},
    view:ObjectiveView,current:()=>boolean){
    const previous=status()
    if(command.kind==='cancel'){
      shape(command,'id,kind')
      requireThat(previous&&previous.id===command.id)
      discard()
      return
    }
    shape(command,'approved,kind,message,previous,project')
    const work=view.current
    requireThat(!cleanup&&command.kind==='ask'&&command.approved===true&&current()&&
      work&&work.id===command.project&&!work.closed&&!work.grounding?.blocked&&!work.answer?.held&&
      work.plan.mode!=='reconsider'&&!work.catchUp.conflicts.length&&
      command.previous===(previous?.id??null),'Refresh this project before asking again.')
    const message=line(command.message,4800)
    requireThat(message.length<=1200&&!/[\p{C}\u2028\u2029]|<\|/u.test(message))
    const history=previous?.outcome?[...previous.history,{message:previous.message,outcome:previous.outcome}].slice(-4):previous?.history??[]
    const last=history.at(-1)
    const notes=work.pool.filter(n=>n.project===work.id&&n.state==='confirmed'&&!n.claim&&
      view.now<n.until&&view.now<(n.validUntil??Infinity)).slice(0,3)
    const context=[
      ...(work.goal===message?[]:['Project goal: '+work.goal]),
      ...(work.confirmed&&work.criterion!==work.goal?['Owner target: '+work.criterion]:[]),
      ...(work.localDraft?['Saved draft (unverified): '+work.localDraft.text]:[]),
      ...(last?['Previous message: '+last.message,'Previous suggestion (unverified): '+last.outcome.text+' '+(last.outcome.question??'')]:[])]
    const objective=privateText(context.length?[...context,'Current request: '+message].join(' · '):message)
    const knowledge=notes.map(n=>n.text)
    const started=Date.now(),until=Math.min(previous?.until??started+15*60000,view.expires??Infinity)
    requireThat(until>started)
    const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
    const item:AgentJob={id:randomUUID(),project:work.id,message,stage:'accepted',started,until,history,
      usage,sources:notes.map(n=>n.id)}
    discard()
    job=item
    valid=current
    timer=setTimeout(discard,until-started).unref()
    controller=new AbortController()
    const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(analysisMs(settings))])
    function read(){
      signal.throwIfAborted()
      requireThat(status()===item)
      return {objective,knowledge}
    }
    async function run(){
      let worker:Awaited<ReturnType<typeof start>>|undefined
      try{
        const result=await dispatch(shared({async choose(input,active){
          worker??=await start(active,usage,settings)
          read()
          return worker.choose(input,active)
        }}),read,signal,stage=>{item.stage=stage},item.id)
        read()
        item.outcome=result
      }catch{
        item.error=signal.aborted?'Local work stopped or timed out.':'Gemma could not complete this request. Check the local model or try a shorter message.'
      }finally{
        await worker?.close()
        item.ms=Date.now()-started
      }
    }
    cleanup=run().catch(()=>{item.error='Local worker stopped.'}).finally(()=>{cleanup=undefined;controller=undefined})
  }
  return {status,submit,discard,async close(){discard();await cleanup}}
}
