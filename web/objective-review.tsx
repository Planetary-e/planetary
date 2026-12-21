import { ConditionCheck } from './condition-check.tsx'
import { Preflight } from './preflight.tsx'
import { useState } from 'react'
import { numbers } from '../src/objective/grounding.ts'
import type { Contact,ObjectiveView,ObjectiveAction } from '../src/objective/contract.ts'
type Props={view:ObjectiveView,send:(action:ObjectiveAction)=>void}
const secondary='button button-secondary'

export function Fit({view,send,person}:Props&{person:Contact}){
  const [role,set]=useState('')
  const {dependency:d}=view.current!
  const {action,result}=view.review??{}
  const match=action?.kind==='fit'&&action.id===person.id&&action.role===role.trim()&&result?.kind==='fit'&&result
  return <details className="ob-inset">
    <summary>Would this offer help?</summary>
    <p>Check the specific work, conditions and availability. A topic match or past success may be misleading.</p>
    {d.enabled&&<>
      <label>What do you need from {person.name}?<input maxLength={240} value={role} autoComplete="off" spellCheck={false} onChange={e=>set(e.target.value)}/></label>
      {role.trim()&&<Preflight view={view} preview={{kind:'fit',role:role.trim(),skill:person.skill}} matched={!!match}/>}
      <small>Only your requirement and the offer “{person.skill}” go to {d.engine} on this device. One call, up to {d.limit} tokens. No message goes out.</small>
      <button className={secondary} disabled={!role.trim()} onClick={()=>send({kind:'fit',approved:true,id:person.id,role:role.trim(),skill:person.skill})}>Check this offer</button>
      <ConditionCheck view={view} send={send} role="fit" ids={[person.id]} evidence={[person.skill]} draft={role.trim()}/>
      {match&&<div role="status" className="ob-tint">
        <strong>{match.verdict==='supported'?'Possible fit':'Check the gap before asking'}</strong>
        <p>{match.comparison}</p><small>Check this suggestion yourself. Availability and consent still need confirmation. Review clears on the next change or after five minutes.</small>
      </div>}
    </>}
  </details>
}

export function Deliverable({view,send}:Props){
  const w=view.current!,d=w.dependency
  const [text,set]=useState(''),[selection,select]=useState<string[]>([])
  const chosen=w.pool.filter(n=>selection.includes(n.id))
  const ids=chosen.map(n=>n.id),context=chosen.map(n=>n.text)
  const deliverable=text.trim().replace(/\s*\r?\n\s*/g,' ')
  const question=w.answer&&!w.answer.held&&deliverable===w.answer.text?w.answer.question:undefined
  const {action,result}=view.review??{}
  const match=action?.kind==='inspect'&&result?.kind==='artifact'&&action.deliverable===deliverable&&
    JSON.stringify(action.ids)===JSON.stringify(ids)&&result
  const warnings=numbers({criterion:w.criterion,deliverable,notes:chosen.filter(n=>!n.claim).map(n=>n.text)}).warnings
  return <details className="card">
    <summary>Check the actual work</summary>
    <p>{question??w.goal}</p><strong>Success means</strong><p>{w.criterion}</p>
    <label>Work to check<textarea value={text} onChange={e=>set(e.target.value)} maxLength={1000} rows={4} autoComplete="off" spellCheck={false}/></label>
    <small>One short fictional deliverable. Use only material authorized for this check. Leave out correspondence and other people’s private details.</small>
    {w.answer&&!w.answer.held&&<button className={secondary} onClick={()=>set(w.answer!.text)}>Use last reply</button>}
    {w.example&&w.plan.mode==='proceed'&&<button className={secondary} onClick={()=>set(w.plan.strategy)}>Use my draft</button>}
    <details className="ob-inset">
      <summary>Choose supporting notes · {ids.length} of 8</summary>
      {w.pool.map(n=><label className="ob-scope" key={n.id}>
        <input type="checkbox" checked={ids.includes(n.id)} disabled={ids.length>=8&&!ids.includes(n.id)}
          onChange={e=>select(e.target.checked?[...ids,n.id]:ids.filter(id=>id!==n.id))}/>
        <span>{n.text}<small>{n.source} · {n.category??'record'} · {n.project?'this project':'owner-wide'}</small></span>
      </label>)}
    </details>
    {deliverable&&<div role="status">
      <p>Number check · {warnings.length?warnings.join(' '):'Check the claims yourself. Attributed statements cannot verify quantities.'}</p>
    </div>}
    {d.enabled&&<>
      {deliverable&&<Preflight view={view} preview={{kind:'review',goal:question??w.goal,criterion:w.criterion,deliverable,notes:context}} matched={!!match}/>}
      <small>One separate call to {d.engine} on this device, up to {d.limit} tokens. Only the {question?'follow-up question':'objective'}, success criterion, work and selected texts are included. No history or source labels. The review clears after five minutes or the next change. Clear your draft below when finished.</small>
      {context.map((x,i)=><p key={i}>{x}</p>)}
      <button className={secondary} disabled={!deliverable} onClick={()=>send({kind:'inspect',approved:true,deliverable,ids,context,...(question?{question}:{})})}>Review on this device</button>
      <ConditionCheck view={view} send={send} role="review" ids={ids} evidence={context} draft={deliverable}/>
      {match&&<div role="status" className="ob-tint">
        <strong>{match.issue==='clear'&&!warnings.length?'No issue flagged. Verify before relying on this.':
          match.issue==='missing'?'Check for an omission':'Check for missing support or a conflict'}</strong>
        <blockquote>{match.quote}</blockquote>
        <p>{match.check}</p>
        <small>AI can confuse missing evidence with a contradiction. Only you can accept the work.</small>
      </div>}
    </>}
    <button className={secondary} onClick={()=>{set('');select([])}}>Clear draft</button>
  </details>
}
