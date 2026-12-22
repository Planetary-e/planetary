import {useEffect,useRef,useState} from 'react'
import type {AgentJob} from '../src/eight/node-agent.ts'
import type {ObjectiveAction} from '../src/objective/contract.ts'
import {Mark} from './mac-art.tsx'

export type NodeSession={revision:string,token:string,enabled:boolean,job?:AgentJob,expires?:number}
const stages={accepted:'Starting…',intake:'Reading your message…',judgment:'Checking what’s needed…',
  draft:'Preparing a draft…',review:'Checking the draft…',revision:'Revising the draft…',tool:'Calculating…'}

export function useNodeAgent(node?:NodeSession){
  const [snapshot,show]=useState<{revision:string,job?:AgentJob,error?:string}>()
  const generation=useRef(0)
  const [posting,post]=useState(false)
  const latest=snapshot&&snapshot.revision===node?.revision?snapshot:node
  const job=latest?.job
  const running=!!job&&job.ms===undefined
  async function update(command?:object){
    if(!node||posting)return false
    const {revision,token,expires}=node
    const id=++generation.current
    if(command)post(true)
    try{
      const response=await fetch('/api/agent',{method:command?'POST':'GET',cache:'no-store',credentials:'omit',
        redirect:'error',signal:AbortSignal.timeout(6000),
        headers:{authorization:'Bearer '+token,'x-planetary-revision':revision,'content-type':'application/json'},
        body:command?JSON.stringify({revision,expires:expires??null,command}):undefined})
      if(!response.ok)throw Error()
      const data=await response.json()
      if(id!==generation.current)return false
      show({revision,job:data.job})
      return true
    }catch{
      if(id===generation.current)show({revision,job:command?job:undefined,error:'Couldn’t confirm the node’s state. Refresh before trying again.'})
      return false
    }finally{if(command)post(false)}
  }
  useEffect(()=>{
    if(!job)return
    const refresh=()=>{if(!document.hidden)void update()}
    const poll=running&&!posting?setInterval(refresh,1100):undefined
    const expire=()=>{if(Date.now()>=job.until){generation.current++;show({revision:node!.revision})}}
    const timer=setTimeout(expire,Math.max(0,job.until-Date.now()))
    const visibility=()=>{expire();if(Date.now()<job.until)refresh()}
    document.addEventListener('visibilitychange',visibility)
    return ()=>{clearInterval(poll);clearTimeout(timer);document.removeEventListener('visibilitychange',visibility)}
  },[node?.revision,job?.id,running,posting])
  return {job,running:running||posting,error:latest&&'error' in latest?latest.error:undefined,
    ask:(project:string,message:string)=>update({kind:'ask',approved:true,project,message,previous:job?.id??null}),
    dismiss:()=>update({kind:'cancel',id:job?.id})}
}

type Props={job:AgentJob,hasDraft:boolean,goal:string,dismiss:()=>void,edit:(v:string)=>void,
  people:()=>void,act:(a:ObjectiveAction)=>void}
export function AgentThread({job,hasDraft,goal,dismiss,edit,people,act}:Props){
  const {usage,outcome,ms}=job
  const [saving,setSaving]=useState(false)
  const [draft,setDraft]=useState('')
  const tool=outcome?.route==='tool'
  return <section className="node-thread" data-agent={ms===undefined?job.stage:job.error?'failed':'complete'}>
    {job.history.map(({message,outcome},i)=><div key={i}>
      {(i>0||message!==goal)&&<div className="bubble">{message}</div>}
      <div className="answer"><Mark/><div><p>{outcome.text}</p>{outcome.question&&<p>{outcome.question}</p>}</div></div>
    </div>)}
    {(!!job.history.length||goal!==job.message)&&<div className="bubble">{job.message}</div>}
    <div className="answer" aria-live="polite"><Mark/><div className="grow">
      {ms===undefined?<><p role="status">{stages[job.stage]}</p><button className="suggest" onClick={dismiss}>Stop</button></>:
        <>{job.error?<p role="alert">{job.error} No other provider was tried.</p>:outcome&&<>
          <p className="temporary">{outcome.text}</p>
          {outcome.question&&<p><strong>{outcome.question}</strong></p>}
          <details className="brief"><summary>{tool?'Calculator':'Gemma · On this Mac'} · {Math.round(ms/1000)}s</summary>
            {outcome.evidence&&<p>{outcome.evidence}</p>}
            <small>{usage.completed} model calls · {usage.promptTokens} input and {usage.completionTokens} output tokens · {job.sources.length} project notes</small>
          </details>
          {['peer','permission'].includes(outcome.route)&&<button className="suggest" onClick={people}>Review collaboration</button>}
          {!saving?<button className="suggest" onClick={()=>{setDraft(outcome.text);setSaving(true)}}>Keep in project…</button>:<>
            <textarea rows={4} aria-label="Review draft" value={draft} onChange={e=>setDraft(e.target.value)}/>
            <button className="suggest" disabled={!draft.trim()||draft.trim().length>650} onClick={()=>act({kind:'keepLocalDraft',project:job.project,
              text:draft.trim().replace(/\s+/gu,' '),approved:true})}>{hasDraft?'Replace project draft':'Save project draft'}</button>
            <button className="quiet" disabled={!draft.trim()||draft.trim().length>200} onClick={()=>act({kind:'addTask',text:draft.trim().replace(/\s+/gu,' ')})}>Add as task</button>
            <small>{draft.trim().length}/650 · Saved privately for up to 7 days. Used on your next local request.</small>
          </>}
        </>}
        <button className="quiet" onClick={()=>edit(job.message)}>Edit request</button>
        <button className="quiet" onClick={dismiss}>Clear chat</button>
        <p className="small">Temporary · Project changes clear this chat. No external actions taken.</p></>}
    </div></div>
  </section>
}
