import {requireThat,hour} from '../policy.ts'
import {records} from '../tools/record-view.ts'
import {digest} from '../tools/runner.ts'
import {candidate,correction,identity,type Change,type UpdateChannel} from './conversation-update.ts'
import {fingerprint, type Shelf} from './sheets.ts'
import {slots,modify,propose,type Instance,type SoftwareBook} from './software.ts'
import {hybrid,type Assignments,type ProjectTurn} from './mac-roles.ts'

export type AssistAction={kind:'watch'|'unwatch'|'ignoreUpdate'|'applyUpdate',id:string}
export type AssistView={eligible:string[],cloud:boolean,id?:string,pending?:Change&{message:string}}
type Pending={change:Change,source:string,at:number,state:string}
type Watch={control:AbortController,timer:NodeJS.Timeout,id:string,project:string,route:string,pending?:Pending}

// Session state never enters the ledger. Only an owner-approved edit does.
export function recordAssist(changed:()=>void){
  let watch:Watch|undefined
  function stop(){
    const prior=watch
    if(!prior)return
    watch=undefined
    clearTimeout(prior.timer)
    prior.control.abort()
    changed()
  }
  function inspect(project:string|undefined,roles:Assignments|undefined,book:SoftwareBook|undefined,thread:ProjectTurn[],time:number){
    const cloud=!!roles&&hybrid(roles)
    const route=roles&&(cloud?roles.reviewer:'local')
    const eligible=slots(book).flatMap(({active:a})=>{
      if(!a||!roles||!route||a.disabled||a.origin||a.until<=time||a.program.runtime!=='records-1'||
        !identity(a.program.fields)||a.fingerprint!==digest(a.program))return []
      const source=thread.find(t=>fingerprint(t)===a.source)
      if(!source||time<source.at||time>=source.at+168*hour)return []
      if(cloud?source.source!=='chatgpt'||source.route!==route||!Object.values(roles).every(r=>r===route):
        source.source!=='local')return []
      return [a]
    })
    if(watch&&(watch.project!==project||route!==watch.route||!eligible.some(a=>a.id===watch!.id)))stop()
    const active=eligible.find(a=>a.id===watch?.id)
    const view:AssistView={eligible:eligible.map(a=>a.id),cloud,id:watch?.id}
    if(watch?.pending&&active){
      const last=thread.at(-1),p=watch.pending
      if(!last||fingerprint(last)!==p.source||digest(active)!==p.state||time<p.at||time>=p.at+168*hour){
        delete watch.pending
        changed()
      }else view.pending={...structuredClone(p.change),message:last.message}
    }
    return {view,active,route}
  }
  function listen(project:string,id:string,route:string,lifetime:number){
    requireThat(!watch&&lifetime>0&&lifetime<=168*hour)
    watch={project,id,route,control:new AbortController(),timer:setTimeout(stop,lifetime).unref()}
    changed()
  }
  function channel(project:string,route:string,live:()=>Instance|undefined){
    const session=watch
    if(!session||session.project!==project||session.route!==route)return
    let response:string|undefined
    const initial=live()
    if(!initial||session!==watch)return
    const initialState=digest(initial)
    const valid=()=>{
      const active=live()
      return session===watch&&active&&active.id===initial.id&&digest(active)===initialState?active:undefined
    }
    const updates:UpdateChannel={signal:session.control.signal,fields:()=>valid()?.program.fields,receive:text=>{response=text}}
    return {updates,finish(turn:ProjectTurn){
      if(!response||!turn.work?.actions.includes('reviewed')||
        (route==='local'?turn.source!=='local':turn.source!=='chatgpt'||turn.route!==route))return
      const active=valid()
      if(!active)return
      const change=candidate(active,turn.message,response)
      if(!change)return
      session.pending={change,source:fingerprint(turn),at:turn.at,state:digest(active)}
      changed()
    }}
  }
  function ignore(){
    requireThat(watch?.pending)
    delete watch.pending
    changed()
  }
  async function apply(prior:Shelf,project:string,id:string,time:number){
    const p=watch?.pending
    requireThat(watch?.id===id&&watch.project===project&&p&&time>=p.at&&time<p.at+168*hour)
    const old=slots(prior.software).find(s=>s.active?.id===id)?.active
    requireThat(old&&!old.disabled&&digest(old)===p.state&&old.until>time)
    const {index,input}=p.change
    const {next}=await modify(prior,project,index===undefined?{kind:'run',id,input}:{kind:'edit',id,index,input})
    const updated=slots(next?.software).find(s=>s.active?.id===id)?.active
    requireThat(updated&&next?.software)
    const rows=records(updated.program,updated.result!.state)
    const sources=updated.rowSources??=rows.map(()=>[])
    const at=index??rows.length-1
    requireThat(sources.length===rows.length)
    sources[at]=[...new Set([...sources[at],p.source])]
    updated.until=Math.min(updated.until,p.at+168*hour)
    if(!next.software.offer&&!next.offer){
      const before=index===undefined?undefined:records(old.program,old.result!.state)[index]
      const tool=await correction(updated,p.change,before)
      if(tool){
        const revised=propose(next,project,p.source,time,tool,updated.until)
        revised.software!.offer!.repairOf=digest(updated)
        return revised
      }
    }
    return next
  }
  return {inspect,channel,listen,apply,ignore,stop}
}
