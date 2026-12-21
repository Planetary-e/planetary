import { PreflightContext,usePreflight } from './preflight.tsx'
import { Contribution } from './contribution.tsx'
import { useEffect,useRef,useState } from 'react'
import type { MailReview,ObjectiveAction,ObjectiveView } from '../src/objective/contract.ts'
import { Objectives } from './objective.tsx'

type State={letter?:MailReview,paired?:boolean,view:ObjectiveView,revision:string}
export function ObjectiveSession({token}:{token:string|null}){
  const advice=usePreflight()
  const [state,show]=useState<State>()
  const [error,warn]=useState('')
  const [busy,setBusy]=useState(false)
  const running=useRef<AbortController|null>(null)
  const tabs=useRef<BroadcastChannel|null>(null)
  async function send(command?:ObjectiveAction){
    if(running.current)return
    const control=running.current=new AbortController()
    setBusy(true)
    warn('')
    const headers={authorization:'Bearer '+token,'content-type':'application/json'}
    async function read(action?:ObjectiveAction){
      const response=await fetch('/api/objectives',{method:action?'POST':'GET',headers,credentials:'omit',
        redirect:'error',cache:'no-store',signal:action?control.signal:AbortSignal.timeout(6000),
        body:action?JSON.stringify({revision:state?.revision,expires:state?.view.expires??null,command:action}):undefined})
      const data=await response.json()
      if(!response.ok)throw Error(data.error)
      if(action)control.signal.throwIfAborted()
      advice.complete(action,data.view)
      show(data)
    }
    try{
      await read(command)
      if(command)tabs.current?.postMessage('changed')
    }catch(e){
      advice.complete(undefined)
      if(command){
        try{await read()}catch{show(undefined)}
      }
      warn(control.signal.aborted?'Stopped. Check the latest state before trying again.':e instanceof Error?e.message:'Reload this workspace.')
    }finally{
      running.current=null
      setBusy(false)
    }
  }
  useEffect(()=>{
    const channel=tabs.current=typeof BroadcastChannel==='undefined'?null:new BroadcastChannel('planetary-objectives')
    const hide=()=>{advice.complete(undefined);running.current?.abort();show(undefined);warn('This view has changed. Reload your workspace.')}
    channel?.addEventListener('message',hide)
    window.addEventListener('pagehide',hide)
    void send()
    return ()=>{window.removeEventListener('pagehide',hide);channel?.close();running.current?.abort()}
  },[])
  useEffect(()=>{
    if(!state?.view.expires)return
    const timer=setTimeout(()=>{advice.complete(undefined);show(undefined);running.current?.abort();void send()},
      Math.min(2147483647,Math.max(1,state.view.expires-Math.max(state.view.now,Date.now()))))
    return ()=>clearTimeout(timer)
  },[state?.revision,state?.view.expires,state?.view.now])
  useEffect(()=>{
    if(!state?.letter&&!state?.view.conditionCheck&&!state?.view.review&&!state?.view.proposal&&!state?.view.finding)return
    const timer=setTimeout(()=>show(current=>current===state?{...state,letter:undefined,view:{...state.view,conditionCheck:undefined,review:undefined,proposal:undefined,finding:undefined}}:current),5*60*1000)
    return ()=>clearTimeout(timer)
  },[state])
  if(!state)return <main className="loading-screen">{error?<div role="alert">{error} <button type="button" onClick={()=>location.reload()}>Reload</button></div>:'Opening your objectives…'}</main>
  return <PreflightContext.Provider value={advice}><Objectives letter={state.letter} dismiss={()=>show({...state,letter:undefined})} view={state.view} send={send} busy={busy} cancel={()=>running.current?.abort()} error={error}
    consultation={state.paired&&<Contribution key={state.revision} token={token} workspace={state.revision} tasks={state.view.current?.tasks}/>}
    classic={()=>location.assign('/first-owner')}/></PreflightContext.Provider>
}
