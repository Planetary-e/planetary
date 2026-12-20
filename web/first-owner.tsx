import type { PersonalCommand,PersonalResult,StudyView } from '../src/tools/personal-advice.ts'
import type { AdviceCommand,Advice,Comparison } from '../src/tools/advice.ts'
import { OwnerTools } from './owner-tools.tsx'
import type { Command as ToolCommand, Response as ToolResponse } from '../src/tools/library.ts'
import { EvolutionRecord } from './evolution-record.tsx'
import { PreparationPanel } from './preparation.tsx'
import { MethodPanel } from './evolution.tsx'
import { ResultCard, ResultSettings } from './outcome-learning.tsx'
import { guide } from '../src/guidance.ts'
import { GuideCard, PracticeSettings, Order } from './guidance.tsx'
import { liveLearning } from '../src/evidence-learning.ts'
import { Conditions, Clarify, LearningPanel } from './evidence.tsx'
import { shortlist, type Outcome, type BriefAction, type BriefView } from '../src/project-brief.ts'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { allowance, brief, candidates, contacts, current, files, founder, invitation, readLimits, type Edit, type Portfolio, type RequestCard } from '../src/first-owner.ts'
import { reviewMethod } from '../src/learned-method.ts'
import { checkQuote } from '../src/quote.ts'
import type { Review } from '../src/owner-router.ts'
import { PlanetMark, Icon } from './art.tsx'
import './first-owner.css'

type View={personal?:StudyView,personalResult?:PersonalResult,advice?:Advice,comparison?:Comparison,comparisonFailed?:boolean,tools?:ToolResponse,outcomes?:Outcome[],link?:BriefView,revision:string,p:Portfolio,now:number,answer?:Review,shared?:RequestCard&{status:string,choice?:string,receipt:string}}
type Action=PersonalCommand|AdviceCommand|{kind:'tool',operation:ToolCommand,approved:true}|Edit|BriefAction|{kind:'ask',name:string,question:string}|{kind:'withdraw'}|{kind:'review',effort:string,reserve:number,deadline:number}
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

function QuoteFields({total,fee,reach,minimum,available}:{total:number,fee?:number,reach:number,minimum:number,available:number}){
  const [base,setBase]=useState(String(total-(fee??0)))
  const [extra,setExtra]=useState(fee===undefined?'':String(fee))
  const [capacity,setCapacity]=useState(String(reach))
  const check=base&&extra&&capacity?checkQuote({base:+base,fee:+extra,reach:+capacity},available,minimum):undefined
  return <>
    <div className="fo-fields">
      <label>Base price (€)<input type="number" min={0} max={100000} required name="base" value={base} onChange={e=>setBase(e.target.value)}/></label>
      <label>Required fees (€)<input type="number" min={0} max={100000} required name="fee" value={extra} onChange={e=>setExtra(e.target.value)}/></label>
      <label>Reach<input type="number" min={0} max={100000} required name="reach" value={capacity} onChange={e=>setCapacity(e.target.value)}/></label>
    </div>
    <small role="status">{check?'Total €'+check.total+' · '+(check.issues.join(' · ')||'Within budget and reach limits'):
      'Enter the fee separately. Use 0 only for an inclusive price or a confirmed waiver. Leave an unknown quote unconfirmed.'}</small>
  </>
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
  // A second tab may have displayed a copy before it was forgotten.
  // Send only an invalidation, never an option, token or project ID.
  const tabs=useRef<BroadcastChannel|null>(null)
  useEffect(()=>{
    const hide=()=>setView(v=>v&&({...v,tools:undefined,personal:undefined,personalResult:undefined,advice:undefined,comparison:undefined,p:{...v.p,learning:undefined,guidance:undefined,comparison:undefined,evolution:undefined,preparation:undefined},outcomes:[]}))
    const channel=tabs.current=typeof BroadcastChannel==='function'?new BroadcastChannel('project-changed'):null
    channel?.addEventListener('message',hide)
    window.addEventListener('pagehide',hide)
    return ()=>{tabs.current=null;channel?.close();window.removeEventListener('pagehide',hide)}
  },[])
  async function send(command?:Action){
    if(running.current)return
    const control=running.current=new AbortController()
    const advising=command?.kind==='advice'
    const comparisonAction=advising||command?.kind.endsWith('Advice')||command?.kind==='removeAdviceRating'||command?.kind==='undoComparison'||command?.kind==='eraseComparison'
    if(advising)setView(v=>v&&({...v,advice:undefined,comparisonFailed:false}))
    setBusy(command?.kind??'loading')
    setError('')
    try{
      const response=await fetch('/api/first',{method:command?'POST':'GET',signal:control.signal,
        credentials:'omit',cache:'no-store',redirect:'error',
        headers:{authorization:'Bearer '+token,'content-type':'application/json'},
        body:command?JSON.stringify({revision:view?.revision,index,command}):undefined})
      const data=await response.json()
      if(!response.ok)throw Error(data.error)
      if(!view&&data.link?.index!==undefined)select(data.link.index)
      if(command&&(comparisonAction||command.kind==='tool'||command.kind==='erase'||JSON.stringify(data.outcomes)!==JSON.stringify(view?.outcomes)||
        JSON.stringify(data.p.learning)!==JSON.stringify(view?.p.learning)||
        JSON.stringify(data.p.preparation)!==JSON.stringify(view?.p.preparation)||
        JSON.stringify(data.p.evolution)!==JSON.stringify(view?.p.evolution)||
        JSON.stringify(data.p.comparison)!==JSON.stringify(view?.p.comparison)||
        JSON.stringify(data.p.guidance)!==JSON.stringify(view?.p.guidance)))tabs.current?.postMessage('invalidate')
      if(!comparisonAction&&command?.kind!=='tool')setDraft('')
      setView(data)
      setStamp(Date.now())
    }catch(e){
      if(comparisonAction||command?.kind==='review'||command?.kind==='tool'){
        try{
          const latest=await fetch('/api/first',{headers:{authorization:'Bearer '+token},cache:'no-store',redirect:'error',credentials:'omit'})
          if(latest.ok){setView(await latest.json());setStamp(Date.now())}
        }catch{/* Leave the reload action available. */}
      }
      setError(control.signal.aborted?(advising?'Advice stopped.':command?.kind==='tool'?'Calculation stopped.':'Review stopped.'):e instanceof Error?e.message:'Could not open this workspace.')
    }
    finally{running.current=null;setBusy('')}
  }
  useEffect(()=>{document.title='My projects · Planetary';void send()},[])
  // Expiry and withdrawal only remove a displayed answer. Background
  // refresh cannot initiate a review or renew its display interval.
  useEffect(()=>{
    if(!view?.link?.result)return
    const hide=()=>setView(v=>v?.link?{...v,link:{...v.link,result:undefined}}:v)
    const stop=setTimeout(hide,Math.max(0,view.link.result.until-view.now))
    const timer=setInterval(async()=>{
      if(running.current)return
      try{
        const res=await fetch('/api/first',{headers:{authorization:'Bearer '+token},cache:'no-store',
          credentials:'omit',redirect:'error',signal:AbortSignal.timeout(1800)})
        const next=res.ok?await res.json():undefined
        if(next?.revision!==view.revision||!next?.link?.result)hide()
      }catch{hide()}
    },2000)
    window.addEventListener('pagehide',hide)
    return ()=>{clearTimeout(stop);clearInterval(timer);window.removeEventListener('pagehide',hide)}
  },[view?.link?.result])
  const [tick,setTick]=useState(Date.now())
  useEffect(()=>{const timer=setInterval(()=>setTick(Date.now()),1000);return ()=>clearInterval(timer)},[])
  const alert=error&&<div className="card fo-alert" role="alert">{error} <button className={secondary} onClick={()=>send()}>Reload</button></div>
  if(!view)return <main className="loading-screen">{alert||'Opening your projects…'}</main>
  const {p,shared,answer,link}=view
  const now=view.now+Math.max(0,tick-stamp)
  const assessment=current(p,index,now)
  const {project,best,ask,available,rows,valid,suggested}=assessment
  const config=guide(p,index,assessment,now)
  const learning=link?undefined:liveLearning(p,now)
  const {learning:excluded,guidance:hidden,comparison:privateTrial,evolution:privateProcedures,preparation:privatePreparation,...exportable}=p
  const locked=link?.index!==undefined&&!link.closed
  const projected=shortlist(p,index,now)
  const group=link?.result&&link.index===index&&link.result.until>now?rows[link.result.slot]:undefined
  const note=view.outcomes?.find(item=>item.index===index&&item.saved<=now&&now<item.expires)
  const keepUntil=group&&link?.result?.keepUntil
  const reserve=allowance(p,now)
  const method=reviewMethod(p.method)
  const live=shared&&shared.expires>now?shared:undefined
  const people=ask?.needs&&!ask.evidence.pending?candidates(p,ask.needs):[]
  const due=new Date(project.deadline)
  const dateInput=new Date(+due-due.getTimezoneOffset()*60000).toISOString().slice(0,10)
  const expired=now>=project.deadline
  const decision=project.decision
  const answerValid=answer&&!expired&&allowance(p,view.now)===reserve&&
    projected.slots.join()===shortlist(p,index,view.now).slots.join()
  return <div className="fo">
    <header className="site-header"><div className="header-inner">
      <span className="wordmark"><PlanetMark/>Planetary</span><span className="fo-private"><Icon name="lock" size={16}/> Local preview</span>
      <span title="Fictional technology founder in Porto" className="profile"><span className="avatar">IV</span>{founder}</span>
    </div></header>
    <main className="planetary-main">
      {alert}
      <div role="status">{(busy==='review'||busy==='tool'||busy==='advice')&&<div className="card fo-alert">Checking locally… <button className={secondary} onClick={()=>running.current?.abort()}>{busy==='advice'?'Stop advice':busy==='tool'?'Stop calculation':'Stop review'}</button></div>}</div>
      <fieldset className="interaction" disabled={!!busy}>
        <div className="fo-top">
          <div><p className="eyebrow">Alpha 3 · Fictional workspace</p><h1>{project.title}</h1></div>
          <label>My projects<select value={index} onChange={e=>{setDraft('');select(Number(e.target.value));setView({...view,answer:undefined,advice:undefined})}}>
            {p.projects.map((item,i)=><option value={i} key={i}>{item.title}</option>)}
          </select></label>
        </div>
        <p className="fo-goal">{project.goal}</p>
        <div key={index} className="fo-grid">
          <div className="fo-stack">
            {note&&<section className="card" aria-live="polite">
              <p className="eyebrow">Saved privately · All three agreed</p>
              <h2>Saved group choice · {rows[note.slot].name}</h2>
              <p>Saved {new Date(note.saved).toLocaleString()} for this project. Expires {new Date(note.expires).toLocaleString()}. This is a previous recommendation. Check current availability before acting.</p>
              <small>Separate from your decision. No messages, names of participants, AI access or export. Changing the project limits, reserve, offers or evidence clears this copy.</small>
              <button className={secondary} onClick={()=>send({kind:'forgetGroup',saved:note.saved})}>Forget group choice</button>
            </section>}
            {link&&<section className="card" aria-live="polite">
              <p className="eyebrow">Local Resonance · Test email</p>
              <h2>{group?'Group recommendation · '+group.name:'Decide together'}</h2>
              {link.closed?<p>This exercise has ended. Your private plan is still available.</p>:
                locked&&link.index!==index?<button className={secondary} onClick={()=>select(link.index!)}>Return to {p.projects[link.index!].title}</button>:
                locked?<>{group?<><p>Reach {group.reach} with €{group.euros} and {group.hours} h. {group.i===best?.i?'Your private preference works for everyone.':'This differs from your private preference. Check the trade-off before acting.'}</p>
                  <small>Shown for up to 30 seconds. No reply is saved.</small>
                  {keepUntil?<><p>Both participants allow a private copy of this choice until {new Date(keepUntil).toLocaleString()}, even after closure. No AI or export. {note?'Saving replaces your earlier copy.':''}</p>
                    <button className={primary} onClick={()=>send({kind:'keepGroup',slot:group.i,expires:keepUntil,approved:true})}>Save group choice privately</button>
                  </>:<p>Temporary view only. No new copy is authorized.</p>}</>:
                  <p>Your private plan is fixed for this review. Complete the shared goal as Alex or withdraw before editing.</p>}
                  <a className={primary} href="/">Open shared goal</a>
                  {link.ready&&!group&&<button className={secondary} onClick={()=>send({kind:'checkGroup'})}>Check group choice</button>}
                  {!link.ready&&<button className={secondary} onClick={()=>send()}>Refresh status</button>}
                  <button className="button button-danger" onClick={()=>send({kind:'endGroup'})}>Withdraw shared goal</button>
                  {note&&<small>Withdrawal ends contact. To delete the saved choice, use Forget group choice.</small>}</>:
                projected.labels.length<2?<p>You need two verified options within the limits to make a joint choice.</p>:
                <><p>Review exactly what Lee and Sam could see. You will be called Alex. Only the question and labels can go to both people. The shortlist may reveal what fits your constraints.</p>
                  <div className="fo-row"><strong>{projected.goal}</strong>
                    {projected.labels.map((label,i)=><p key={i}>{'ABC'[i]} · {label}</p>)}</div>
                  <p>Keep notes, costs and your preferred option private. Saving here sends nothing. You authorize each later step separately.</p>
                  <button className={primary} onClick={()=>send({kind:'prepare',goal:projected.goal,labels:projected.labels,checked:true})}>I support these options · Save privately</button>
                </>}
            </section>}
            <fieldset disabled={locked} className="interaction fo-stack">
            {!link&&<ResultCard config={config} send={send} p={p} index={index} view={assessment}/>}
            {!link&&<GuideCard config={config} send={send} view={assessment} index={index}/>}
            {ask&&config.question&&<>
              {!link&&<Order config={config} send={send} skill="clarification"/>}
              {!link&&config.evolved&&<small>Using your private procedure · {config.evolved.why}</small>}
              <Clarify slot={ask.i} item={config.question.item} name={ask.name} question={config.question.question} send={send}/>
            </>}
            <section className="card fo-pick" aria-live="polite">
              <p className="eyebrow">{valid?decision?.outcome?'Outcome recorded':'Your decision':'Best verified option'} · {expired?'Past due':'Due '+date(project.deadline)}</p>
              <h2>{best?.name??'No option fits yet'}</h2>
              {best?<p>Reach <strong>{best.reach}</strong> with €{best.euros} and {best.hours} h. You keep €{available-best.euros} and {project.hours-best.hours} h free{reserve?' after your reserve':''}.</p>
                :<p>Check the evidence and adjust your limits before deciding.</p>}
              {decision?<><p>{valid?decision.next:'Previous decision needs review.'} {valid&&decision.outcome}</p>
                {valid&&!decision.outcome&&<form onSubmit={e=>{
                  const f=fields(e)
                  const result=f('completion')
                  void send({kind:'evaluate',outcome:f('outcome'),...(result?{completed:result==='yes'}:{})})
                }}>
                  <label>What worked or fell short?<input required name="outcome" maxLength={160}/></label>
                  {config.trying&&config.comparison?.version===1&&<label>Did you reach the objective using this approach?
                    <select name="completion" defaultValue="">
                      <option value="">Skip comparison and keep only my note</option>
                      {(config.comparison?.skill!=='clarification'||!!config.comparison.pending?.checks)&&<>
                        <option value="yes">Yes, completed</option>
                        <option value="no">No, fell short</option>
                      </>}
                    </select>
                  </label>}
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
              <small>{link?'Private plan · No purchase or booking.':'Private planning only. Nothing booked, spent or sent.'}</small>
            </section>
            <section className="card">
              <details className="fo-source"><summary>Read the fictional project file</summary>
                {files[index].map(note=><p key={note}>{note}</p>)}
              </details>
              <h2>Compare options</h2><p>Most people reached within €{available} and {project.hours} h.{!!project.minimum&&' Minimum reach '+project.minimum+'.'} Lower cost breaks a tie. Unverified claims stay out.</p>
              {rows.map(o=><div key={o.i} className="fo-row">
                <div><strong>{o.name}</strong><span>€{o.euros}{!!o.fee&&' including €'+o.fee+' fee'} · {o.hours} h · {o.reach} people</span></div>
                <p>{o.source}</p><small>{[...o.issues,...(o.pending&&!o.issues.length?[o.evidence.pending?'Review private conditions':'Check '+o.needs]:[])].join(' · ')||'Verified in this scenario'}</small>
                <Conditions learning={learning} key={index+'-'+view.revision} slot={o.i} items={o.checks} send={send} now={now}/>
                <details><summary>Replace with a verified offer</summary>
                  {o.checks&&<p>Replacing this offer clears its private checks. Review the new requirements before choosing it.</p>}
                  <form key={view.revision} onSubmit={e=>{const f=fields(e);void send({kind:'quote',slot:o.i,name:f('name'),base:+f('base'),fee:+f('fee'),hours:+f('hours'),reach:+f('reach'),source:f('source')})}}>
                    <label>Alternative<input required name="name" maxLength={60}/></label>
                    <QuoteFields total={o.euros} fee={o.fee} reach={o.reach} minimum={project.minimum??0} available={available}/>
                    <Amount label="Hours" name="hours" value={o.hours} max={2000}/>
                    <label>What verified this? Use fictional evidence only.<input required name="source" maxLength={120}/></label>
                    <button className={secondary}>Confirm offer and reopen</button>
                  </form>
                </details>
              </div>)}
            </section>
            </fieldset>
            {!link&&<section className="card">
              <h2>One missing fact</h2>
              {live&&live.index!==index?<button className={secondary} onClick={()=>{setDraft('');select(live.index);setView({...view,answer:undefined})}}>Return to the temporary check for {p.projects[live.index].title}</button>:live?<div role="status"><p>{live.name} · {p.projects[live.index].title} · {live.status}</p>
                <p>{live.choice?'With this check, choose '+live.choice+'. Your private plan stays separate.':'Keep the private plan.'}</p>
                <p>Simulated receipt · {live.receipt}</p>
                <small>Temporary until {new Date(live.expires).toLocaleTimeString()} or the next edit. No reply is saved.</small>
                <button className={secondary} onClick={()=>send({kind:'withdraw'})}>Withdraw and clear</button>
              </div>:ask?.evidence.question?<p>Resolve private conditions before considering outside help.</p>:ask?<><p>{ask.name} could reach {ask.reach}. The simulator shares only the question below with a fictional contact. No email leaves this computer. Each contact permits one question per scenario.</p>
                {people.length?<>{people.map(c=>{
                  const card=invitation(p,index,now,c.name)
                  return <div key={c.name} className="fo-row"><strong>{c.name} · {c.skill}</strong><p>{c.history}. Open to one email question.</p>
                    <p>{card.question}</p><button className={primary} onClick={()=>send({kind:'ask',name:c.name,question:card.question})}>Simulate asking {c.name}</button>
                    <button className={secondary} onClick={()=>send({kind:'exclude',name:c.name})}>Exclude {c.name}</button></div>
                })}</>:<p>No current, opted-in contact available.</p>}</>:<p>No outside check would improve this shortlist.</p>}
              <details><summary>Review {contacts.length} fictional contacts</summary>{contacts.map(c=><p key={c.name}>{c.name} · {c.skill} · {c.history}{p.disabled.includes(c.name)?' · unavailable':''}</p>)}</details>
            </section>}
          </div>
          <aside className="fo-stack"><fieldset className="interaction fo-stack" disabled={locked}>
            <section className="card"><h2>What changed?</h2>
              <p>Edit the fictional project. The comparison always maximizes reach.</p>
              <label>Describe new limits<input value={draft} maxLength={100} onChange={e=>setDraft(e.target.value)} placeholder="I have €550 and 7 hours"/></label>
              {draft&&<small role="status">{parsed?'Check the amounts below before updating.':'Try “I have €550 and 7 hours” or edit the fields below.'}</small>}
              <form key={view.revision} onSubmit={e=>{
                const f=fields(e)
                void send({kind:'revise',goal:f('goal').replace(/\s+/g,' '),euros:+f('euros'),hours:+f('hours'),minimum:+f('minimum'),deadline:f('deadline')===dateInput?project.deadline:Date.parse(f('deadline')+'T23:59:59')})
              }}>
                <label>What do you want to achieve?<textarea name="goal" maxLength={240} required defaultValue={project.goal}/></label>
                <div className="fo-fields" key={JSON.stringify(parsed)}><Amount label="Budget (€)" name="euros" value={parsed?.euros??project.euros}/><Amount label="Hours" name="hours" value={parsed?.hours??project.hours} max={2000}/></div>
                <Amount label="Minimum reach" name="minimum" value={project.minimum??0}/>
                <label>Decision date<input type="date" name="deadline" required defaultValue={dateInput}/></label>
                <button className={secondary}>Update and reopen</button>
              </form>
              <small>Changes close temporary checks and reopen the decision.</small>
            </section>
            {!link&&view.tools&&<OwnerTools panel={{personal:view.personal,personalResult:view.personalResult,advice:view.advice,comparison:view.comparison,comparisonFailed:view.comparisonFailed,now,submit:send}} data={view.tools} now={now} save={download} send={operation=>send({kind:'tool',operation,approved:true})}/>}
            {!link&&<PreparationPanel key={view.revision} p={p} index={index} now={now} send={send}/>}
            {!link&&<MethodPanel p={p} now={now} send={send}/>}
            {!link&&<ResultSettings config={config} send={send} projects={p.projects}/>}
            {!link&&<PracticeSettings config={config} send={send}/>}
            {!link&&<LearningPanel learning={learning} send={send}/>}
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
              {!link&&<details><summary>Get a local second opinion</summary>
                <p>Gemma 4 E4B · one offline call on a configured Apple silicon Mac. Only eligible option letters, total costs and reach. Your budget, names and notes stay out. The app checks the answer before showing it. No provider fee.</p>
                <form onSubmit={e=>send({kind:'review',reserve,deadline:project.deadline,effort:fields(e)('effort')})}>
                  <label>Thinking allowance<select name="effort"><option value="off">Off · 192 output tokens</option><option value="medium">Medium · 448 output tokens</option><option value="high">High · 960 output tokens</option></select></label>
                  <button disabled={expired||!best} className={secondary}>Review once</button>
                </form>
                {answerValid&&<p role="status">{answer.choice===null?'The model disagreed with the verified ranking. Check the offers.':(rows[answer.choice]?.name??'No choice')+' · agrees with rules'} · {answer.input} in / {answer.output} out · {answer.ms} ms</p>}
              </details>}
              {!link&&<EvolutionRecord/>}
              <details><summary>Review the first-step method</summary>
                <p>Version {method.version} · {suggested}</p>
                <p>Generated from {method.training} fictional examples. On twelve new cases it scored 10, the original 9 and a simpler prerequisite-first checklist 11. Changes advice only.</p>
                <strong>Original</strong>{method.baseline.map(rule=><p key={rule}>{rule}</p>)}
                <strong>Generated</strong>{method.rules.map(rule=><p key={rule}>{rule}</p>)}
                {method.canAdopt&&<button className={secondary} onClick={()=>send({kind:'adopt'})}>Try generated method</button>}
                {method.active&&<button className={secondary} onClick={()=>send({kind:'restore'})}>Restore original</button>}
              </details>
              <details><summary>Export or erase workspace</summary>
                <p>Local encrypted storage. The key is on the same device. Downloads are unencrypted. Owner data includes private checks. Learning patterns, guidance trials, comparisons, procedure trials, preparation rules, calculator feedback, tools, routines and saved group choices are excluded. Use fictional information only.</p>
                <button className={secondary} onClick={()=>download('fictional-owner.json',JSON.stringify({version:p.projects.some(project=>project.offers.some(o=>o.checks))?2:1,p:exportable},null,2))}>Export owner data</button>
                <button className="button button-danger" onClick={()=>{if(confirm('Replace all saved changes and decisions with the original fictional data?'))void send({kind:'erase'})}}>Erase changes</button>
              </details>
            </section>
          </fieldset></aside>
        </div>
      </fieldset>
    </main>
  </div>
}
