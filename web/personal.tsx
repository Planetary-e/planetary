import { TaskMap } from './task-map.tsx'
import { MemoryLookup } from './memory-lookup.tsx'
import { MemoryWriter } from './memory-writer.tsx'
import { focus } from '../src/objective/selection.ts'
import { useState } from 'react'
import type { Category,MailReview,ResumeReason,ObjectiveAction,ObjectiveView,RecordAction } from '../src/objective/contract.ts'
import type { Resource } from '../src/objective/engines.ts'
type Props={view:ObjectiveView,send:(action:ObjectiveAction)=>void}
const secondary='button button-secondary'
const primary='button button-primary'
const day=(ms:number)=>new Date(ms).toLocaleDateString(undefined,{month:'short',day:'numeric'})
const clip=(t:string)=>t.length>46?t.slice(0,45)+'…':t

function exportPersonal(view:ObjectiveView){
  if(view.expires&&view.expires<=Date.now())return
  const {notes,goals,relationships,learning,procedure,resources,spent}=view
  const data={format:'planetary.owner-summary.v1',memoryStudies:view.memoryStudies,headings:view.headings,asOf:view.now,notes,goals,relationships,learning,procedure,resources,spent}
  const link=document.createElement('a')
  link.download='private-planetary-summary.json'
  link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}

export function Preferences({view,send}:Props){
  const {resources,spent}=view
  return <details className="card">
    <summary>How I get help</summary>
    <p>Choose separately for each job. Your notes stay here when you switch. Each call needs your approval. Plans may still use the records in their own preview.</p>
    <form key={JSON.stringify(resources)} onSubmit={e=>{
      e.preventDefault()
      const fields=new FormData(e.currentTarget)
      const memory=fields.get('memory') as Resource|'thinking'|''
      send({kind:'resources',selection:{...(memory?{memory}:{}),draft:fields.get('draft') as Resource,dependency:fields.get('dependency') as Resource}})
    }}>
      {(['draft','dependency'] as const).map(role=><label key={role}>{role==='draft'?'Writing plans and replies':'Checking needs, work and offers'}
        <select name={role} defaultValue={resources[role]}>
          <option value="rules">No AI</option>
          <option value="gemma">Gemma 4 E4B</option>
          <option value="deliberate">Gemma 4 E4B · more thinking</option>
          <option value="qwen">Qwen 3.5 4B</option>
        </select>
      </label>)}
      <label>Memory suggestions and fact lookup
        <select name="memory" defaultValue={resources.memory??''}>
          <option value="">Follow writing choice · Gemma thinks for memory</option>
          <option value="thinking">Gemma 4 E4B · 256 thinking tokens</option>
          <option value="gemma">Gemma 4 E4B · quick</option>
          <option value="deliberate">Gemma 4 E4B · 768 thinking tokens</option>
          <option value="qwen">Qwen 3.5 4B · quick</option>
          <option value="rules">No AI for memory jobs</option>
        </select>
      </label>
      <small>Offline on this computer. Models require a local installation. No cloud fallback or provider fees. Hardware and electricity costs unknown.</small>
      {view.memoryStudies?.some(row=>row.study.pilot)&&<p>Changing the memory engine erases reader trials across your projects.</p>}
      {view.memoryStudies?.some(row=>row.study.context)&&<p>Changing the memory engine erases topic trials across your projects.</p>}
      <button className={secondary}>Save processing choices</button>
    </form>
    <TaskMap selection={resources}/>
    <small>Completed here since tracking began · {spent.calls} calls · {spent.input} input and {spent.output} output tokens · {(spent.ms/1000).toFixed(1)} seconds. Failed calls excluded.</small>
  </details>
}
export function Intelligence({view}:{view:ObjectiveView}){
  return <details className="card">
    <summary>Take my information with me</summary>
    <p>Includes all current notes, saved headings, project titles, contact preferences, processing choices and visible learning summaries. Download individual briefs separately. No inbox, authorization keys or active permissions.</p>
    <small>This unencrypted copy cannot restore a workspace. It will not expire or follow later deletions. Store it privately.</small>
    <button className={secondary} onClick={()=>exportPersonal(view)}>Download private summary</button>
  </details>
}

export const prompts:Record<ResumeReason,string>={
  conflict:'Resolve conflicting records',
  hold:'Revisit a plan on hold',
  missing:'Review an unfilled role',
  commitment:'Check a commitment that expires within a day',
  source:'Recheck a project note within a day',
  criterion:'Decide what would count as success',
  assess:'Review the outcome',
  tasks:'Continue open tasks'
}

function OtherProjects({view,send}:Props){
  const [first,...rest]=view.otherProjects
  if(!first)return null
  const titles=new Map(view.goals.map(g=>[g.id,g.goal]))
  function link({id,reason}:typeof first){
    return <button type="button" className="ob-resume" key={id} onClick={()=>send({kind:'open',id})}>
      <span>{titles.get(id)}</span><strong>{prompts[reason]} →</strong>
    </button>
  }
  return <nav className="ob-inset" aria-label="Other open work">
    <p className="eyebrow">Other open work</p>
    {link(first)}
    {rest.length>0&&<details><summary>More projects · {rest.length}</summary>{rest.map(link)}</details>}
  </nav>
}

export function focusToday(w:NonNullable<ObjectiveView['current']>){
  if(w.closed)return w.closed.outcome
  switch(w.reason){
    case 'hold': case 'missing': case 'assess':return w.verdict
    case 'criterion':return prompts.criterion+'.'
    case 'commitment':{
      const first=w.replies.filter(r=>r.status==='committed').sort((a,b)=>a.until-b.until)[0]
      return 'Review the commitment from '+first.name+' before it expires on '+new Date(first.until).toLocaleString()+'.'
    }
    case 'source':{
      const end=(n:typeof w.pool[number])=>n.validUntil??n.until
      const first=w.pool.filter(n=>n.project===w.id).sort((a,b)=>end(a)-end(b))[0]
      return 'Recheck '+first.source+' by '+new Date(end(first)).toLocaleString()+' if you still need it.'
    }
    default:return w.catchUp.attention[0]??w.verdict
  }
}

export function CatchUp({view,send}:Props){
  const w=view.current!
  const {updates,open}=w.catchUp
  const [selected,select]=useState('')
  const [life,keep]=useState(7)
  const [preview,review]=useState<{topic:string,type:string,text:string,source:string,heading:string,
    firstLine?:string,attached:boolean}>()
  function update(form:HTMLFormElement){
    const data=new FormData(form)
    const field=(k:string)=>String(data.get(k)??'').trim()
    const [first,...rest]=field('text').split(/\r?\n/)
    const firstLine=rest.join('').trim()&&first.trim().length<=96?first.trim():undefined
    review({heading:field('heading'),attached:data.has('here'),firstLine,topic:field('topic').normalize('NFKC').toLowerCase(),type:field('category'),
      text:field('text').replace(/\s*\r?\n\s*/g,' '),source:field('source')})
  }
  const prior=view.notes.find(n=>n.id===selected)
  const headingAllowed=preview?preview.attached&&preview.type==='fact':prior?.category==='fact'&&prior.project
  const savedHeading=prior?view.headings?.[prior.id]:undefined
  const choices=view.notes.filter(n=>!n.claim&&(!n.project||n.project===w.id))
  const clashes=preview&&['fact','preference'].includes(preview.type)?choices.filter(n=>
    n.id!==prior?.id&&n.state!=='outdated'&&n.category===preview.type&&n.topic===preview.topic&&n.text!==preview.text):[]
  return <section className="card ob-today">
    <p className="eyebrow">Where we left off · {open} open tasks</p>
    <h2>{w.closed?'Recorded outcome':w.catchUp.conflicts.length?'Let’s check the sources':w.plan.mode==='reconsider'?'On hold':'What needs attention'}</h2>
    <p>{focusToday(w)}</p>
    {updates.length>0&&<ol className="ob-trail">{updates.slice(0,4).map(n=><li key={n.id}>
      <small>{day(n.at!)} · {n.source} · {n.category} · {n.state}</small>{n.text}
    </li>)}</ol>}
    <OtherProjects view={view} send={send}/>
    {!w.closed&&<MemoryLookup key={w.id} view={view} send={send}/>}
    <FollowUp view={view} send={send}/>
    {!w.closed&&<MemoryWriter view={view} send={send}/>}
    {!w.closed&&<details className="ob-inset">
      <summary>Tell me what changed</summary>
      <p>Save a short update or correct an earlier record. Facts and preferences are your assertions. Opinions and observations stay outside AI input.</p>
      <label>Correct a source
        <select value={prior?.id??''} onChange={e=>{review(undefined);select(e.target.value);keep(e.target.value?1:7)}}>
          <option value="">Add an update</option>
          {choices.map(n=><option key={n.id} value={n.id}>{clip(n.source+' · '+n.text)}</option>)}
        </select>
      </label>
      {prior&&<p>This removes the old record wherever it was used and can discard a draft. Check any tasks you copied yourself. Select scope and lifetime again.</p>}
      <form key={prior?.id??''} onChange={e=>update(e.currentTarget)} onSubmit={e=>{
        e.preventDefault()
        const data=new FormData(e.currentTarget)
        const field=(k:string)=>String(data.get(k)??'').trim()
        send({kind:'record',text:field('text').replace(/\s*\r?\n\s*/g,' '),topic:field('topic'),source:field('source'),
          ...(field('heading')?{heading:field('heading')}:{}),
          category:field('category') as Category,days:Number(field('days')) as RecordAction['days'],
          ...(field('valid')?{validDays:Number(field('valid')) as RecordAction['validDays']}:{}),
          replace:prior?.id??'',approved:true,...(data.has('here')?{attached:true as const}:{})})
      }}>
        <label>What changed?<textarea name="text" defaultValue={prior?.text} rows={3} required autoComplete="off" spellCheck={false}/></label>
        <label>Topic<input name="topic" required maxLength={60} defaultValue={prior?.topic??prior?.source.slice(0,60)} placeholder="For example, pilot budget"/></label>
        <small>Use the same topic and type to flag differences within the same scope.</small>
        <label>Source<input name="source" required maxLength={80} defaultValue={prior?.source??'My update'}/></label>
        <label>What kind of information?
          <select name="category" defaultValue={prior?.category??'observation'}>
            <option value="observation">Unverified observation</option><option value="opinion">Opinion</option>
            <option value="fact">Fact I confirm</option><option value="preference">My preference</option>
          </select>
        </label>
        <label>Keep for<select name="days" value={life} onChange={e=>keep(Number(e.target.value))}>
          <option value="1">One day</option><option value="7">One week</option>
          <option value="30">30 days</option><option value="365">One year</option>
        </select></label>
        {life>1&&<label>Use as current information for<select name="valid" key={life} defaultValue="">
          <option value="">As long as I keep it</option>
          {[1,7,30].filter(d=>d<life).map(d=><option key={d} value={d}>{d} {d===1?'day':'days'}</option>)}
        </select><small>After this, the note stays in Private memory for inspection only until deletion.</small></label>}
        {prior?.project?<><input type="hidden" name="here" value="on"/><small>Only for this objective</small></>:
          <label className="ob-scope"><input type="checkbox" name="here" defaultChecked={!prior}/>Only for this objective</label>}
        {(headingAllowed||savedHeading||preview?.heading)&&<>
          <label>Original heading (optional)<input name="heading" defaultValue={savedHeading}
            autoComplete="off" spellCheck={false} placeholder="For example, Elm Lane · Tuesday mornings"/></label>
          <small>Copy the heading only if it helps explain the passage. It stays separate and private until you choose to include it in a local lookup. It expires when this fact stops being current.</small>
          {headingAllowed&&preview?.firstLine&&!preview.heading&&<button type="button" className={secondary} onClick={e=>{
            const form=e.currentTarget.form!
            const passage=form.elements.namedItem('text') as HTMLTextAreaElement
            const heading=form.elements.namedItem('heading') as HTMLInputElement
            heading.value=preview.firstLine!
            passage.value=passage.value.trim().split(/\r?\n/).slice(1).join(' ').trim()
            update(form)
          }}>Keep first line as heading</button>}
          {!headingAllowed&&(preview?.heading??savedHeading)&&<p>Clear the heading or choose a confirmed fact for this objective only.</p>}
        </>}
        {preview?.text&&<div className="ob-tint">
          <small>Exact record · {preview.source} · {preview.type}</small>
          {preview.heading&&<p>Private heading · {preview.heading}</p>}
          <p>{preview.text}</p>
          {clashes.map(n=><p key={n.id}>Different entry here from {n.source} · {n.text}</p>)}
          {!!clashes.length&&<small>Saving both keeps this topic out of answers. Correct the earlier entry if it has changed.</small>}
        </div>}
        {preview&&preview.text.length>200&&<p role="alert">Keep the passage within 200 characters. You can separate its first line for a confirmed project fact.</p>}
        {preview&&preview.heading.length>96&&<p role="alert">Keep the heading within 96 characters.</p>}
        <button className={primary} disabled={!!preview&&(preview.text.length>200||preview.heading.length>96||!!preview.heading&&!headingAllowed)}>{prior?'Replace record':'Save update'}</button>
      </form>
    </details>}
  </section>
}

export function Guest({view,send,letter,dismiss,expanded}:Props&{expanded?:boolean,letter?:MailReview,dismiss:()=>void}){
  const [question,edit]=useState('')
  const [review,preview]=useState(false)
  if(letter)return <section className="card" role="status"><h2>Mira’s reply</h2>
    <blockquote>{letter.text||'No contribution · '+letter.status}</blockquote>
    <p>For your review only. No agreement or permission inferred. This reply clears on the next change, reload or dismissal, or after five minutes in an active tab.</p>
    <button className={secondary} onClick={dismiss}>Dismiss reply</button>
  </section>
  if(!view.current?.canAskGuest)return null
  return <details className="card" open={expanded}>
    <summary>Ask a guest by test email</summary>
    <p>Mira is a fictional commercial partner who can discuss a public pilot. Only your exact question goes to a scripted mailbox on this computer. One attempt per workspace, even if delivery is uncertain.</p>
    {review?<><p><strong>To Mira · Local test mailbox</strong></p><blockquote>{question.trim()}</blockquote>
      <button className={secondary} onClick={()=>preview(false)}>Edit question</button></>:<label>Question for Mira<input autoComplete="off" spellCheck={false} value={question} maxLength={500} onChange={e=>edit(e.target.value)}/></label>}
    <small>Fictional details only. Her reply stays out of AI, notes, exports and learning.</small>
    {expanded&&!review?<button className={primary} disabled={!question.trim()} onClick={()=>preview(true)}>Review email</button>:
    <button className={primary} disabled={!question.trim()} onClick={()=>send({kind:'letter',approved:true,question:question.trim(),recipient:'Mira'})}>Send this test email</button>}
  </details>
}

function FollowUp({view,send}:Props){
  const [question,edit]=useState('')
  const [broader,include]=useState(false)
  const [previous,carry]=useState('')
  const w=view.current!,answer=w.answer
  const [useFocus,narrow]=useState(false)
  const focused=useFocus&&w.canLookup
  const resume=!!answer&&!answer.held&&answer.question===previous
  const attached=w.projectContext
  const restricted=!!attached.length&&!broader
  const matches=focused?focus(w.pool,question,w.goal+' '+w.criterion,restricted):[]
  const context=focused?matches.map(n=>n.text):restricted?attached:w.context
  return <>
    {answer&&<div className="ob-tint" role="status">
      {answer.earlier&&<details><summary>Earlier in this conversation</summary>
        {answer.earlier.map((item,i)=><div key={i}><p>{item.question}</p><small>Unverified · {item.text}</small></div>)}
      </details>}
      <small>You asked</small><p>{answer.question}</p>
      <small>{answer.engine} · {answer.held?'On hold':'Unverified reply'}</small>
      <p>{answer.text}</p><small>A suggestion cannot confirm permission. Check the exact person, work and conditions with the source.</small>
      {answer.check&&<p>Suggested check · {answer.check}</p>}
      <button className={secondary} onClick={()=>send({kind:'forgetAnswer'})}>Forget reply</button>
    </div>}
    {w.canAsk&&<details className="ob-inset">
      <summary>Ask about this project</summary>
      <label>Your question<input autoComplete="off" spellCheck={false} value={question} maxLength={240}
        onChange={e=>edit(e.target.value)} placeholder="Which option fits my limits?"/></label>
      {answer&&!answer.held&&<label className="ob-scope"><input type="checkbox" checked={resume}
        onChange={e=>carry(e.target.checked?answer.question:'')}/>Include my previous question “{answer.question}”</label>}
      {attached.length>0&&<label className="ob-scope"><input type="checkbox" checked={broader}
        onChange={e=>include(e.target.checked)}/>Include other matching notes beyond this project</label>}
      {w.canLookup&&<label className="ob-scope"><input type="checkbox" checked={focused} onChange={e=>narrow(e.target.checked)}/>Find notes for this question</label>}
      {focused&&<small>Up to four matches by wording. Check for missing constraints. {context.length?'':'No match. Change the question or use the original selection.'}</small>}
      <small>One offline call to {focused?w.memoryEngine:w.draftEngine} using your question and the text below. No earlier replies, emails or task history. Up to {focused?w.memoryLimit:w.draftLimit} generated tokens. {resume?'Keep up to three turns until the original expiry.':'Replace this conversation for up to one day.'} Only the latest turn appears in the private brief. Forget reply clears the conversation.</small>
      <p>{w.goal}</p>{w.criterion&&<p>{w.criterion}</p>}
      {w.dependency.owner&&<p>Scope · {w.dependency.owner}</p>}
      <ul>{context.map((text,i)=><li key={i}>{text}{matches[i]&&<small>Source for your review only · {matches[i].source}</small>}</li>)}</ul>
      <button className={primary} disabled={!question.trim()||focused&&!context.length} onClick={()=>{
        carry('')
        send({kind:'ask',approved:true,question:question.trim(),context,...(resume?{previous}:{}),...(focused?{focused:true as const}:{}),...(restricted?{projectOnly:true as const}:{})})
        edit('')
      }}>Ask on this device</button>
    </details>}
  </>
}
