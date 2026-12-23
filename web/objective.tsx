import { reviewRequest } from '../src/objective/relationships.ts'
import { ResetWarnings } from './preflight.tsx'
import { Deliverable,Fit } from './objective-review.tsx'
import { CatchUp,Guest,Intelligence,Preferences } from './personal.tsx'
import { Dependency,Procedure,SuggestedTask } from './objective-adaptation.tsx'
import { useEffect, useState } from 'react'
import { reminders, type Note, type ObjectiveAction, type ObjectiveView } from '../src/objective/contract.ts'
import { Icon, PlanetMark } from './art.tsx'
import './objective.css'

type Send = (action:ObjectiveAction)=>void
type Work = NonNullable<ObjectiveView['current']>
export type ObjectiveProps = {welcome?:React.ReactNode,onboarding?:boolean,notice?:string,recovery?:React.ReactNode,letter?:import('../src/objective/contract.ts').MailReview,dismiss:()=>void,connections?:React.ReactNode,consultation?:React.ReactNode,view:ObjectiveView,send:Send,busy:boolean,cancel:()=>void,error:string,classic:()=>void}
const primary='button button-primary'
const secondary='button button-secondary'
const danger='button button-danger'
const date=(time:number)=>new Date(time).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})
const short=(text:string)=>text.length>54?text.slice(0,53)+'…':text
const singleLine=(text:string)=>text.replace(/\s*\r?\n\s*/g,' ').trim()

function ProjectTitle({goal}:{goal:string}){
  const [full,expand]=useState(false)
  const fragment=goal.match(/^.{36,105}?[.!?](?= |$)/u)?.[0]??goal.slice(0,100).replace(/ +[^ ]*$/,'')+'…'
  if(goal.length<=125)return <h1>{goal}</h1>
  return <div><h1 aria-label={goal}>{full?goal:fragment}</h1>
    <button className={secondary} aria-expanded={full} onClick={()=>expand(!full)}>
      {full?'Show short title':'Read full objective'}
    </button>
  </div>
}

function Start({send}:{send:Send}){
  const [goal,write]=useState('')
  const [criterion,edit]=useState('')
  return <section className="card ob-start">
    <p className="eyebrow">New objective</p>
    <h1><label htmlFor="ob-goal">What would you like to accomplish?</label></h1>
    <p>Describe what matters to you. You can start on your own and bring others in later.</p>
    <form onSubmit={e=>{
      e.preventDefault()
      send({kind:'new',goal:singleLine(goal),criterion:singleLine(criterion)})
    }}>
      <textarea id="ob-goal" autoComplete="off" spellCheck={false} rows={5} maxLength={600} required value={goal}
        placeholder="Write an objective in your own words. Include any limits on time or money."
        onChange={e=>write(e.target.value)}/>
      <div className="ob-line"><small>Fictional details only</small><small>{goal.length} / 600</small></div>
      <label htmlFor="ob-criterion">How will you know it worked?</label>
      <input id="ob-criterion" value={criterion} maxLength={200} autoComplete="off" spellCheck={false}
        onChange={e=>edit(e.target.value)} placeholder="Optional · You can decide later"/>
      <div className="actions">
        <button className={primary} disabled={!goal.trim()}>Start objective <Icon name="arrow" size={17}/></button>
        <small>First draft runs on this device without AI.</small>
      </div>
    </form>
  </section>
}

export function Notes({notes,forget,headings,removeHeading}:{notes:Note[],forget?:(id:string)=>void,
  headings?:Record<string,string>,removeHeading?:(id:string)=>void}){
  return <ul className="ob-list">{notes.map(n=><li key={n.id}>
    <strong className={'ob-tag ob-'+n.state}>{n.claim&&n.state==='confirmed'?'owner reviewed':n.state}</strong>
    {headings?.[n.id]&&<><small>Private heading · {headings[n.id]}</small>
      {removeHeading&&<button type="button" className={secondary} onClick={()=>{
        if(confirm('Forget this heading and keep the original note?'))removeHeading(n.id)
      }}>Forget heading</button>}</>}
    <p>{n.text}</p>
    <small>{n.claim?(n.claim.use==='inspect'?'Inspection only · ':'Reviewed statement · '):n.category&&n.category+' · '}{n.project&&'Project only · '}{n.source}{n.validUntil&&' · Current until '+date(n.validUntil)}{Number.isFinite(n.until)&&n.until>0&&n.until<8640000000000000?' · Delete '+date(n.until):''}</small>
    {forget&&<button type="button" className={secondary} aria-label={'Forget note · '+short(n.text)} onClick={()=>{if(confirm('Forget this note? Any AI draft using it may be removed.'))forget(n.id)}}>Forget note</button>}
  </li>)}</ul>
}

export function Memory({view,send}:{view:ObjectiveView,send:Send}){
  return <details className="card">
    <summary>Private memory</summary>
    <p>A quick note counts as a confirmed fact across all projects for 30 days. Use “Tell me what changed” for temporary, uncertain or project-only information. You can also correct records under “Tell me what changed”.</p>
    <form key={view.notes.length} onSubmit={e=>{
      e.preventDefault()
      send({kind:'addNote',text:String(new FormData(e.currentTarget).get('note')).trim()})
    }}>
      <label>New private note<input required autoComplete="off" spellCheck={false} maxLength={200}
        name="note" pattern=".*\S.*"/></label>
      <button className={secondary}>Save note</button>
    </form>
    {view.roleNotes.length>0&&<>
      <h3>Work I observed</h3>
      <p>These observations only change the order of offers for the same role. Correcting a result keeps its original expiry.</p>
      {view.roleNotes.map(n=><div className="ob-tint" key={n.project+n.id}>
        <strong>{n.name} · {n.role} · {n.result==='delivered'?'Delivered':'Fell short'}</strong>
        <small>{view.goals.find(g=>g.id===n.project)?.goal} · Until {date(n.until)}</small>
        <button className={secondary} onClick={()=>send({kind:'roleOutcome',approved:true,id:n.id,project:n.project,
          result:n.result==='delivered'?'failed':'delivered'})}>Correct to {n.result==='delivered'?'fell short':'delivered'}</button>
        <button className={secondary} onClick={()=>send({kind:'roleOutcome',approved:true,id:n.id,project:n.project,result:'forget'})}>Forget outcome</button>
      </div>)}
    </>}
    {view.relationships.length>0&&<>
      <h3>Preferred contacts</h3>
      <ul className="ob-list">{view.relationships.map(r=><li key={r.id}>
        <strong>{r.name}</strong>
        <small>Until {date(r.until)}</small>
        <button className={secondary} onClick={()=>send({kind:'forgetContact',id:r.id})}>Forget {r.name}</button>
      </li>)}</ul>
    </>}
    <Notes notes={view.notes} headings={view.headings} removeHeading={id=>send({kind:'forgetHeading',id})} forget={id=>send({kind:'forgetNote',id})}/>
  </details>
}

export function Learning({view,send}:{view:ObjectiveView,send:Send}){
  const s=view.learning
  const c=s?.candidate
  return <details className="card">
    <summary>Learn from outcomes</summary>
    <p>Planetary can learn which checks you prefer to do first. Only new objectives started after you opt in count.</p>
    <small>For seven days, keep the situation signals, check order and result for up to 24 objectives here. No messages or names enter learning. You approve each change to future suggestions.</small>
    {!s?<button className={secondary} onClick={()=>send({kind:'start',approved:true,delivery:true})}>Enable learning for 7 days</button>:<>
      <p>{s.delivery?'The order depends on whether someone else is needed. Unclear cases are skipped.':'This earlier version uses directory matches. Forget it to start a new study.'}</p>
      <p><strong>{s.stopped?'Stopped':'Learning'} · {s.count} of 24 outcomes</strong></p>
      <small>Clears {date(s.until)}</small>
      {s.lastFailure&&<p role="status">Version {s.lastFailure.version} {s.lastFailure.active?'rolled back':'discarded before approval'} after a conflicting result.</p>}
      {!s.stopped&&<>
        {c?<div className="ob-tint">
          <strong>Version {c.version} · {c.active?'In use':c.ready?'Ready for review':'Testing privately'}</strong>
          <p>Use when {c.when}.</p>
          <ol>{c.order.map(check=><li key={check}>{reminders[check]}</li>)}</ol>
          <small>Based on {c.trained} examples. Later outcomes checked · {c.checks}. Compared with the usual order · {c.gains} gains and {c.losses} losses.</small>
          {c.ready&&!c.active&&<button className={primary} onClick={()=>send({kind:'learn',action:{kind:'approve',version:c.version,approved:true}})}>Use version {c.version}</button>}
        </div>:<p>Repeat a useful change on two successful objectives. A later outcome tests the new order before you can approve it.</p>}
        {s.count>0&&<button className={secondary} onClick={()=>send({kind:'learn',action:{kind:'undo'}})}>Undo last example</button>}
        <button className={secondary} onClick={()=>send({kind:'learn',action:{kind:'stop'}})}>Stop learning</button>
      </>}
      <button className={danger} onClick={()=>send({kind:'forgetLearning'})}>Forget learning</button>
    </>}
  </details>
}

function Criterion({work,send}:{work:Work,send:Send}){
  const [text,edit]=useState(work.criterion||work.plan.criterion)
  const changed=singleLine(text)!==work.criterion
  if(work.closed||!work.canChange)return <>
    <p><strong>Success criterion</strong> · {work.criterion}</p>
    {!work.closed&&<small>Start a new objective to change the criterion after asking someone.</small>}
  </>
  return <form onSubmit={e=>{e.preventDefault();send({kind:'confirm',criterion:singleLine(text)})}}>
    <label htmlFor="ob-target">Success criterion</label>
    <textarea id="ob-target" rows={2} maxLength={200} required autoComplete="off" spellCheck={false}
      value={text} onChange={e=>edit(e.target.value)}/>
    <div className="actions">
      {work.confirmed&&!changed?<strong className="ob-ok"><Icon name="check" size={17}/> Confirmed by you</strong>:
        <button className={primary} disabled={!text.trim()}>Confirm criterion</button>}
      {changed&&<small>Changing this replaces the proposed tasks.</small>}
    </div>
  </form>
}

export function Strategy({work,send}:{work:Work,send:Send}){
  const {usage,plan}=work
  return <section className="card">
    <p className="eyebrow">{work.example?'Private example · Check before use':usage?work.previousEngine+' draft':'Local draft · No AI'}</p>
    <h2>{{clarify:'One question first',investigate:'What to investigate',reconsider:'Reconsider the objective',proceed:'A way forward'}[plan.mode]}</h2>
    {!!work.grounding?.warnings.length&&<div className="ob-tint" role="alert">
      <strong>{work.grounding.blocked?'Draft on hold':'Check the evidence'}</strong>
      {work.grounding.warnings.map(w=><p key={w}>{w}</p>)}
      {work.evidence.filter(n=>work.grounding?.sources.includes(n.id)).map(n=><p key={n.id}>{n.source} · {n.text}</p>)}
      {work.grounding.blocked&&<p>Restore the local outline or ask for another draft before taking action.</p>}
    </div>}
    {work.example&&plan.mode==='proceed'?<blockquote>{plan.strategy}</blockquote>:<p>{plan.strategy}</p>}
    {!work.closed&&!work.grounding?.blocked&&plan.mode!=='reconsider'&&<div className="ob-tint"><strong>First check</strong><p>{work.next[0]}</p></div>}
    {plan.gap&&<p><strong>Still needed</strong> · {plan.gap}</p>}
    {plan.question&&<blockquote>{plan.question}</blockquote>}
    {usage&&<small>{usage.calls} local {usage.calls===1?'call':'calls'} · {usage.input} input and {usage.output} output tokens · {(usage.ms/1000).toFixed(1)} seconds. AI can invent details or miss alternatives. Check the sources.</small>}
    {usage&&!work.closed&&<button className={secondary} onClick={()=>{
      if(confirm('Restore the local outline and reset task completion? Your own tasks and contribution records will stay.'))send({kind:'discardDraft'})
    }}>Restore local outline</button>}
    {work.calculations.length>0&&<div className="ob-inset">
      <strong>Independent checks</strong>
      {work.calculations.map(text=><p key={text}>{text}</p>)}
    </div>}
    <Criterion work={work} send={send} key={JSON.stringify([work.criterion,plan.criterion,work.confirmed])}/>
    {!work.closed&&work.canReason&&<details className="ob-inset">
      <summary>Review local AI input</summary>
      <p>Ask {work.draftEngine} to replace this draft on this device. One local call, up to 120 seconds and {work.draftLimit} generated tokens including thinking. No cloud fallback or payment. AI can invent details or miss alternatives.</p>
      {work.dependency.owner&&<p><strong>Your decision</strong> · {work.dependency.owner==='solo'?'Independent work':work.dependency.owner==='outside'?'A contribution is needed':'Undecided'}</p>}
      <p><strong>Objective</strong> · {work.goal}</p>
      <p><strong>Criterion</strong> · {work.criterion||'None specified'}</p>
      {work.context.length>0?<ul>{work.context.map((text,i)=><li key={i}>{text}</li>)}</ul>:<small>No additional context.</small>}
      <p>Choose a plan with tasks or ask for a private first example you can try. Each choice replaces the current draft. Nothing is sent.</p>
      <div className="actions">
        <button className={secondary} onClick={()=>send({kind:'reason',approved:true,context:work.context})}>Ask {work.draftEngine} once</button>
        <button className={secondary} onClick={()=>send({kind:'example',approved:true,context:work.context})}>Draft an example</button>
      </div>
    </details>}
  </section>
}

export function Tasks({work,send}:{work:Work,send:Send}){
  const done=work.tasks.filter(item=>item.done).length
  return <section className="card">
    <div className="ob-line"><h2>Tasks</h2><strong>{done} / {work.tasks.length} done</strong></div>
    <progress aria-label="Task progress" value={done} max={work.tasks.length||1}/>
    <ul className="ob-list">{work.tasks.map((task,at)=><li key={at}>
      <label className="ob-task"><input type="checkbox" checked={task.done} disabled={!!work.closed||work.grounding?.blocked||work.plan.mode==='reconsider'}
        onChange={e=>send({kind:'task',at,done:e.target.checked})}/><span>{task.text}</span></label>
    </li>)}</ul>
    {!work.closed&&!work.grounding?.blocked&&work.plan.mode!=='reconsider'&&<form key={work.tasks.length} onSubmit={e=>{
      e.preventDefault()
      send({kind:'addTask',text:String(new FormData(e.currentTarget).get('task')).trim()})
    }}>
      <label>New task<input name="task" required maxLength={200} pattern=".*\S.*" autoComplete="off" spellCheck={false}/></label>
      <button className={secondary}>Add task</button>
    </form>}
  </section>
}

export function Checks({work,send}:{work:Work,send:Send}){
  const {checks,suggested}=work
  function move(at:number,to:number){
    const order=[...checks]
    order.splice(to,0,...order.splice(at,1))
    send({kind:'order',checks:order})
  }
  return <section className="card">
    <h2>Before you decide</h2>
    {!work.closed&&<p>Move checks into the order that helps you. Permissions always apply.</p>}
    <ol className="ob-list ob-checks">{checks.map((check,i)=><li key={check}>
      <span>{i+1}. {reminders[check]}<small>{work.next[i]}</small></span>
      {!work.closed&&<div>
        <button className={secondary} aria-label={'Move '+reminders[check]+' up'} disabled={i===0} onClick={()=>move(i,i-1)}>↑</button>
        <button className={secondary} aria-label={'Move '+reminders[check]+' down'} disabled={i===checks.length-1} onClick={()=>move(i,i+1)}>↓</button>
      </div>}
    </li>)}</ol>
    {!work.closed&&suggested.join()!==checks.join()&&<button className={secondary} onClick={()=>send({kind:'order',checks:suggested})}>Restore suggested order</button>}
    {!work.closed&&work.learningEligible&&<small>Learning is on for this objective. Your final order and outcome can inform future suggestions.</small>}
  </section>
}

export function People({work,view,send}:{work:Work,view:ObjectiveView,send:Send}){
  if(work.dependency.need!=='outside'&&!work.replies.length&&work.contacts.length&&!work.closed)
    return <details className="card">
      <summary>Optional matching offers</summary>
      <p>These are keyword matches. Review whether help would change your result.</p>
      <Offers work={work} view={view} send={send}/>
    </details>
  return <Offers work={work} view={view} send={send}/>
}
function Offers({work,view,send}:{work:Work,view:ObjectiveView,send:Send}){
  const [permission,choose]=useState('')
  const held=work.grounding?.blocked||work.plan.mode==='reconsider'||work.catchUp.conflicts.length>0
  return <section className="card">
    <h2>Who could help?</h2>
    {!work.closed&&!held&&<p>{work.approach}</p>}
    {work.replies.length>0&&<div role="status">{work.replies.map(r=><div key={r.id} className="ob-tint">
      <strong>{r.name} · {r.status}</strong>
      {r.contribution&&<p>{r.contribution}</p>}
      {r.reviewGranted&&!r.canReview&&<button className={secondary}
        onClick={()=>send({kind:'withdraw',id:r.id})}>Record withdrawal of {r.name}’s learning permission</button>}
      {r.status==='committed'&&<>
        <small>Until {date(r.until)}</small>
        {r.canReview&&!r.observed&&<details className="ob-inset">
          <summary>Record work I observed from {r.name}</summary>
          <p>Only after checking actual work. The fictional contributor allowed a private role outcome for seven days. A promise alone is insufficient.</p>
          <button className={secondary} onClick={()=>send({kind:'roleOutcome',approved:true,id:r.id,project:work.id,result:'delivered'})}>I verified delivery</button>
          <button className={secondary} onClick={()=>send({kind:'roleOutcome',approved:true,id:r.id,project:work.id,result:'failed'})}>The work fell short</button>
        </details>}
        {r.observed&&<small>Outcome saved. Correct or forget it in Private memory.</small>}
        {view.relationships.some(item=>item.id===r.id)?<small>Saved in Private memory.</small>:r.until>view.now&&<>
          <small>Prefer this public offer for matching objectives for up to seven days. The preference excludes the reply and grants no permission to contact them.</small>
          <button className={secondary} onClick={()=>send({kind:'remember',id:r.id,approved:true})}>Remember {r.name}</button>
        </>}
        <button className={secondary} onClick={()=>send({kind:'withdraw',id:r.id})}>Withdraw {r.name}</button>
      </>}
    </div>)}</div>}
    {!work.closed&&(held?<p>Resolve the problem with this objective before involving anyone.</p>:
      !work.contacts.length?<p>No further requests are available for this plan.</p>:<>
        <p>Review each message before asking a fictional contact. Contributions expire in 30 minutes. A separate delivery note needs both people’s permission. Test email stays on this computer. Only the displayed question is shared. Confirmed summaries stay available for up to 30 minutes. Peers and replies are simulated. Your reminders and contact list stay private.</p>
        {!work.confirmed&&<p><strong>Confirm the success criterion before asking.</strong></p>}
        <ul className="ob-list">{work.contacts.map(person=><li key={person.id}>
          <div className="ob-line"><strong>{person.name}</strong><small>{person.channel==='Local peer'?'Simulated peer':'Test email'}</small></div>
          <p>{person.skill}</p>
          <small>{work.offers[person.id].role} · {work.offers[person.id].why}</small>
          <label className="ob-scope"><input type="checkbox" checked={permission===person.id}
            onChange={e=>choose(e.target.checked?person.id:'')}/>Ask {person.name} for permission to remember delivery</label>
          <blockquote>{person.message}{permission===person.id&&reviewRequest}</blockquote>
          {work.confirmed&&<Fit view={view} send={send} person={person}/>}
          <button className={secondary} disabled={!work.confirmed}
            onClick={()=>send({kind:'invite',id:person.id,message:person.message+(permission===person.id?reviewRequest:''),...(permission===person.id?{review:true as const}:{}),approved:true})}>Simulate asking {person.name}</button>
        </li>)}</ul>
      </>)}
  </section>
}

export function downloadBrief(report:string){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([report],{type:'text/plain;charset=utf-8'}))
  a.download='planetary-objective.txt'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}

export function Outcome({work,send}:{work:Work,send:Send}){
  const [outcome,write]=useState('')
  return <section className="card">
    <h2>{work.closed?'Recorded outcome':'Review the outcome'}</h2>
    <p>{work.verdict}</p>
    {work.closed?<p><strong>{work.closed.success?'Success':'Setback'}</strong> · {work.closed.outcome}</p>:<>
      <label htmlFor="ob-outcome">What happened?</label>
      <textarea id="ob-outcome" rows={2} maxLength={200} required autoComplete="off" spellCheck={false}
        value={outcome} onChange={e=>write(e.target.value)}/>
      <small>Recording either result closes this objective. Only record success after checking the evidence yourself.</small>
      <div className="actions">
        <button className={primary} disabled={!outcome.trim()||!work.canFinish}
          onClick={()=>send({kind:'finish',success:true,outcome:singleLine(outcome)})}>Record success</button>
        <button className={secondary} disabled={!outcome.trim()}
          onClick={()=>send({kind:'finish',success:false,outcome:singleLine(outcome)})}>Record setback</button>
      </div>
    </>}
    <details className="ob-inset">
      <summary>Read private report</summary>
      <pre>{work.report}</pre>
    </details>
    <small>Downloads are unencrypted. Keep your report private. Later withdrawals cannot remove downloaded copies.</small>
    <button className={secondary} onClick={()=>downloadBrief(work.report)}>Download private report</button>
  </section>
}

export function Objectives({welcome,onboarding,notice,recovery,letter,dismiss,connections,consultation,view,send,busy,cancel,error,classic}:ObjectiveProps){
  const [creating,create]=useState(false)
  const {current}=view
  useEffect(()=>{
    create(false)
    window.scrollTo(0,0)
  },[current?.id])
  const work=creating?undefined:current
  return <div className="ob">
    <header className="site-header"><div className="header-inner">
      <span className="wordmark"><PlanetMark/>Planetary</span>
      <span className="ob-owner"><Icon name="lock" size={16}/> Inés Vidal · Fictional owner</span>
    </div></header>
    <main className="planetary-main">
      {busy&&<div className="ob-notice" role="status">{welcome?'Working…':'Working locally…'} <button className={secondary} onClick={cancel}>Cancel</button></div>}
      {notice&&!error&&!busy&&<div className="ob-notice" role="status">{notice}</div>}
      {error&&<div className="ob-notice" role="alert">{error}</div>}
      <fieldset className="interaction" disabled={busy}>
        {!creating&&welcome}
        {!onboarding&&<><div className="ob-bar">
          <div className="eyebrow">Personal workspace · Private</div>
          {view.goals.length>0&&<div className="ob-switch">
            <label htmlFor="ob-saved">Saved objectives</label>
            <select id="ob-saved" value={work?.id??''} onChange={e=>{
              create(false)
              if(e.target.value!==current?.id)send({kind:'open',id:e.target.value})
            }}>
              {!work&&<option disabled value="">Choose an objective</option>}
              {view.goals.map(g=><option key={g.id} value={g.id}>{g.closed?'Closed · ':''}{short(g.goal)}</option>)}
            </select>
            {work&&<button className={secondary} onClick={()=>create(true)}>New objective</button>}
          </div>}
        </div>
        <div className="ob-grid">
          <div className="ob-column" key={work?.id}>
            {work?<><ProjectTitle goal={work.goal}/>
              <ResetWarnings/>
              <CatchUp key={JSON.stringify([work.id,view.notes.map(n=>n.id),Object.keys(view.headings??{})])} view={view} send={send}/>
              {connections}
              {consultation}
              <Dependency work={work} send={send}/>
              <Strategy work={work} send={send}/>
              {work.confirmed&&!work.closed&&work.plan.mode!=='reconsider'&&!work.catchUp.conflicts.length&&
                <Deliverable key={JSON.stringify([work.answer?.at,work.plan.strategy,work.pool.map(n=>n.id)])} view={view} send={send}/>}
              <Tasks work={work} send={send}/>
              <SuggestedTask work={work} view={view} send={send}/>
              <Guest view={view} send={send} letter={letter} dismiss={dismiss}/>
              <People work={work} send={send} view={view}/>
              <Checks work={work} send={send}/>
              <Outcome work={work} send={send}/>
            </>:<Start send={send}/>}
          </div>
          <aside className="ob-column">
            {work?<section className="card">
              <h2>Relevant sources</h2>
              {work.evidence.length?<Notes notes={work.evidence}/>:<p>No current matches. Add a private note or investigate a missing fact.</p>}
            </section>:<section className="guide">
              <Icon name="lock" size={24}/>
              <h2>Your workspace stays private</h2>
              <p>Start with a plan, check the evidence and decide who could help. No account, payment or AI model needed.</p>
              <p>Keep this device and launcher private. The encrypted workspace and its key share this computer.</p>
            </section>}
            {!welcome&&<Preferences view={view} send={send}/>}
            <Memory view={view} send={send}/>
            <Procedure view={view} send={send}/>
            <Learning view={view} send={send}/>
            <Intelligence view={view}/>
            {recovery}
            {!welcome&&<button className={secondary} onClick={classic}>Open Alpha 3</button>}
            <button className={danger} onClick={()=>{
              if(confirm('Erase your objectives, notes, contact preferences, results and learning from this workspace?'+
                (welcome?' This removes the local ChatGPT login. To revoke access at OpenAI, disconnect before erasing.':'')))send({kind:'erase'})
            }}>Erase workspace</button>
          </aside>
        </div></>}
      </fieldset>
    </main>
  </div>
}
