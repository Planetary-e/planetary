import {useEffect,useRef,useState} from 'react'
import type {NodeSession} from './mac-agent.tsx'
import type {Briefing,BriefAction} from '../src/eight/public-brief.ts'
import type {WorkView} from '../src/eight/development.ts'

type Report=NonNullable<Briefing['report']>
type Props={node:NodeSession,insert?:(text:string)=>void,handingOff?:(pending:boolean)=>void,
  save?:{project:string,goal:string,documents?:{text:string}[],write:(text:string,name:string)=>Promise<boolean>,
    draft?:(request:string)=>void,steps?:{text:string,done:boolean}[],track?:(step:string)=>Promise<boolean>}}
const date=(ms:number)=>new Date(ms).toLocaleString(undefined,{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'})
const repository='https://github.com/Planetary-e/planetary/'
const messages={
  checking:'Checking GitHub…',cancelled:'Check cancelled.',expired:'Daily checks ended.',
  interrupted:'The check was interrupted. Try again when ready.',
  failed:'Couldn’t update from GitHub. Check the connection or try again later.',ready:''
}

type WorkAction={op:'handoff',project:string,request:string,ref:string}|{op:'dismiss',ticket:string}

function DeveloperNote({source}:{source:string}){
  const [text,set]=useState('Could you review one change in Planetary? '+source+
    '\n\nPlanetary helps people work together through independent personal nodes. We use Resonance for discovery and communication. https://github.com/Planetary-e/resonance'+
    '\n\nIf you have time, what’s one case where a contributor could lose control of their data? A short example or a test idea in reply is enough. No install or sign-up needed.')
  const [notice,show]=useState('')
  return <details style={{marginTop:10}}>
    <summary>Ask a developer for feedback</summary>
    <textarea aria-label="Message to a developer" style={{width:'100%',marginTop:10}} rows={8} value={text}
      onChange={event=>{set(event.target.value);show('')}}/>
    <button className="suggest" disabled={!text.trim()} onClick={async()=>{
      try{await navigator.clipboard.writeText(text);show('Copied. Nothing sent.')}
      catch{show('Select and copy the message above.') }
    }}>Copy message</button>
    <p role="status" className="small">{notice||'Public draft only. You choose whether to share it in email or WhatsApp. Keep private replies out of this workspace.'}</p>
  </details>
}

function HandoffPanel({task,elsewhere,save,change}:WorkView&Pick<Props,'save'>&{change:(a:WorkAction)=>void}){
  const [failed,warn]=useState(false)
  const [busy,wait]=useState(false)
  if(elsewhere)return <p>Another project has a local handoff. Switch back to see the report.
    <button className="quiet" onClick={()=>{if(confirm('End the other handoff and discard any unsaved report?'))change({op:'dismiss',ticket:elsewhere})}}>End handoff</button></p>
  if(!task)return null
  const source=repository+task.ref
  const name='Development report '+task.id+'.txt'
  const report=['Unverified local report · '+source,'Main at '+task.base,'Public check '+new Date(task.checked).toISOString(),
    task.request,task.result].join('\n\n')
  const saved=save?.documents?.some(d=>d.text===report)
  return <div style={{background:'var(--mist)',padding:14,borderRadius:14,marginBlock:12}}>
    <h3>{task.result?'Review the report':task.read?'Request read on this Mac':'Ready for your coding session'}</h3>
    <p>{task.request}</p><small>{source}</small>
    {task.result?<><p style={{whiteSpace:'pre-wrap'}}>{task.result}</p>
      <p className="small">Unverified text from a local program. Check the changes and tests in your coding session.</p>
      {saved?<strong>Saved in this project</strong>:save&&<button disabled={busy} className="suggest" onClick={async()=>{
        wait(true)
        try{warn(!await save.write(report,name))}catch{warn(true)}finally{wait(false)}
      }}>Save report to project</button>}
      {failed&&<p role="alert">Couldn’t save. Check the project’s document space.</p>}
    </>:<p>In your existing Codex session on this Mac, ask “Read my Planetary handoff and report back.” Use a checkout with the Planetary helper.</p>}
    <p className="small">Temporary until {date(task.until)} or quitting. Ending this handoff discards any unsaved report. Stop active coding separately in Codex.</p>
    <button disabled={busy} className="quiet" onClick={()=>change({op:'dismiss',ticket:task.id})}>End handoff</button>
  </div>
}

type Selection={selected?:string,pick:(ref?:string)=>void}

function Activity({report,insert,save,offer,selected,pick}:Selection&{report:Report,offer?:(a:WorkAction)=>void}&Omit<Props,'node'>){
  const [saving,setSaving]=useState(false)
  const [problem,warn]=useState(false)
  const {commits,pulls,changes,checked,previous,gap}=report
  const changed=changes.length
  const open=pulls.filter(p=>p.status==='open')
  const preferred=open.find(p=>changes.includes('#'+p.number))??open[0]
  const ref=selected??(preferred?'pull/'+preferred.number:'commit/'+commits[0].sha)
  const [request,writeRequest]=useState('')
  const rows=[
    ...pulls.map(p=>({id:'#'+p.number,label:p.status,title:p.title,url:repository+'pull/'+p.number})),
    ...commits.map(c=>({id:c.sha,label:'main',title:c.title,url:repository+'commit/'+c.sha}))
  ]
  // Match the full canonical ref. A refresh may move an explicit choice
  // outside the recent sample. Never redirect its actions to another change.
  const target=rows.find(r=>r.url===repository+ref)
  const short=(id:string)=>id.startsWith('#')||commits.some(c=>c.sha!==id&&c.sha.startsWith(id.slice(0,9)))?
    id:id.slice(0,9)
  const tip=target?.id===commits[0].sha
  const lead=target&&(target.label!=='main'?'Review '+target.id:
    (tip?'Check main at ':'Review commit ')+short(target.id))
  const task=target&&((target.label==='main'?'Review Planetary commit':'Review Planetary '+target.id)+' · '+target.url)
  // Previous builds named the tip differently. Its full URL still identifies
  // the same review after a newer commit moves it down the list.
  const tracked=target&&save?.steps?.find(s=>s.text===task||
    target.label==='main'&&s.text==='Check Planetary main · '+target.url)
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
    if(!target)return
    const review=target.label==='main'?'Review commit '+target.id:lead
    const refs=pulls.map(p=>'#'+p.number+' '+p.status).join(', ')
    const write=save?save.draft:insert
    write?.('Plan my Planetary development review. '+review+' first. Public snapshot of Planetary-e/planetary on '+
      new Date(checked).toISOString()+'. Main at '+commits[0].sha+'. Recent pull requests: '+(refs||'none returned')+
      '. Give me a short review checklist and identify missing evidence. Don’t assume you have seen the code or take action.')
  }
  return <div style={{overflowWrap:'anywhere'}}>
    <p>{previous?(changed?changed+' new or updated '+(changed===1?'item':'items'):'No changes seen')+
      ' since '+date(previous)+'. ':'First snapshot. '}{open.length===1?'One open request':open.length+' open requests'} among recent updates, excluding drafts.</p>
    {gap&&<p className="small">The previous main commit is outside this sample. Earlier changes may be missing.</p>}
    <label>Work on <select aria-label="Public change" style={{maxWidth:'100%'}} value={target?ref:''} onChange={e=>{pick(e.target.value);writeRequest('')}}>
      {!target&&<option value="" disabled>Choose another change</option>}
      {rows.map(r=><option key={r.id} value={r.url.slice(repository.length)}>{short(r.id)} · {r.label}</option>)}
    </select></label>
    {!target&&<p role="status">This change is no longer in the recent results. Choose another change to continue.</p>}
    {(target||save)&&<div style={{marginTop:10,padding:14,borderRadius:14,background:'var(--mist)'}}>
      {target&&<>
        <h3>{lead}</h3>
        <p><bdi>{target.title}</bdi></p>
        {!tip&&<p className="small">Latest on main · <bdi>{commits[0].title}</bdi></p>}
      </>}
      {target&&!save&&insert&&<button type="button" className="suggest" onClick={draft}>Draft a review in chat</button>}
      {save&&<>
        {target&&save.draft&&<button type="button" className="suggest" onClick={draft}>Draft in this project</button>}
        {tracked?<small>{tracked.done?'Review completed':'On your list'}</small>:task&&save.track&&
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
    </div>}
    {target&&<div style={{marginBlock:14}}>
      {save&&offer&&<details style={{marginTop:10}}>
        <summary>Continue in Codex</summary>
        <p>Use your existing Mac coding session, including from your phone. Keep Planetary open.</p>
        <input style={{width:'100%'}} aria-label="Public development request" maxLength={400} value={request}
          placeholder="What should change?" onChange={e=>writeRequest(e.target.value)}/>
        <p className="small">Programs under this Mac account can read this request, the selected public change and main commit, and return one report. Public text only. Access ends in eight hours or when you quit. No coding session starts here.</p>
        <button className="suggest" disabled={!request.trim()} onClick={()=>offer({op:'handoff',ref,request,project:save.project})}>Make available on this Mac</button>
      </details>}
      <DeveloperNote key={ref} source={target.url}/>
    </div>}
    <details className="brief"><summary>Recent work and sources</summary>
      <p className="small">Up to six commits on main and eight recently updated pull requests. Titles come directly from GitHub. Source links open GitHub in your browser.</p>
      {rows.map(r=><div key={r.id} style={{paddingBlock:10,borderBottom:'1px solid var(--hair)'}}>
        <strong>{changes.includes(r.id)?'Changed · ':''}{r.label} · {short(r.id)}</strong>
        <p><bdi>{r.title}</bdi></p>
        <a href={r.url} target="_blank" rel="noopener noreferrer" className="small">{r.url}</a>
      </div>)}
    </details>
  </div>
}

// Keep only the public selection across project saves. Recreate the
// authenticated view and its temporary forms on every workspace revision.
export function PublicBrief(props:Props){
  const [selected,pick]=useState<string>()
  return <BriefPanel key={props.node.revision} {...props} selected={selected} pick={pick}/>
}

function BriefPanel({node,insert,save,handingOff,selected,pick}:Props&Selection){
  const [view,show]=useState<Briefing&WorkView>()
  const [failed,fail]=useState(false)
  const [posting,post]=useState(false)
  const active=useRef<AbortController|null>(null)
  const checking=view?.outcome==='checking'
  async function update(op?:BriefAction|WorkAction){
    if(posting||op&&!view||!op&&active.current)return
    active.current?.abort()
    const control=active.current=new AbortController()
    if(op)post(true)
    try{
      const response=await fetch('/api/public-brief',{method:op?'POST':'GET',cache:'no-store',credentials:'omit',
        redirect:'error',signal:AbortSignal.any([control.signal,AbortSignal.timeout(6000)]),
        headers:{authorization:'Bearer '+node.token,'x-planetary-revision':node.revision,'content-type':'application/json'},
        body:op?JSON.stringify({revision:node.revision,command:typeof op==='string'?{id:view!.id,op}:
          op.op==='handoff'?{...op,id:view!.id}:op}):undefined})
      if(!response.ok)throw Error()
      const current=await response.json()
      if(!control.signal.aborted){
        handingOff?.(!!(current.task||current.elsewhere))
        if(!current.report)pick()
        show(current)
        fail(false)
      }
    }catch{
      if(!control.signal.aborted){fail(true)}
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
    const timer=setInterval(refresh,checking?650:view?.task&&!view.task.result?2500:30000)
    document.addEventListener('visibilitychange',refresh)
    window.addEventListener('planetary-reopen',refresh)
    return ()=>{
      clearInterval(timer)
      document.removeEventListener('visibilitychange',refresh)
      window.removeEventListener('planetary-reopen',refresh)
    }
  },[posting,checking,node.revision,view?.task?.id,view?.task?.result])
  if(!view&&!failed)return null
  return <section className="group" aria-label="Planetary on GitHub" style={{paddingBottom:16}}>
    <div className="row">
      <h2 className="grow">Planetary on GitHub</h2>
      <button type="button" className="light" disabled={posting||!failed&&!checking&&!view?.available}
        onClick={()=>update(failed?undefined:checking?'cancel':'refresh')}>{failed?'Reload status':checking?'Cancel check':'Check now'}</button>
    </div>
    {failed&&<p role="alert">Couldn’t confirm the request. Reload status before trying again.</p>}
    {view&&!failed&&<>
      <p role="status" className="small">{view.outcome&&messages[view.outcome]} {view.report&&'Last updated '+date(view.report.checked)}</p>
      <HandoffPanel task={view.task} elsewhere={view.elsewhere} save={save} change={update}/>
      {view.report&&<Activity key={view.report.checked} selected={selected} pick={pick} report={view.report} insert={insert} save={save}
        offer={view.task||view.elsewhere?undefined:update}/>}
      {view.schedule?<div className="row" style={{marginTop:12}}>
        <small className="grow">Daily check at 8 am · Next due {date(view.schedule.next)} · Ends by {date(view.until!)}</small>
        <button type="button" className="quiet" disabled={posting} onClick={()=>update('pause')}>Pause checks</button>
      </div>:null}
      <p className="small" style={{marginTop:10}}>GitHub sees your IP and the repo name. Results stay on this computer for up to 7 days.</p>
      {!view.schedule&&!checking&&<details style={{marginTop:8}}>
        <summary>Morning briefing</summary>
        <p className="small">Check at 8 am on this computer for one week. If Planetary is closed or busy, check once when available. Up to two read requests and 20 seconds per check. Pause anytime.</p>
        <button type="button" className="suggest" disabled={posting||!view.available} onClick={()=>update('enable')}>Enable daily checks for one week</button>
      </details>}
      {(view.report||view.outcome||view.schedule)&&<button type="button" className="quiet" disabled={posting}
        onClick={()=>{if(!(view.task||view.elsewhere)||confirm('Also end the local handoff and discard any unsaved report?'))void update('clear')}}>Stop checks and clear briefing</button>}
    </>}
  </section>
}
