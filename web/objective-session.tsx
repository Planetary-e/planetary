import { Connections } from './connections.tsx'
import { Seven,type RequestDraft,type DraftResult,type DraftSource } from './seven.tsx'
import type { ConnectionAction,ConnectionState } from '../src/objective/connections.ts'
import { PreflightContext,usePreflight } from './preflight.tsx'
import { Contribution } from './contribution.tsx'
import { useEffect,useRef,useState } from 'react'
import type { MailReview,ObjectiveAction,ObjectiveView } from '../src/objective/contract.ts'
import { Objectives } from './objective.tsx'

type State={connections?:ConnectionState,letter?:MailReview,paired?:boolean,view:ObjectiveView,revision:string,
  canThink?:boolean,result?:DraftResult,draftSources?:DraftSource[]}
type Action=ObjectiveAction|ConnectionAction|RequestDraft
export function ObjectiveSession({token}:{token:string|null}){
  const advice=usePreflight()
  const [state,show]=useState<State>()
  const [error,warn]=useState('')
  const [busy,setBusy]=useState(false)
  const running=useRef<AbortController|null>(null)
  const tabs=useRef<BroadcastChannel|null>(null)
  async function send(command?:Action){
    if(running.current)return
    if(command&&command.kind!=='disconnect'&&state?.connections?.mode==='workshop'&&
      !confirm('This change stops both workshop nodes and removes the team’s temporary notes and test mail. End the workshop and continue?'))return
    const control=running.current=new AbortController()
    setBusy(true)
    warn('')
    const headers={authorization:'Bearer '+token,'content-type':'application/json'}
    async function read(action?:Action){
      const managing=action?.kind==='connect'||action?.kind==='pair'||action?.kind==='disconnect'
      const reasoning=action?.kind==='think'
      const response=await fetch(reasoning?'/api/reasoning':managing?'/api/connections':'/api/objectives',{method:action?'POST':'GET',headers,credentials:'omit',
        redirect:'error',cache:'no-store',signal:action?control.signal:AbortSignal.timeout(6000),
        body:action?JSON.stringify({revision:state?.revision,expires:state?.view.expires??null,command:action}):undefined})
      const data=await response.json()
      if(!response.ok)throw Error(data.error)
      if(action)control.signal.throwIfAborted()
      if(reasoning&&document.hidden)delete data.result
      advice.complete(managing||reasoning?undefined:action,data.view)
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
    const background=()=>{
      if(document.hidden)show(current=>current?.result?{...current,result:undefined}:current)
    }
    document.addEventListener('visibilitychange',background)
    channel?.addEventListener('message',hide)
    window.addEventListener('pagehide',hide)
    void send()
    return ()=>{document.removeEventListener('visibilitychange',background);window.removeEventListener('pagehide',hide);channel?.close();running.current?.abort()}
  },[])
  useEffect(()=>{
    if(!state?.view.expires)return
    const timer=setTimeout(()=>{advice.complete(undefined);show(undefined);running.current?.abort();void send()},
      Math.min(2147483647,Math.max(1,state.view.expires-Math.max(state.view.now,Date.now()))))
    return ()=>clearTimeout(timer)
  },[state?.revision,state?.view.expires,state?.view.now])
  useEffect(()=>{
    if(!state?.result&&!state?.letter&&!state?.view.conditionCheck&&!state?.view.review&&!state?.view.proposal&&!state?.view.finding)return
    const timer=setTimeout(()=>show(current=>current===state?{...state,result:undefined,letter:undefined,view:{...state.view,conditionCheck:undefined,review:undefined,proposal:undefined,finding:undefined}}:current),5*60*1000)
    return ()=>clearTimeout(timer)
  },[state])
  useEffect(()=>{
    if(!state?.connections||(!state.result&&state.connections.mode==='off')||state.connections.mode==='contributor')return
    const control=new AbortController()
    let polling=false
    async function check(){
      if(document.hidden||polling||running.current)return
      polling=true
      try{
        const response=await fetch('/api/connections',{headers:{authorization:'Bearer '+token},
          redirect:'error',cache:'no-store',credentials:'omit',
          signal:AbortSignal.any([control.signal,AbortSignal.timeout(3000)])})
        if(!response.ok)throw Error()
        const update=await response.json()
        if(!control.signal.aborted&&!update.busy&&!running.current&&
          (update.revision!==state?.revision||update.connections.mode!==state?.connections?.mode))await send()
      }catch{
        if(!control.signal.aborted&&state?.result)show(current=>current===state?{...state,result:undefined}:current)
      }
      finally{polling=false}
    }
    const timer=setInterval(check,1500)
    document.addEventListener('visibilitychange',check)
    return ()=>{clearInterval(timer);control.abort();document.removeEventListener('visibilitychange',check)}
  },[state])
  if(!state)return <main className="loading-screen">{error?<div role="alert">{error} <button type="button" onClick={()=>location.reload()}>Reload</button></div>:'Opening your objectives…'}</main>
  return <PreflightContext.Provider value={advice}><Objectives letter={state.letter} dismiss={()=>show({...state,letter:undefined})} view={state.view} send={send} busy={busy} cancel={()=>running.current?.abort()} error={error}
    connections={state.connections&&state.view.current&&<>
      {state.canThink&&<Seven key={state.revision} sources={state.draftSources} work={state.view.current} expires={state.view.expires} result={state.result} send={send}
        dismiss={()=>show({...state,result:undefined})}/>}
      <Connections key={state.connections.mode} state={state.connections} work={state.view.current} send={send}/>
    </>}
    consultation={state.paired&&<Contribution key={state.revision} token={token} workspace={state.revision} tasks={state.view.current?.tasks}/>}
    classic={()=>location.assign('/first-owner')}/></PreflightContext.Provider>
}
