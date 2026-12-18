import {useEffect,useRef,useState} from 'react'
import {Action,expiration} from './shared.tsx'
import type {Lesson} from '../src/experience.ts'
import type {Organizer,ChannelView} from '../src/contracts.ts'

type Session={peer:string,scope:string,revision:number,view:Organizer,channel:ChannelView}
const prefix='Reviewed coverage for '

export function Coverage({row,token}:{row:Session,token:string}){
  const w=row.view.work,c=row.channel
  const allowed=w?.mutual&&w.decision==='accepted'&&!w.closed&&w.expires>Date.now()&&
    c.stage==='active'&&c.verified&&!c.unavailable&&!c.paused&&!c.pending&&!c.closing&&!c.queued
  const [busy,setBusy]=useState(false)
  const [saved,setSaved]=useState(false)
  const [status,setStatus]=useState('')
  const [past,setPast]=useState<Lesson[]>()
  const [counts,setCounts]=useState<{current:number,total:number,expires:number}>()
  const controller=useRef<AbortController|null>(null)
  useEffect(()=>{
    // This component is also remounted on any workspace revision change.
    if(!allowed)setCounts(undefined)
    return ()=>controller.current?.abort()
  },[allowed])
  useEffect(()=>{
    const end=Math.min(counts?.expires??Infinity,...(past??[]).map(v=>v.expires))
    if(!Number.isFinite(end))return
    const timer=setTimeout(()=>{setCounts(undefined);setPast(undefined)},Math.max(0,end-Date.now()))
    return ()=>clearTimeout(timer)
  },[counts,past])
  async function local(command:{action:string,[key:string]:unknown}){
    if(controller.current)return
    const control=controller.current=new AbortController()
    setBusy(true);setStatus('');setCounts(undefined);setPast(undefined)
    try{
      const response=await fetch('/api/memory',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
        signal:AbortSignal.any([control.signal,AbortSignal.timeout(15000)]),
        headers:{authorization:'Bearer '+token,'Planetary-Peer':row.peer,'content-type':'application/json'},
        body:JSON.stringify({scope:row.scope,revision:row.revision,command})})
      const data=await response.json()
      if(control.signal.aborted)return
      if(!response.ok||data.peer!==row.peer||data.scope!==row.scope)throw Error('Check this workspace and current permissions.')
      if(command.action==='coverage'){
        if(data.expires>Date.now())setCounts(data)
      }else if(command.action==='learnLesson'){
        setStatus('Saved privately for 24 hours.');setSaved(true)
      }else setPast(data.versions.filter((v:Lesson)=>v.type==='relationship'&&v.text.startsWith(prefix)&&v.expires>Date.now()))
    }catch{setStatus('Unable to confirm this action. Check the connection and saved notes.')}
    finally{controller.current=null;setBusy(false)}
  }
  return <details onToggle={e=>{
    if(!e.currentTarget.open){controller.current?.abort();setPast(undefined);setCounts(undefined)}
  }}>
    <summary>Private source history</summary>
    {allowed&&(!w.request||w.outcome)&&!saved&&<form onSubmit={e=>{
      e.preventDefault()
      const fields=new FormData(e.currentTarget),topic=String(fields.get('topic')).trim()
      if(w.outcome)void local({action:'learnLesson',approved:true,type:'relationship',outcome:w.outcome,text:prefix+topic,
        reason:fields.get('current')==='yes'?'Provided a current source.':'No current source available.'})
      else void local({action:'coverage',approved:true,topic})
    }}>
      <p className="small">Only for this person and exact topic. Keep names and private details out of the label.</p>
      <label>Topic<input name="topic" required maxLength={80} disabled={busy} onChange={()=>setCounts(undefined)}/></label>
      {w.outcome&&<label>Did they have a current source?<select name="current" required defaultValue="">
        <option value="" disabled>Choose…</option><option value="yes">Yes</option><option value="no">No</option>
      </select></label>}
      <Action submit secondary disabled={busy}>{w.outcome?'Save this observation for 24 hours':'Check previous availability'}</Action>
      {counts&&counts.expires>Date.now()&&<p role="status">{counts.total?
        'Current source in '+counts.current+' of the last '+counts.total+' observations.':'No recent observations.'} Confirm availability again. Responsibilities change.</p>}
    </form>}
    <Action secondary disabled={busy} onClick={()=>void local({action:'history'})}>Manage saved observations</Action>
    {past?.length===0&&<p>No saved observations.</p>}
    {past?.map(v=><div key={v.id}><p>{v.withdrawn?'Withdrawn · ':v.replacedBy?'Replaced · ':''}{v.text} · {v.reason} Expires {expiration(v.expires)}</p>
      <Action danger disabled={busy} onClick={()=>void local({action:'forgetLesson',id:v.id})}>Forget observation</Action></div>)}
    {status&&<p role="status">{status}</p>}
  </details>
}
