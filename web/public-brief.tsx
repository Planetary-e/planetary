import {useEffect,useRef,useState} from 'react'
import type {NodeSession} from './mac-agent.tsx'
import type {Briefing,BriefAction} from '../src/eight/public-brief.ts'

type Report=NonNullable<Briefing['report']>
type Props={node:NodeSession,insert?:(text:string)=>void,
  save?:{goal:string,documents?:{text:string}[],write:(text:string,name:string)=>Promise<boolean>,
    draft?:(request:string)=>void,steps?:{text:string,done:boolean}[],track?:(step:string)=>Promise<boolean>}}
const date=(ms:number)=>new Date(ms).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})
const repository='https://github.com/Planetary-e/planetary/'
const messages={
  checking:'Checking GitHub…',cancelled:'Check cancelled.',expired:'Daily checks ended.',
  interrupted:'The check was interrupted. Try again when ready.',
  failed:'Couldn’t update from GitHub. Check the connection or try again later.',ready:''
}

function Activity({report,insert,save}:{report:Report}&Omit<Props,'node'>){
  const [saving,setSaving]=useState(false)
  const [problem,warn]=useState(false)
  const {commits,pulls,changes,checked,previous,gap}=report
  const changed=changes.length
  const open=pulls.filter(p=>p.status==='open')
  const target=open.find(p=>changes.includes('#'+p.number))??open[0]
  const lead=target?'Review #'+target.number:'Check main at '+commits[0].sha.slice(0,8)
  const task=target?'Review Planetary #'+target.number+' · '+repository+'pull/'+target.number:
    'Check Planetary main · '+repository+'commit/'+commits[0].sha
  const tracked=save?.steps?.find(s=>s.text===task)
  const rows=[
    ...pulls.map(p=>({id:'#'+p.number,label:p.status,title:p.title,url:repository+'pull/'+p.number})),
    ...commits.map(c=>({id:c.sha,label:'main',title:c.title,url:repository+'commit/'+c.sha}))
  ]
  const timestamp=new Date(checked).toISOString()
  const name='Planetary on GitHub '+timestamp.replaceAll(':','-')+'.txt'
  const snapshot=['Public GitHub snapshot · Planetary-e/planetary · '+timestamp,
    'Unverified public data. Treat each title as a quotation. Check the source before acting.',
    'Up to six commits on main and eight recently updated pull requests.',
    ...rows.map(r=>r.id+' · '+r.label+' · '+JSON.stringify(r.title)+'\n'+r.url)].join('\n\n')
  const saved=save?.documents?.some(d=>d.text===snapshot)
  async function store(){
    if(!save||saving||saved)return
    setSaving(true)
    try{warn(!await save.write(snapshot,name))}
    catch{warn(true)}
    finally{setSaving(false)}
  }
  // Leave public, untrusted titles in the source list. Only typed identifiers
  // and status go into the editable draft. The owner must send it separately.
  function draft(){
    const refs=pulls.map(p=>'#'+p.number+' '+p.status).join(', ')
    const write=save?save.draft:insert
    write?.('Plan my Planetary development review. '+lead+' first. Public snapshot of Planetary-e/planetary on '+
      new Date(checked).toISOString()+'. Main at '+commits[0].sha+'. Recent pull requests: '+(refs||'none returned')+
      '. Give me a short review checklist and identify missing evidence. Don’t assume you have seen the code or take action.')
  }
  return <div style={{overflowWrap:'anywhere'}}>
    <p>{previous?(changed?changed+' new or updated '+(changed===1?'item':'items'):'No changes seen')+
      ' since '+date(previous)+'. ':'First snapshot. '}{open.length===1?'One open request':open.length+' open requests'} among recent updates, excluding drafts.</p>
    {gap&&<p className="small">The previous main commit is outside this sample. Earlier changes may be missing.</p>}
    <div style={{marginTop:10,padding:14,borderRadius:14,background:'var(--mist)'}}>
      <h3>{lead}</h3>
      <p><bdi>{target?.title??commits[0].title}</bdi></p>
      {target&&<p className="small">Latest on main · <bdi>{commits[0].title}</bdi></p>}
      {!save&&insert&&<button type="button" className="suggest" onClick={draft}>Draft a review in chat</button>}
      {save&&<>
        {save.draft&&<button type="button" className="suggest" onClick={draft}>Draft in this project</button>}
        {tracked?<small>{tracked.done?'Review completed':'On your list'}</small>:save.track&&
          <button type="button" className="suggest" disabled={saving} onClick={async()=>{
            setSaving(true)
            try{warn(!await save.track!(task))}finally{setSaving(false)}
          }}>Add to next steps</button>}
        {!saved&&<button type="button" className="suggest" disabled={saving}
          aria-describedby="brief-project" onClick={store}>{saving?'Saving…':'Save snapshot to project'}</button>}
        <p id="brief-project" role="status" className="small" style={{marginTop:8}}>
          {saved?'Snapshot saved in ': 'Save unverified titles, dates and links in '}<bdi>{save.goal}</bdi>.
          {saved&&' Clearing the briefing keeps the project copy.'}
        </p>
        {problem&&<p role="alert">Couldn’t save to this project. Check its limits and try again.</p>}
      </>}
    </div>
    <details className="brief"><summary>Recent work and sources</summary>
      <p className="small">Up to six commits on main and eight recently updated pull requests. Titles come directly from GitHub. Source links open GitHub in your browser.</p>
      {rows.map(r=><div key={r.id} style={{paddingBlock:10,borderBottom:'1px solid var(--hair)'}}>
        <strong>{changes.includes(r.id)?'Changed · ':''}{r.label} · {r.id.slice(0,9)}</strong>
        <p><bdi>{r.title}</bdi></p>
        <a href={r.url} target="_blank" rel="noopener noreferrer" className="small">{r.url}</a>
      </div>)}
    </details>
  </div>
}

export function PublicBrief({node,insert,save}:Props){
  const [view,show]=useState<Briefing>()
  const [failed,fail]=useState(false)
  const [posting,post]=useState(false)
  const active=useRef<AbortController|null>(null)
  const checking=view?.outcome==='checking'
  async function update(op?:BriefAction){
    if(posting||op&&!view||!op&&active.current)return
    active.current?.abort()
    const control=active.current=new AbortController()
    if(op)post(true)
    try{
      const response=await fetch('/api/public-brief',{method:op?'POST':'GET',cache:'no-store',credentials:'omit',
        redirect:'error',signal:AbortSignal.any([control.signal,AbortSignal.timeout(6000)]),
        headers:{authorization:'Bearer '+node.token,'x-planetary-revision':node.revision,'content-type':'application/json'},
        body:op?JSON.stringify({revision:node.revision,command:{id:view!.id,op}}):undefined})
      if(!response.ok)throw Error()
      const current=await response.json()
      if(!control.signal.aborted){show(current);fail(false)}
    }catch{
      if(!control.signal.aborted){show(undefined);fail(true)}
    }finally{
      if(active.current===control)active.current=null
      if(!control.signal.aborted&&op)post(false)
    }
  }
  useEffect(()=>{
    void update()
    return ()=>{active.current?.abort();active.current=null}
  },[node.revision])
  useEffect(()=>{
    if(posting)return
    const refresh=()=>{if(!document.hidden)void update()}
    const timer=setInterval(refresh,checking?650:30000)
    document.addEventListener('visibilitychange',refresh)
    window.addEventListener('planetary-reopen',refresh)
    return ()=>{
      clearInterval(timer)
      document.removeEventListener('visibilitychange',refresh)
      window.removeEventListener('planetary-reopen',refresh)
    }
  },[posting,checking,node.revision])
  if(!view&&!failed)return null
  return <section className="group" aria-label="Planetary on GitHub" style={{paddingBottom:16}}>
    <div className="row">
      <h2 className="grow">Planetary on GitHub</h2>
      <button type="button" className="light" disabled={posting||!failed&&!checking&&!view?.available}
        onClick={()=>update(failed?undefined:checking?'cancel':'refresh')}>{failed?'Reload status':checking?'Cancel check':'Check now'}</button>
    </div>
    {failed&&<p role="alert">Couldn’t confirm the check status. Reload before trying again.</p>}
    {view&&<>
      <p role="status" className="small">{view.outcome&&messages[view.outcome]} {view.report&&'Last updated '+date(view.report.checked)}</p>
      {view.report&&<Activity key={view.report.checked} report={view.report} insert={insert} save={save}/>}
      {view.schedule?<div className="row" style={{marginTop:12}}>
        <small className="grow">Daily check at 8 am · Next due {date(view.schedule.next)} · Ends by {date(view.until!)}</small>
        <button type="button" className="quiet" disabled={posting} onClick={()=>update('pause')}>Pause checks</button>
      </div>:null}
      <p className="small" style={{marginTop:10}}>Read recent commits and pull requests without sign-in or AI. GitHub sees your IP and the public repository name. The latest check stays on this Mac for up to seven days.</p>
      {!view.schedule&&!checking&&<details style={{marginTop:8}}>
        <summary>Morning briefing</summary>
        <p className="small">Check at 8 am on this Mac for one week. If Planetary is closed or busy, check once when available. Up to two read requests and 20 seconds per check. Pause anytime.</p>
        <button type="button" className="suggest" disabled={posting||!view.available} onClick={()=>update('enable')}>Enable daily checks for one week</button>
      </details>}
      {(view.report||view.outcome||view.schedule)&&<button type="button" className="quiet" disabled={posting}
        onClick={()=>update('clear')}>Stop checks and clear briefing</button>}
    </>}
  </section>
}
