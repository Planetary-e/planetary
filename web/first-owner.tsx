import { useEffect, useRef, useState, type FormEvent } from 'react'
import { allowance, brief, candidates, contacts, current, files, founder, invitation, readLimits, type Edit, type Portfolio, type RequestCard } from '../src/first-owner.ts'
import { reviewMethod } from '../src/learned-method.ts'
import type { Answer } from '../src/owner-router.ts'
import { PlanetMark, Icon } from './art.tsx'
import './first-owner.css'

type View={revision:string,p:Portfolio,now:number,answer?:Answer,shared?:RequestCard&{status:string,choice?:string,receipt:string}}
type Action=Edit|{kind:'ask',name:string,question:string}|{kind:'withdraw'}|{kind:'review',effort:string,reserve:number,deadline:number}
const primary='button button-primary',secondary='button button-secondary'
function download(name:string,text:string){
  const link=document.createElement('a')
  link.download=name
  link.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
function date(ms:number){return new Date(ms).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}
function fields(event:FormEvent<HTMLFormElement>){
  event.preventDefault()
  const data=new FormData(event.currentTarget)
  return (key:string)=>String(data.get(key)??'')
}
function Amount({label,name,value,max=100000}:{label:string,name:string,value:number,max?:number}){
  return <label>{label}<input type="number" required name={name} defaultValue={value} min={0} max={max}/></label>
}

export function FirstOwner({token}:{token:string|null}){
  const [view,setView]=useState<View>()
  const [index,select]=useState(0)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState('')
  const [draft,setDraft]=useState('')
  const parsed=readLimits(draft)
  const [stamp,setStamp]=useState(0)
  const running=useRef<AbortController|null>(null)
  async function send(command?:Action){
    if(running.current)return
    const control=running.current=new AbortController()
    setBusy(command?.kind??'loading')
    setError('')
    try{
      const response=await fetch('/api/first',{method:command?'POST':'GET',signal:control.signal,
        credentials:'omit',cache:'no-store',redirect:'error',
        headers:{authorization:'Bearer '+token,'content-type':'application/json'},
        body:command?JSON.stringify({revision:view?.revision,index,command}):undefined})
      const data=await response.json()
      if(!response.ok)throw Error(data.error)
      setDraft('')
      setView(data)
      setStamp(Date.now())
    }catch(e){
      if(command?.kind==='review'){
        try{
          const latest=await fetch('/api/first',{headers:{authorization:'Bearer '+token},cache:'no-store',redirect:'error',credentials:'omit'})
          if(latest.ok){setView(await latest.json());setStamp(Date.now())}
        }catch{/* Leave the reload action available. */}
      }
      setError(control.signal.aborted?'Review stopped.':e instanceof Error?e.message:'Could not open this workspace.')
    }
    finally{running.current=null;setBusy('')}
  }
  useEffect(()=>{document.title='My projects · Planetary';void send()},[])
  const [tick,setTick]=useState(Date.now())
  useEffect(()=>{const timer=setInterval(()=>setTick(Date.now()),1000);return ()=>clearInterval(timer)},[])
  const alert=error&&<div className="card fo-alert" role="alert">{error} <button className={secondary} onClick={()=>send()}>Reload</button></div>
  if(!view)return <main className="loading-screen">{alert||'Opening your projects…'}</main>
  const {p,shared,answer}=view
  const now=view.now+Math.max(0,tick-stamp)
  const {project,best,ask,available,rows,valid,suggested}=current(p,index,now)
  const reserve=allowance(p,now)
  const method=reviewMethod(p.method)
  const live=shared&&shared.expires>now?shared:undefined
  const people=ask?.needs?candidates(p,ask.needs):[]
  const due=new Date(project.deadline)
  const dateInput=new Date(+due-due.getTimezoneOffset()*60000).toISOString().slice(0,10)
  const expired=now>=project.deadline
  const decision=project.decision
  const answerValid=answer&&!expired&&allowance(p,view.now)===reserve
  return <div className="fo">
    <header className="site-header"><div className="header-inner">
      <span className="wordmark"><PlanetMark/>Planetary</span><span className="fo-private"><Icon name="lock" size={16}/> Local preview</span>
      <span title="Fictional technology founder in Porto" className="profile"><span className="avatar">IV</span>{founder}</span>
    </div></header>
    <main className="planetary-main">
      {alert}
      <div role="status">{busy==='review'&&<div className="card fo-alert">Checking locally… <button className={secondary} onClick={()=>running.current?.abort()}>Stop review</button></div>}</div>
      <fieldset className="interaction" disabled={!!busy}>
        <div className="fo-top">
          <div><p className="eyebrow">Alpha 3 · Fictional workspace</p><h1>{project.title}</h1></div>
          <label>My projects<select value={index} onChange={e=>{setDraft('');select(Number(e.target.value));setView({...view,answer:undefined})}}>
            {p.projects.map((item,i)=><option value={i} key={i}>{item.title}</option>)}
          </select></label>
        </div>
        <p className="fo-goal">{project.goal}</p>
        <div key={index} className="fo-grid">
          <div className="fo-stack">
            <section className="card fo-pick" aria-live="polite">
              <p className="eyebrow">{valid?decision?.outcome?'Outcome recorded':'Your decision':'Best verified option'} · {expired?'Past due':'Due '+date(project.deadline)}</p>
              <h2>{best?.name??'No option fits yet'}</h2>
              {best?<p>Reach <strong>{best.reach}</strong> with €{best.euros} and {best.hours} h. You keep €{available-best.euros} and {project.hours-best.hours} h free{reserve?' after your reserve':''}.</p>
                :<p>Check the evidence and adjust your limits before deciding.</p>}
              {decision?<><p>{valid?decision.next:'Previous decision needs review.'} {valid&&decision.outcome}</p>
                {valid&&!decision.outcome&&<form onSubmit={e=>send({kind:'evaluate',outcome:fields(e)('outcome')})}>
                  <label>What worked or fell short?<input required name="outcome" maxLength={160}/></label>
                  <button className={primary}>Record outcome</button></form>}
                <button className={secondary} onClick={()=>send({kind:'reopen'})}>Reopen decision</button></>:
                best&&<form key={best.name} onSubmit={e=>send({kind:'decide',choice:best.i,next:fields(e)('next')})}>
                  <label>My next step<input required maxLength={160} name="next" defaultValue={'Prepare a checklist for '+best.name}/></label>
                  <button className={primary}>Choose {best.name} <Icon name="arrow" size={17}/></button>
                </form>}
              <button className={secondary} onClick={()=>download('private-brief.txt',brief(p,index,now))}>Save private brief</button>
              {!!project.history?.length&&<details><summary>Previous decisions · last ten</summary>
                {project.history.map((item,i)=><p key={i}>{date(item.at)} · {item.name} · {item.next} · {item.outcome??'No outcome recorded'}</p>)}
              </details>}
              <small>Private planning only. Nothing booked, spent or sent.</small>
            </section>
            <section className="card">
              <details className="fo-source"><summary>Read the fictional project file</summary>
                {files[index].map(note=><p key={note}>{note}</p>)}
              </details>
              <h2>Compare options</h2><p>Most people reached within €{available} and {project.hours} h. Lower cost breaks a tie. Unverified claims stay out.</p>
              {rows.map(o=><div key={o.i} className="fo-row">
                <div><strong>{o.name}</strong><span>€{o.euros} · {o.hours} h · {o.reach} people</span></div>
                <p>{o.source}</p><small>{[...o.issues,...(o.pending?['Check '+o.needs]:[])].join(' · ')||'Verified in this scenario'}</small>
                <details><summary>Replace with a verified offer</summary>
                  <form key={view.revision} onSubmit={e=>{const f=fields(e);void send({kind:'offer',slot:o.i,name:f('name'),euros:+f('euros'),hours:+f('hours'),reach:+f('reach'),source:f('source')})}}>
                    <label>Alternative<input required name="name" maxLength={60}/></label>
                    <div className="fo-fields"><Amount label="Cost (€)" name="euros" value={o.euros}/><Amount label="Hours" name="hours" value={o.hours} max={2000}/><Amount label="Reach" name="reach" value={o.reach}/></div>
                    <label>What verified this? Use fictional evidence only.<input required name="source" maxLength={120}/></label>
                    <button className={secondary}>Confirm offer and reopen</button>
                  </form>
                </details>
              </div>)}
            </section>
            <section className="card">
              <h2>One missing fact</h2>
              {live&&live.index!==index?<button className={secondary} onClick={()=>{setDraft('');select(live.index);setView({...view,answer:undefined})}}>Return to the temporary check for {p.projects[live.index].title}</button>:live?<div role="status"><p>{live.name} · {p.projects[live.index].title} · {live.status}</p>
                <p>{live.choice?'With this check, choose '+live.choice+'. Your private plan stays separate.':'Keep the private plan.'}</p>
                <p>Simulated receipt · {live.receipt}</p>
                <small>Temporary until {new Date(live.expires).toLocaleTimeString()} or the next edit. No reply is saved.</small>
                <button className={secondary} onClick={()=>send({kind:'withdraw'})}>Withdraw and clear</button>
              </div>:ask?<><p>{ask.name} could reach {ask.reach}. The simulator shares only the question below with a fictional contact. No email leaves this computer. Each contact permits one question per scenario.</p>
                {people.length?<>{people.map(c=>{
                  const card=invitation(p,index,now,c.name)
                  return <div key={c.name} className="fo-row"><strong>{c.name} · {c.skill}</strong><p>{c.history}. Open to one email question.</p>
                    <p>{card.question}</p><button className={primary} onClick={()=>send({kind:'ask',name:c.name,question:card.question})}>Simulate asking {c.name}</button>
                    <button className={secondary} onClick={()=>send({kind:'exclude',name:c.name})}>Exclude {c.name}</button></div>
                })}</>:<p>No current, opted-in contact available.</p>}</>:<p>No outside check would improve this shortlist.</p>}
              <details><summary>Review {contacts.length} fictional contacts</summary>{contacts.map(c=><p key={c.name}>{c.name} · {c.skill} · {c.history}{p.disabled.includes(c.name)?' · unavailable':''}</p>)}</details>
            </section>
          </div>
          <aside className="fo-stack">
            <section className="card"><h2>What changed?</h2>
              <p>Edit the fictional project. The comparison always maximizes reach.</p>
              <label>Describe new limits<input value={draft} maxLength={100} onChange={e=>setDraft(e.target.value)} placeholder="I have €550 and 7 hours"/></label>
              {draft&&<small role="status">{parsed?'Check the amounts below before updating.':'Try “I have €550 and 7 hours” or edit the fields below.'}</small>}
              <form key={view.revision} onSubmit={e=>{
                const f=fields(e)
                void send({kind:'revise',goal:f('goal').replace(/\s+/g,' '),euros:+f('euros'),hours:+f('hours'),deadline:f('deadline')===dateInput?project.deadline:Date.parse(f('deadline')+'T23:59:59')})
              }}>
                <label>What do you want to achieve?<textarea name="goal" maxLength={240} required defaultValue={project.goal}/></label>
                <div className="fo-fields" key={JSON.stringify(parsed)}><Amount label="Budget (€)" name="euros" value={parsed?.euros??project.euros}/><Amount label="Hours" name="hours" value={parsed?.hours??project.hours} max={2000}/></div>
                <label>Decision date<input type="date" name="deadline" required defaultValue={dateInput}/></label>
                <button className={secondary}>Update and reopen</button>
              </form>
              <small>Changes close temporary checks and reopen the decision.</small>
            </section>
            <section className="card"><h2>Personal memory</h2>
              {p.reserve?<p>Confirmed by Inés on {date(p.reserve.confirmed)} · €{p.reserve.euros} {now>=p.reserve.expires?'expired':'until'} {date(p.reserve.expires)}</p>:<p>Inés keeps €100 spare for surprises, according to an old note. Unconfirmed and unused.</p>}
              <form key={view.revision} onSubmit={e=>send({kind:'reserve',euros:+fields(e)('reserve')})}>
                <Amount label="Reserve for every project (€)" name="reserve" value={p.reserve?.euros??100}/>
                <small>Changing or forgetting the reserve reopens all decisions. Expires in 30 days.</small>
                <button className={secondary}>Confirm reserve</button>
              </form>
              {p.reserve&&<button className={secondary} onClick={()=>send({kind:'forget'})}>Forget reserve</button>}
            </section>
            <section className="card"><h2>Private assistance</h2>
              <p>Rules decide eligibility · €0 in fees · no model needed.</p>
              <details><summary>Get a local second opinion</summary>
                <p>Gemma 4 E4B · one offline call on a configured Apple silicon Mac. Only numbers, option letters and verification flags. No names or notes. No provider fee.</p>
                <form onSubmit={e=>send({kind:'review',reserve,deadline:project.deadline,effort:fields(e)('effort')})}>
                  <label>Thinking allowance<select name="effort"><option value="off">Off · 192 output tokens</option><option value="medium">Medium · 448 output tokens</option><option value="high">High · 960 output tokens</option></select></label>
                  <button disabled={expired} className={secondary}>Review once</button>
                </form>
                {answerValid&&<p role="status">{rows[answer.choice]?.name??'No choice'} · {answer.choice===(best?.i??-1)?'agrees with rules':'disagrees, check the evidence'} · {answer.input} in / {answer.output} out · {answer.ms} ms</p>}
              </details>
              <details><summary>Review the first-step method</summary>
                <p>Version {method.version} · {suggested}</p>
                <p>Generated from {method.training} fictional examples. On twelve new cases it scored 10, the original 9 and a simpler prerequisite-first checklist 11. Changes advice only.</p>
                <strong>Original</strong>{method.baseline.map(rule=><p key={rule}>{rule}</p>)}
                <strong>Generated</strong>{method.rules.map(rule=><p key={rule}>{rule}</p>)}
                {method.canAdopt&&<button className={secondary} onClick={()=>send({kind:'adopt'})}>Try generated method</button>}
                {method.active&&<button className={secondary} onClick={()=>send({kind:'restore'})}>Restore original</button>}
              </details>
              <details><summary>Export or erase workspace</summary>
                <p>Local encrypted storage. The key is on the same device. Downloads are unencrypted. Use fictional information only.</p>
                <button className={secondary} onClick={()=>download('fictional-owner.json',JSON.stringify({version:1,p},null,2))}>Export owner data</button>
                <button className="button button-danger" onClick={()=>{if(confirm('Replace all saved changes and decisions with the original fictional data?'))void send({kind:'erase'})}}>Erase changes</button>
              </details>
            </section>
          </aside>
        </div>
      </fieldset>
    </main>
  </div>
}
