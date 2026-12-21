import { createContext,useContext,useEffect,useState } from 'react'
import type { ObjectiveAction,ObjectiveView } from '../src/objective/contract.ts'
import { assessTask,memoryChoice,previewTasks,profiles } from '../src/objective/task-map.ts'
import { preflight,type Preview } from '../src/objective/preflight.ts'

const advice={
  write:'Read the original words for a refusal or a change of mind before saving.',
  read:'Check who and when each record refers to. A missing fact may look like an answer.',
  review:'Compare each claim with the sources yourself, including anything left out.',
  fit:'Check every condition with the offer. A match never gives consent to contact someone.'
}

function assess(p:Preview,v:ObjectiveView,flags:string[]=[]){
  const profile=p.kind==='write'||p.kind==='read'?memoryChoice(v.resources):v.resources.dependency
  return {...preflight(p,profile,flags),profile}
}

// Bind feedback to the approved call, even when one-use switches reset after
// submission. Only compare plain three-record reads with other plain reads.
export function receipt(a:ObjectiveAction|undefined,v:ObjectiveView){
  const w=v.current
  if(!w||!a)return
  let p:Preview
  switch(a.kind){
    case 'proposeClaim':
      if(!v.proposal||a.project!==w.id)return
      p={kind:'write',...a.input}
      break
    case 'lookup':
      if(!v.finding||v.finding.quick||a.project!==w.id||a.labels||a.topics||a.verify||a.context.length!==3||
        a.ids.some(id=>!w.pool.some(n=>n.id===id&&!n.claim)))return
      p={kind:'read',question:a.question,records:a.context}
      break
    case 'inspect':
      if(v.review?.result.kind!=='artifact')return
      p={kind:'review',goal:a.question??w.goal,criterion:w.criterion,deliverable:a.deliverable,notes:a.context}
      break
    case 'fit':
      if(v.review?.result.kind!=='fit')return
      p={kind:'fit',role:a.role,skill:a.skill}
      break
    default:return
  }
  return assess(p,v).bucket
}

type Flag={bucket:string,until:number}
export function usePreflight(){
  const [recent,remember]=useState<Flag>()
  const [flags,update]=useState<Flag[]>([])
  const first=Math.min(recent?.until??Infinity,...flags.map(f=>f.until))
  useEffect(()=>{
    if(!Number.isFinite(first))return
    const timer=setTimeout(()=>{
      const now=Date.now()
      update(old=>old.filter(f=>f.until>now))
      remember(old=>old&&old.until>now?old:undefined)
    },Math.max(1,first-Date.now()))
    return ()=>clearTimeout(timer)
  },[first])
  function complete(a:ObjectiveAction|undefined,v?:ObjectiveView){
    const bucket=v&&receipt(a,v)
    remember(bucket?{bucket,until:Date.now()+300000}:undefined)
    if(!bucket)update([])
  }
  function toggle(bucket:string){
    const now=Date.now()
    update(old=>old.some(f=>f.bucket===bucket)?old.filter(f=>f.bucket!==bucket):
      bucket===recent?.bucket&&recent.until>now?[...old,{bucket,until:now+300000}]:old)
  }
  return {last:recent?.bucket,flags:flags.filter(f=>f.until>Date.now()).map(f=>f.bucket),toggle,complete,clear:()=>update([])}
}
export const PreflightContext=createContext<ReturnType<typeof usePreflight>|undefined>(undefined)

export function Preflight({view,preview,matched,variant=false}:{
  view:ObjectiveView,preview:Preview,matched:boolean,variant?:boolean
}){
  const session=useContext(PreflightContext)
  const {signal,bucket,profile,reported,measured}=assess(preview,view,variant?[]:session?.flags)
  if(profile==='rules')return null
  const {evidence,score,requirement}=assessTask(previewTasks[preview.kind],view.resources)
  return <div className="ob-tint">
    {reported&&<strong>You flagged a similar mistake. Check this yourself first.</strong>}
    {signal==='stakes'&&<p>{!reported&&'Check this yourself first. '}The wording suggests a decision with consequences.</p>}
    {signal==='qualification'&&<p>Look for an exception or a changed condition.</p>}
    {signal==='links'&&<p>No single record stands out by wording.</p>}
    {(!measured||variant)&&<p>This setup has no matching result in the latest comparison.</p>}
    <small>{profiles[profile]} · {advice[preview.kind]}</small>
    {!variant&&evidence&&score!==undefined&&<details>
      <summary>How did this setting do?</summary>
      <p>{score} of {evidence.total} fictional examples passed. This does not predict whether the current suggestion is correct.</p>
      <small>{requirement}</small>
      <p>Serious mistakes of this kind · {evidence.danger?.[profile]}</p>
    </details>}
    {session&&!variant&&(reported||matched&&session.last===bucket)&&<>
      <button type="button" className="button button-secondary" onClick={()=>session.toggle(bucket)}>
        {reported?'Undo warning':'Flag a mistake'}
      </button>
      <small>Warn me on similar checks in this tab for up to five minutes. Only the task, setting and type of wording are kept. Other workspace changes clear warnings.</small>
    </>}
  </div>
}

export function ResetWarnings(){
  const session=useContext(PreflightContext)
  return session?.flags.length?<button className="button button-secondary" type="button" onClick={session.clear}>
    Clear temporary warnings ({session.flags.length})
  </button>:null
}
