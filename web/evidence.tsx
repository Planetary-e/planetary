import { useState } from 'react'
import { drafts, states, status, type Evidence, type EvidenceEdit, type Finding } from '../src/evidence.ts'

const labels={yes:'Confirmed',no:'Ruled out',unknown:'Uncertain',conflict:'Conflicting reports',paused:'Paused',expired:'Expired'}
const secondary='button button-secondary'
type Send=(edit:EvidenceEdit)=>void
function State({initial}:{initial:Finding}){
  return <label>Evidence<select name="state" defaultValue={initial}>
    {states.map(s=><option key={s} value={s}>{labels[s]}</option>)}
  </select></label>
}

export function Conditions({slot,items,send,now}:{slot:number,items?:Evidence[],send:Send,now:number}){
  const [text,setText]=useState('')
  const proposed=drafts(text)
  const room=6-(items?.length??0)
  return <details className="fo-conditions"><summary>Review conditions{items?.length?' · '+items.length:''}</summary>
    <p>Only add requirements that must hold. Check the wording and evidence. Changes reopen your decision and clear any saved group choice for this project.</p>
    {items?.map((check,item)=><div key={item}>
      <strong>{check.claim}</strong>
      <small>{labels[status(check,now)]} · Your {check.source} · {new Date(check.at).toLocaleString()} · valid until {new Date(check.until).toLocaleString()}</small>
      <form onSubmit={e=>{
        e.preventDefault()
        const state=new FormData(e.currentTarget).get('state') as Finding
        send({kind:'correctEvidence',slot,item,state,approved:true})
      }}>
        <State initial={status(check,now)==='expired'||check.state==='paused'?'unknown':check.state}/>
        <button className={secondary}>Update this check</button>
      </form>
    </div>)}
    {!!items?.length&&<button className={secondary} onClick={()=>send({kind:'forgetEvidence',slot,approved:true})}>Forget checks and hold option</button>}
    {room>0&&<form onSubmit={e=>{
      e.preventDefault()
      const f=new FormData(e.currentTarget)
      const states=f.getAll('state')
      const items=f.getAll('claim').map((claim,i)=>({claim:String(claim),state:states[i] as Finding}))
      send({kind:'addEvidence',slot,items,approved:true})
    }}>
      <label>Fictional update<input autoComplete="off" maxLength={360} value={text} onChange={e=>setText(e.target.value)}
        placeholder="We have the equipment, and Marta might be available on Saturday."/></label>
      <small>The original stays in this tab. Saving confirms your review of each label. Only reviewed conditions are stored privately. They stop counting after 24 hours or at the deadline, whichever comes first.</small>
      {text&&(proposed.length&&proposed.length<=room?<div key={text}>
        {proposed.map((draft,i)=><div key={i}>
          {!draft.claim&&<p>Unclear wording. Enter the positive requirement to verify.</p>}
          <label>Required fact<input required name="claim" maxLength={108} defaultValue={draft.claim}/></label>
          <State initial={draft.state}/>
        </div>)}
        <button className={secondary}>Save private checks</button>
      </div>:<p>Use up to {room} short statements. Enter them separately if needed.</p>)}
    </form>}
  </details>
}

export function Clarify({slot,name,question,item,send}:{slot:number,name:string,question:string,item:number,send:Send}){
  const respond=(state:'yes'|'no'|'paused')=>send({kind:'answerEvidence',slot,item,question,state,approved:true})
  return <section className="card fo-question" aria-live="polite">
    <p className="eyebrow">Private check · {name}</p>
    <h2>{question}</h2>
    <p>This could change the choice if all requirements hold. Answer from evidence you trust. Nobody is contacted.</p>
    <button className="button button-primary" onClick={()=>respond('yes')}>Yes, confirmed</button>
    <button className={secondary} onClick={()=>respond('no')}>No, rule it out</button>
    <button className={secondary} onClick={()=>respond('paused')}>Unsure, stop asking</button>
    <small>Answers reopen your decision and clear any saved group choice for this project. You can change them under Review conditions.</small>
  </section>
}
