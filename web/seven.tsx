import { useState } from 'react'
import type { ObjectiveView } from '../src/objective/contract.ts'

export type DraftSource={id:string,text:string,source:string}
type Inputs={project:string,goal:string,criterion:string,approved:true,source:DraftSource|null,until:number}
export type RequestDraft=Inputs&({kind:'think'}|{kind:'reread',artifact:string,challenge:string})
type Review=Awaited<ReturnType<typeof import('../scripts/seven-owner.ts').reread>>
export type DraftResult=Awaited<ReturnType<typeof import('../scripts/seven-owner.ts').think>>&{
  source:DraftSource|null,challenge:string,expiresAt:number,review?:Review
}
type Props={work:NonNullable<ObjectiveView['current']>,expires?:number,result?:DraftResult,sources?:DraftSource[],
  send:(command:RequestDraft)=>void,dismiss:()=>void}

export function Seven({work,expires,result,send,dismiss,sources}:Props){
  const [selected,select]=useState<DraftSource|null>(null)
  const review=result?.review
  if(result)return <section className="card" aria-label="Private draft" aria-live="polite">
    <h2>Private draft</h2>
    <p>{result.plan}</p>
    <p><strong>Still needed</strong> · {result.missing||'Check for missing evidence.'}</p>
    <p><strong>{result.next==='clarify'?'Clarify before proceeding':result.next==='abstain'?'Pause here':'Review the draft'}</strong> · {result.why}</p>
    <div className="ob-tint" style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{result.artifact}</div>
    <small>Unverified. Only usage totals are saved. The original and any check disappear together after five minutes, when you leave this tab or when the workspace changes.</small>
    <small>Gemma · {result.calls} local calls · {result.input} input and {result.output} output tokens · {(result.ms/1000).toFixed(1)} seconds</small>
    {review?<section aria-label="Second reading">
      <h3>{review.verdict==='hold'?'Pause for more evidence':review.verdict==='revise'?'Suggested revision':'The same model would keep this draft'}</h3>
      <p>{review.issue}</p>
      {review.changedOnRetain&&<p>The reviewer said to keep your draft but returned different wording. Only the original is shown. Check it before relying on it.</p>}
      {review.verdict!=='retain'&&<div className="ob-tint" style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{review.artifact}</div>}
      <small>This second opinion can also be wrong. Nothing was changed or sent.</small>
      <small>Gemma · {review.calls} local call · {review.input} input and {review.output} output tokens · {(review.ms/1000).toFixed(1)} seconds</small>
    </section>:<>
      <h3>Want a second reading?</h3>
      <p>The same local model will start fresh with just the draft above and these original inputs.</p>
      <p><strong>Objective</strong> · {work.goal}</p>
      <p><strong>Success means</strong> · {work.criterion}</p>
      {result.source&&<p><strong>Record</strong> · {result.source.text}</p>}
      <small>One more local call, up to two minutes. No provider fee. Nothing will be changed or sent.</small>
      <button className="button button-secondary" onClick={()=>send({kind:'reread',project:work.id,goal:work.goal,
        criterion:work.criterion,source:result.source,approved:true,artifact:result.artifact,challenge:result.challenge,
        until:Math.min(Date.now()+120000,result.expiresAt)})}>Check this draft</button>
    </>}
    <button className="button button-secondary" onClick={dismiss}>Dismiss draft</button>
  </section>
  return <details className="card">
    <summary>Prepare a private draft</summary>
    <p>Review what will be used on this computer. No replies or contact records are included. No one will be contacted.</p>
    <p><strong>Objective</strong> · {work.goal}</p>
    <p><strong>Success means</strong> · {work.criterion}</p>
    {sources?.length&&<fieldset>
      <legend>Include one relevant record this time?</legend>
      <label><input type="radio" name="draft-source" checked={!selected} onChange={()=>select(null)}/> No record</label>
      {sources.map(n=><label key={n.id}><input type="radio" name="draft-source" checked={selected?.id===n.id}
        onChange={()=>select(n)}/>{n.text} · {n.source}</label>)}
    </fieldset>}
    <small>Gemma 4 E4B · up to two local calls in two minutes · no provider fee. Only usage totals are saved.</small>
    <button className="button button-secondary" onClick={()=>send({kind:'think',project:work.id,goal:work.goal,
      criterion:work.criterion,source:selected,approved:true,until:Math.min(Date.now()+120000,expires??Infinity)})}>
      Draft once on this device
    </button>
  </details>
}
