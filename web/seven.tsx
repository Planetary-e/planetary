import { useState } from 'react'
import type { ObjectiveView } from '../src/objective/contract.ts'

export type DraftSource={id:string,text:string,source:string}
export type RequestDraft={kind:'think',project:string,goal:string,criterion:string,approved:true,source:DraftSource|null,until:number}
export type DraftResult=Awaited<ReturnType<typeof import('../scripts/seven-owner.ts').think>>
type Props={work:NonNullable<ObjectiveView['current']>,expires?:number,result?:DraftResult,sources?:DraftSource[],
  send:(command:RequestDraft)=>void,dismiss:()=>void}

export function Seven({work,expires,result,send,dismiss,sources}:Props){
  const [selected,select]=useState<DraftSource|null>(null)
  if(result)return <section className="card" aria-label="Private draft" aria-live="polite">
    <h2>Private draft</h2>
    <p>{result.plan}</p>
    <p><strong>Still needed</strong> · {result.missing||'Check for missing evidence.'}</p>
    <p><strong>{result.next==='clarify'?'Clarify before proceeding':result.next==='abstain'?'Pause here':'Review the draft'}</strong> · {result.why}</p>
    <div className="ob-tint">{result.artifact.split('\n').map((line,i)=><p key={i}>{line}</p>)}</div>
    <small>Unverified. Check the facts before using this. Only usage totals are saved. This draft disappears in five minutes or when the workspace changes.</small>
    <small>Gemma · {result.calls} local calls · {result.input} input and {result.output} output tokens · {(result.ms/1000).toFixed(1)} seconds</small>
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
