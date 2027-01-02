import { MacWorkspace } from './mac-workspace.tsx'
import {Welcome} from './eight.tsx'
import type {Assistance,AssistAction,Reply} from '../src/eight/assistant.ts'
import { Connections } from './connections.tsx'
import { Seven,type RequestDraft,type DraftResult,type DraftSource } from './seven.tsx'
import type { ConnectionAction,ConnectionState } from '../src/objective/connections.ts'
import { PreflightContext,usePreflight } from './preflight.tsx'
import { Contribution } from './contribution.tsx'
import { useEffect,useRef,useState } from 'react'
import type { MailReview,ObjectiveAction,ObjectiveView } from '../src/objective/contract.ts'
import { Recovery,type RecoveryAction,type RecoveryState } from './owner-recovery.tsx'
import { Objectives } from './objective.tsx'

type State=RecoveryState&{node?:Pick<import('./mac-agent.tsx').NodeSession,'job'|'enabled'|'changes'>&{daily?:boolean},eight?:Assistance,reply?:Reply,notice?:string,connections?:ConnectionState,letter?:MailReview,paired?:boolean,view:ObjectiveView,revision:string,
  canThink?:boolean,result?:DraftResult,draftSources?:DraftSource[]}
type Action=AssistAction|RecoveryAction|ObjectiveAction|ConnectionAction|RequestDraft
export function ObjectiveSession({token}:{token:string|null}){
  const advice=usePreflight()
  const [state,show]=useState<State>()
  const [error,warn]=useState('')
  const [busy,setBusy]=useState(false)
  const running=useRef<AbortController|null>(null)
  const hidden=useRef(0)
  const tabs=useRef<BroadcastChannel|null>(null)
  const proof=useRef<{revision:string,challenge:string}|null>(null)
  function discard(){
    hidden.current++
    const prior=proof.current
    proof.current=null
    if(!prior)return
    // A disconnected tab cannot guarantee delivery. Server expiry still applies.
    void fetch('/api/reasoning',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',keepalive:true,
      headers:{authorization:'Bearer '+token,'content-type':'application/json'},
      body:JSON.stringify({revision:prior.revision,command:{kind:'discardDraft',challenge:prior.challenge}})}).catch(()=>{})
  }
  const mac=(window as Window & {webkit?:{messageHandlers?:{planetarySignIn?:{postMessage:(url:string)=>void}}}}).webkit?.messageHandlers?.planetarySignIn
  async function send(command?:Action){
    if(running.current)return
    if(command&&command.kind!=='disconnect'&&state?.connections?.mode==='workshop'&&
      !confirm('This change stops both workshop nodes and removes the team’s temporary notes and test mail. End the workshop and continue?'))return
    // Reserve the tab inside the click event. Safari may block a window
    // created after awaiting the node's one-time authorization URL.
    const connecting=command?.kind==='assist'&&command.request.op==='connect'
    let tab:Window|null=null
    // The Mac app opens only the provider handoff in the system browser.
    if(connecting&&!mac){
      try{
        tab=window.open('about:blank','_blank')
        if(tab){
          tab.opener=null
          // Clear the new tab's initial same-origin session copy before navigation.
          tab.sessionStorage.removeItem('planetary.first-owner')
          tab.document.title='Connecting to ChatGPT'
          tab.document.body.textContent='Opening OpenAI sign-in…'
        }
      }catch{tab?.close();tab=null}
    }
    const control=running.current=new AbortController()
    setBusy(true)
    warn('')
    const headers={authorization:'Bearer '+token,'content-type':'application/json'}
    async function read(action?:Action):Promise<void>{
      const assisting=action?.kind==='assist'
      const managing=action?.kind==='connect'||action?.kind==='pair'||action?.kind==='disconnect'
      const reasoning=action?.kind==='think'||action?.kind==='reread'
      const recovery=action?.kind==='createPortable'||action?.kind==='reviewBackup'||action?.kind==='createBackup'||action?.kind==='restoreBackup'||action?.kind==='revokeBackup'
      const generation=hidden.current
      const response=await fetch(assisting?'/api/assist':recovery?'/api/recovery':reasoning?'/api/reasoning':managing?'/api/connections':'/api/objectives',{method:action?'POST':'GET',headers,credentials:'omit',
        redirect:'error',cache:'no-store',signal:action?control.signal:AbortSignal.timeout(6000),
        body:action?JSON.stringify({revision:state?.revision,expires:state?.view.expires??null,command:action,
          ...(recovery&&state?.recovery?.hardware?{station:true}:{})}):undefined})
      const data=await response.json()
      if(!response.ok)throw Error(data.error)
      if(action)control.signal.throwIfAborted()
      if(action?.kind==='reviewBackup'){
        if(document.hidden||generation!==hidden.current)return
        const summary='Backup from '+new Date(data.issued).toLocaleString()+
          '\nProjects to restore: '+data.projects+' · Notes: '+data.notes
        const changes=data.edited?'\nYou edited the original after this backup. '+
          (data.progress?'Task updates through '+new Date(data.updated).toLocaleString()+' are included for earlier open projects.':'This is a fixed snapshot.')+
          ' Later notes and projects will be left behind.':''
        const report=summary+'\nMessages and replies: '+data.turns+' · Documents: '+data.documents+' · Paused tools: '+data.tools+
          (data.portable?'\nFollow-ups: '+data.followUps+' · Rules to retest: '+data.recoveredRules+' · History entries: '+data.history+
            (data.format===1?'\nEarlier format. Your original file stays unchanged.':''):'')
        if(data.portable&&data.verifyOnly){
          show(current=>current&&{...current,notice:'Backup verified. '+report+'. Your workspace is unchanged.',delivery:undefined})
          return
        }
        if(!confirm(data.portable?report+'\n\nRestore this snapshot? Later corrections and deletions are unknown. No credentials, permissions or scheduled actions will be restored. Review each tool before enabling it.':summary+changes+'\n\nRestore once and retire the original workspace? You will lose access to work left there.'))return
        if(document.hidden||generation!==hidden.current)return
        return read({...action,kind:'restoreBackup',review:data.review})
      }
      if(action?.kind==='reread'&&state?.result){
        data.result={...state.result,review:data.rereading}
        delete data.rereading
      }
      proof.current=action?.kind==='think'?{revision:data.revision,challenge:data.result.challenge}:null
      if(reasoning&&(document.hidden||generation!==hidden.current||Date.now()>=data.result.expiresAt)){
        discard()
        delete data.result
      }
      if(connecting&&action===command&&data.reply?.link){
        const url=new URL(data.reply.link)
        if(url.origin!=='https://auth.openai.com'||url.username||url.password)throw Error('Sign-in stopped. Check the provider.')
        if(mac)mac.postMessage(url.href)
        else if(tab&&!tab.closed){
          try{tab.location.replace(url.href);tab=null}catch{tab?.close();tab=null}
        }
      }
      if(document.hidden||generation!==hidden.current){
        delete data.delivery
        if(!connecting||!data.reply?.link)delete data.reply
      }
      if(assisting&&action.request.op==='status'&&data.eight?.auth.state==='pending'&&state?.reply?.link)
        data.reply={link:state.reply.link}
      if(action?.kind==='restoreBackup')data.notice=data.recovery?.portable?'Public workspace restored. Check saved tools before enabling them.':'Workspace restored. AI is off. Create a new backup when you are ready.'
      else if(action?.kind==='revokeBackup')data.notice='Backup revoked. Your work here is unchanged.'
      else if(state?.recovery?.issued&&!data.recovery?.issued&&data.recovery)
        data.notice='Your workspace changed. The previous backup is no longer valid.'
      advice.complete(assisting||managing||reasoning||recovery?undefined:action,data.view)
      show(data)
    }
    try{
      await read(command)
      if(command)tabs.current?.postMessage('changed')
      return true
    }catch(e){
      advice.complete(undefined)
      if(command){
        try{await read()}catch{show(undefined)}
      }
      warn(control.signal.aborted?'Stopped. Check the latest state before trying again.':e instanceof Error?e.message:'Reload this workspace.')
    }finally{
      tab?.close()
      running.current=null
      setBusy(false)
    }
  }
  useEffect(()=>{
    const channel=tabs.current=typeof BroadcastChannel==='undefined'?null:new BroadcastChannel('planetary-objectives')
    const hide=()=>{discard();advice.complete(undefined);running.current?.abort();show(undefined);warn('This view has changed. Reload your workspace.')}
    const background=()=>{
      if(document.hidden){
        discard()
        show(current=>current?.reply||current?.result||current?.delivery?{...current,reply:current.reply?.preview||current.reply?.link?current.reply:undefined,result:undefined,delivery:undefined}:current)
      }
    }
    document.addEventListener('visibilitychange',background)
    channel?.addEventListener('message',hide)
    window.addEventListener('pagehide',hide)
    void send()
    return ()=>{discard();document.removeEventListener('visibilitychange',background);window.removeEventListener('pagehide',hide);channel?.close();running.current?.abort()}
  },[])
  useEffect(()=>{
    if(state?.eight?.auth.state!=='pending')return
    // The sign-in tab has no opener. Read from our own node without posting
    // a status command, which would rotate the revision and invalidate reviews.
    const control=new AbortController()
    let checking=false
    async function checkSignIn(){
      if(document.hidden||checking||running.current)return
      checking=true
      try{
        const response=await fetch('/api/objectives',{headers:{authorization:'Bearer '+token},
          redirect:'error',cache:'no-store',credentials:'omit',
          signal:AbortSignal.any([control.signal,AbortSignal.timeout(3000)])})
        if(!response.ok)return
        const update:State=await response.json()
        if(control.signal.aborted||running.current||!update.eight||update.eight.auth.state==='pending')return
        show(current=>current&&current===state&&current.revision===update.revision
          ?{...current,eight:update.eight,reply:current.reply?.link?undefined:current.reply}:current)
      }catch{/* Leave the manual check and cancellation available. */}
      finally{checking=false}
    }
    const timer=setInterval(checkSignIn,2500)
    window.addEventListener('focus',checkSignIn)
    document.addEventListener('visibilitychange',checkSignIn)
    return ()=>{
      clearInterval(timer)
      control.abort()
      window.removeEventListener('focus',checkSignIn)
      document.removeEventListener('visibilitychange',checkSignIn)
    }
  },[state,token])
  useEffect(()=>{
    if(!state?.delivery)return
    const timer=setTimeout(()=>show(current=>current===state?{...current,delivery:undefined}:current),120000)
    return ()=>clearTimeout(timer)
  },[state])
  useEffect(()=>{
    if(!state?.reply)return
    const timer=setTimeout(()=>show(current=>current===state?{...current,reply:undefined}:current),120000)
    return ()=>clearTimeout(timer)
  },[state])
  useEffect(()=>{
    if(!state?.view.expires)return
    const timer=setTimeout(()=>{advice.complete(undefined);show(undefined);running.current?.abort();void send()},
      Math.min(2147483647,Math.max(1,state.view.expires-Math.max(state.view.now,Date.now()))))
    return ()=>clearTimeout(timer)
  },[state?.revision,state?.view.expires,state?.view.now])
  useEffect(()=>{
    const until=state?.result?.expiresAt
    if(!until)return
    // Checking a draft never restarts its original lifetime.
    const timer=setTimeout(()=>{
      discard()
      show(current=>current?.result?.expiresAt===until?{...current,result:undefined}:current)
    },Math.max(0,until-Date.now()))
    return ()=>clearTimeout(timer)
  },[state?.result?.expiresAt])
  useEffect(()=>{
    if(!state?.letter&&!state?.view.conditionCheck&&!state?.view.review&&!state?.view.proposal&&!state?.view.finding)return
    const timer=setTimeout(()=>show(current=>current===state?{...state,letter:undefined,view:{...state.view,conditionCheck:undefined,review:undefined,proposal:undefined,finding:undefined}}:current),5*60*1000)
    return ()=>clearTimeout(timer)
  },[state])
  useEffect(()=>{
    if(!state?.connections||(!state.result&&state.connections.mode==='off')||state.connections.mode==='contributor')return
    const control=new AbortController()
    let polling=false
    async function check(reopened=false){
      if((!reopened&&document.hidden)||polling||running.current)return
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
        if(!control.signal.aborted&&state?.result){
          discard()
          show(current=>current===state?{...state,result:undefined}:current)
        }
      }
      finally{polling=false}
    }
    const visible=()=>void check()
    const reopen=()=>void check(true)
    const timer=setInterval(visible,1500)
    document.addEventListener('visibilitychange',visible)
    window.addEventListener('planetary-reopen',reopen)
    return ()=>{
      clearInterval(timer)
      control.abort()
      window.removeEventListener('planetary-reopen',reopen)
      document.removeEventListener('visibilitychange',visible)
    }
  },[state])
  if(!state)return <main className="loading-screen">{error?<div role="alert">{error} <button type="button" onClick={()=>location.reload()}>Reload</button></div>:'Opening your objectives…'}</main>
  const desktop=!!mac||!!state.node&&!state.node.daily&&state.eight?.device.os==='win32'
  const Screen=desktop&&state.eight?MacWorkspace:Objectives
  return <PreflightContext.Provider value={advice}><Screen node={desktop&&state.node&&token?{...state.node,token,revision:state.revision,expires:state.view.expires}:undefined} info={state.eight} reply={state.reply}
    connected={!!state.connections&&state.connections.mode!=='off'}
    simulator={state.connections?.simulatorUntil&&state.view.current?
      {codes:state.connections.codes,until:state.connections.simulatorUntil,grant:state.connections.grant,agentReady:state.connections.agentReady,send}:undefined}
    clearTemporary={()=>show(current=>current&&(current.reply?.offerConversation||current.reply?.conversationReady||current.reply?.result||current.delivery||current.letter||current.reply?.message)
      ?{...current,reply:current.reply?.link?current.reply:undefined,delivery:undefined,letter:undefined}:current)}
    notice={state.notice} letter={state.letter} dismiss={()=>show({...state,letter:undefined})} view={state.view} send={send} busy={busy} cancel={()=>running.current?.abort()} error={error}
    welcome={state.eight&&<Welcome personal={desktop&&!!state.node} compact={desktop} key={state.view.current?.id} info={state.eight} reply={state.reply} work={state.view.current} send={send} connected={state.connections?.mode!=='off'}/>}
    onboarding={!!state.eight&&!state.eight.config.ready}
    connections={state.connections&&state.view.current&&<>
      {state.canThink&&<Seven key={state.revision} sources={state.draftSources} work={state.view.current} expires={state.view.expires} result={state.result} send={send}
        dismiss={()=>{discard();show({...state,result:undefined})}}/>}
      <Connections key={state.connections.mode} state={state.connections} work={state.view.current} send={send}/>
    </>}
    recovery={state.recovery&&<Recovery key={state.view.notes.map(n=>n.id).join('/')} openProjects={state.view.goals.filter(g=>!g.closed).length} notes={state.view.notes} recovery={state.recovery} delivery={state.delivery} send={send}
      connected={!!state.connections&&state.connections.mode!=='off'} dismiss={()=>show({...state,delivery:undefined})}/>}
    consultation={state.paired&&<Contribution key={state.revision} token={token} workspace={state.revision} tasks={state.view.current?.tasks}/>}
    classic={()=>location.assign('/first-owner')}/></PreflightContext.Provider>
}
