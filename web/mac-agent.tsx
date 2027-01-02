import {computer} from './desktop.ts'
import {planSteps} from '../src/eight/project-plan.ts'
import {isHandoff} from '../src/eight/mac-roles.ts'
import {WorkResult} from './mac-result.tsx'
import {Review} from './eight.tsx'
import type {Approval,ChatSend} from '../src/eight/assistant.ts'
import {useEffect,useRef,useState} from 'react'
import type {AgentJob} from '../src/eight/node-agent.ts'
import {draftBytes,type ObjectiveAction} from '../src/objective/contract.ts'
import {SymbolIcon} from './mac-art.tsx'

export type NodeSession={changes?:boolean,daily?:boolean,revision:string,token:string,enabled:boolean,job?:AgentJob,expires?:number}
const stages={accepted:'Starting…',intake:'Reading your message…',judgment:'Checking what’s needed…',
  draft:'Preparing a draft…',review:'Checking the draft…',revision:'Revising the draft…',tool:'Calculating…'}

export function useNodeAgent(node?:NodeSession){
  const [snapshot,show]=useState<{revision:string,agentModel?:string,job?:AgentJob,thread?:import('../src/eight/mac-roles.ts').ProjectTurn[],error?:string}>()
  const generation=useRef(0)
  const [posting,post]=useState(false)
  const latest=snapshot&&snapshot.revision===node?.revision?snapshot:node
  const job=latest?.job
  const sideBusy=!!job?.aside&&job.aside.ms===undefined
  const working=!!job&&job.ms===undefined
  const running=working||sideBusy
  const canTalk=working&&job.canTalk&&!job.waiting&&!job.searchOffer&&(job.subscription||job.talkerMs!==undefined)&&!sideBusy
  // Loading a verified model can take seconds. Never send keystrokes or
  // change a job while preparing it. The node rechecks the local policy.
  function prepare(){
    if(!node?.enabled||running||posting)return
    void fetch('/api/agent',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
      signal:AbortSignal.timeout(5000),headers:{authorization:'Bearer '+node.token,'content-type':'application/json'},
      body:JSON.stringify({revision:node.revision,expires:node.expires??null,command:{kind:'prepare'}})
    }).catch(()=>{})
  }
  async function update(command?:{kind:string,project?:string,message?:string,[key:string]:unknown}){
    if(!node||posting)return false
    const {revision,token,expires}=node
    const id=++generation.current
    if(command)post(true)
    const headers={authorization:'Bearer '+token,'x-planetary-revision':revision,'content-type':'application/json'}
    async function read(write?:typeof command){
      const response=await fetch('/api/agent',{method:write?'POST':'GET',cache:'no-store',credentials:'omit',
        redirect:'error',signal:AbortSignal.timeout(6000),headers,
        body:write?JSON.stringify({revision,expires:expires??null,command:write}):undefined})
      if(!response.ok)return undefined
      return response.json()
    }
    try{
      let data
      try{data=await read(command)}
      catch{
        // A dropped acknowledgement can hide a successful send. Check once
        // using the same revision. Do not replay a possibly billable request.
        if(command?.kind!=='ask'||id!==generation.current)throw Error()
        data=await read()
        if(!data?.job||data.job.id===job?.id||data.job.project!==command.project||
           data.job.message!==command.message)throw Error()
      }
      if(!data)throw Error()
      if(id!==generation.current)return false
      show({revision,agentModel:data.agentModel,job:data.job,thread:data.thread})
      return true
    }catch{
      if(id===generation.current)show({revision,job:command?job:undefined,
        error:command?.kind==='ask'?'Couldn’t confirm delivery. Check the conversation before sending again.':'Couldn’t update the conversation.'})
      return false
    }finally{if(command)post(false)}
  }
  useEffect(()=>{
    if(!job)return
    const refresh=()=>{if(!document.hidden)void update()}
    const poll=running&&!posting?setInterval(refresh,(!job.primary&&job.talkerMs===undefined)||sideBusy?170:650):undefined
    const expire=()=>{
      if(Date.now()<job.until)return
      generation.current++
      show(current=>({revision:node!.revision,agentModel:current?.agentModel,thread:current?.thread}))
      if(running)void update()
    }
    const timer=setTimeout(expire,Math.max(0,job.until-Date.now()))
    const visibility=()=>{expire();if(Date.now()<job.until)refresh()}
    const reopen=()=>{expire();if(Date.now()<job.until)void update()}
    window.addEventListener('planetary-reopen',reopen)
    document.addEventListener('visibilitychange',visibility)
    return ()=>{clearInterval(poll);clearTimeout(timer);window.removeEventListener('planetary-reopen',reopen);document.removeEventListener('visibilitychange',visibility)}
  },[node?.revision,job?.id,job?.until,job?.talkerMs,job?.primary,sideBusy,running,posting])
  return {job,prepare,reset:()=>{generation.current++;show(undefined)},agentModel:latest&&'agentModel' in latest?latest.agentModel:undefined,thread:latest&&'thread' in latest?latest.thread:undefined,running:running||posting,canTalk:canTalk&&!posting,
    talk:(message:string,chat?:ChatSend)=>update({kind:'aside',approved:true,id:job?.id,message,...(chat?{chat}:{})}),
    redirect:(chat:ChatSend)=>update({kind:'redirect',id:job?.id,chat}),error:latest&&'error' in latest?latest.error:undefined,
    ask:(project:string,message:string,chat?:ChatSend)=>update({kind:'ask',chat,approved:true,project,message,previous:job?.id??null}),
    search:(approved:boolean)=>update({kind:'search',id:job?.id,ticket:job?.searchOffer?.ticket,approved}),
    approve:(approval:Approval)=>update({kind:'release',id:job?.id,approval}),
    dismiss:()=>update({kind:'cancel',id:job?.id})}
}

type Props={job:AgentJob,search:(approved:boolean)=>void,plan:()=>void,approve:(a:Approval)=>void,hasDraft:boolean,goal:string,dismiss:()=>void,edit:(v:string)=>void,
  people:()=>void,act:(a:ObjectiveAction)=>void}
export function AgentThread({job,search,plan,approve,hasDraft,goal,dismiss,edit,people,act}:Props){
  const {usage,outcome,ms}=job
  const [saving,setSaving]=useState(false)
  const [more,setMore]=useState(false)
  const [draft,setDraft]=useState('')
  const size=new TextEncoder().encode(draft.trim()).length
  const tool=outcome?.route==='tool'
  const paused=outcome&&isHandoff(outcome.route)
  return <section className="node-thread" data-agent={ms===undefined?job.stage:job.error?'failed':'complete'}>
    {job.hybrid&&!job.subscription&&job.history.map(({message,outcome},i)=><div key={i}>
      {(i>0||message!==goal)&&<div className="bubble">{message}</div>}
      <div className="answer"><div><p>{outcome.text}</p>{outcome.question&&<p>{outcome.question}</p>}</div></div>
    </div>)}
    {(!!job.history.length||goal!==job.message)&&<div className="bubble">{job.message}</div>}
    {!!job.imageCount&&<small>{job.imageCount===1?'1 image':job.imageCount+' images'} · Images aren’t saved</small>}
    <div className="answer" aria-live="polite"><div className="grow" id={'project-reply-'+job.started} tabIndex={-1}>
      {job.talker&&ms===undefined&&<p data-talker="model">{job.talker}</p>}
      {job.earlier?.map((q,i)=><div key={i}><div className="bubble">{q.message}</div><p>{q.reply}</p></div>)}
      {job.aside&&!job.aside.saved&&<><div className="bubble">{job.aside.message}</div><p>{job.aside.reply??'Reading your question…'}</p></>}
      {job.searchOffer?<section className="search-offer" aria-label="Public search">
        <strong>Look up on {job.searchOffer.catalog}?</strong>
        {job.searchOffer.queries.map(q=><p key={q} dir="auto">{q}</p>)}
        <small>Only these terms go to {job.searchOffer.catalog==='Hacker News'?'Hacker News search by Algolia':job.searchOffer.catalog}. ChatGPT will use the public results to finish this reply.</small>
        <div className="row"><button onClick={()=>search(true)}>Search and continue</button>
          <button className="quiet" onClick={()=>search(false)}>Continue without searching</button></div>
      </section>:job.waiting?<Review key={job.waiting.preview.ticket} preview={job.waiting.preview} publicOnly={job.waiting.publicOnly}
        ask={cmd=>cmd.op==='approve'?approve(cmd):dismiss()}/>:ms===undefined?<>{!job.talker&&ms===undefined&&<p data-receipt="local">{job.subscription?'I’ve got your message.':job.hybrid?`Message received on this ${computer}. I’ll ask before each external step.`:'I’ve got your message. You can close the window while I work.'}</p>}
        <p className="small" role="status" title={job.externalCalls+usage.completed+' model calls'}>{job.imageCount?'Looking at your images…':job.specialist?'Consulting a specialist · '+job.specialist.goal:job.stage==='intake'&&job.loadMs===undefined&&!job.hybrid?'Starting Local AI…':job.operation==='research'?'Checking public sources…':job.operation==='build'?'Testing the tool…':job.operation==='read'?'Checking project notes…':job.operation==='compare'?'Checking terms…':job.operation==='calculate'?'Calculating…':job.primary&&job.stage==='draft'?'Preparing the response…':stages[job.stage]}</p></>:
        <>{job.error?<><p role="alert">{job.error} No other service was used.</p>
          {job.uncheckedDraft&&<details className="brief">
            <summary>Inspect unverified draft</summary>
            <p className="small">Check this yourself before relying on it. It stays out of project history and disappears when you dismiss it or start another request.</p>
            <p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{job.uncheckedDraft}</p>
          </details>}
        </>:outcome&&<>
          <WorkResult key={job.id} work={outcome.work} text={outcome.text}>
            {!!outcome.work?.planSaved?<button onClick={plan}>View plan</button>:!paused&&(!job.hybrid||job.subscription)&&!outcome.work?.propose&&<button title="Use as plan" aria-label="Use as plan" onClick={()=>act({kind:'pinPlan',project:job.project,at:job.started})}><SymbolIcon name="plan"/>{!!planSteps(outcome.text).length&&'Save tasks'}</button>}
            {!saving&&<button aria-label="Keep in project…" title="Keep in project…" onClick={()=>{setDraft(paused&&outcome.question?[outcome.text,outcome.question].join('\n'):outcome.text);setSaving(true)}}><SymbolIcon name="book"/></button>}
            <button title="More options" aria-label="More options" aria-expanded={more} onClick={()=>setMore(!more)}><SymbolIcon name="more"/></button>
          </WorkResult>
          {outcome.question&&<p><strong>{outcome.question}</strong></p>}
          {['peer','permission'].includes(outcome.route)&&<button className="suggest" onClick={people}>Review collaboration</button>}
          {saving&&<>
            <textarea rows={4} aria-label="Review draft" value={draft} onChange={e=>setDraft(e.target.value)}/>
            <button className="suggest" disabled={!draft.trim()||size>draftBytes} onClick={()=>act({kind:'keepLocalDraft',project:job.project,
              text:draft.trim(),approved:true})}>{hasDraft?'Replace project draft':'Save project draft'}</button>
            <button className="quiet" disabled={!draft.trim()||draft.trim().length>200} onClick={()=>act({kind:'addTask',text:draft.trim().replace(/\s+/gu,' ')})}>Add as task</button>
            <small>{size>draftBytes?'Shorten this draft to save. ':null}Saved privately for up to 7 days. Used on your next local request.</small>
          </>}
        </>}
        {(more||job.error||!outcome)&&<>
          <button className="quiet" onClick={()=>edit(job.message)}>Edit request</button>
          <button className="quiet" onClick={dismiss}>{job.hybrid&&!job.subscription?'Clear chat':'Hide details'}</button>
        </>}
        {more&&outcome&&
          <details className="brief response-info"><summary>{tool?'Calculator':job.subscription?'ChatGPT':job.hybrid?'Custom':`On this ${computer}`} · {Math.round(ms/1000)}s</summary>
            {(!job.hybrid||job.subscription)&&<p>Saved in this project on your {computer}.</p>}
            {job.primary&&!tool&&<p>{paused?'Waiting for your decision.':outcome.work?.actions.includes('reviewed')?'Checked in a separate review.':'Answered directly.'}</p>}
            {job.strategy&&!tool&&<p>{outcome.route==='talk'?'Answered in the first step, without a separate review.':paused?'Waiting for a decision.':outcome.work?.actions.includes('reviewed')?'Checked in a separate review.':'Passed to the work loop.'}</p>}
            {job.effort==='short'&&<p>{outcome.route==='talk'?'Quick reply using just this message. No separate review.':'The quick reply was deferred for more work.'}</p>}
            {job.effort==='correction'&&<p>A recent correction brought back review for similar requests.</p>}
            {job.effort==='discovery'&&<p>Repeated work was passed on for review and possible reuse.</p>}
            {outcome.evidence&&<p>{outcome.evidence}</p>}
            {job.talkerMs!==undefined&&<p className="small">Talker · {(job.talkerMs/1000).toFixed(1)}s{job.loadMs!==undefined&&' · Total model loading across roles · '+(job.loadMs/1000).toFixed(1)+'s'}</p>}
            {job.externalCalls>0&&!job.subscription&&<small>Elapsed times include waiting for your approval.</small>}
            {job.steps&&<p className="small">{Object.entries(job.steps).map(([name,value])=>name+' '+(value/1000).toFixed(1)+'s').join(' · ')}</p>}
            {Object.entries(job.models).map(([role,model])=><p className="small" key={role}>{role} · {model}</p>)}
            <small>{job.externalCalls} external {job.externalCalls===1?'call':'calls'}{job.checks?' + '+job.checks+' model checks':''} · {usage.completed} local calls · Local usage · {usage.promptTokens} input and {usage.completionTokens} output tokens · {job.sources.length} project notes</small>
          </details>
        }
        {job.error?<p className="small">No result saved.</p>:job.hybrid&&!job.subscription&&
          <p className="small">Temporary · Approved requests may have reached their provider.</p>}</>}
    </div></div>
  </section>
}
