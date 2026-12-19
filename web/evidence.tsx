import { useState } from 'react'
import { phase, propose, type Learning, type LearningEdit } from '../src/evidence-learning.ts'
import { states, status, type Evidence, type EvidenceEdit, type Finding } from '../src/evidence.ts'

const labels={yes:'Confirmed',no:'Ruled out',unknown:'Uncertain',conflict:'Conflicting reports',paused:'Paused',expired:'Expired'}
const secondary='button button-secondary'
type Send=(edit:EvidenceEdit)=>void
function State({initial}:{initial:Finding}){
  return <label>Evidence<select name="state" defaultValue={initial}>
    {states.map(s=><option key={s} value={s}>{labels[s]}</option>)}
  </select></label>
}

export function Conditions({slot,items,send,now,learning}:{learning?:Learning,slot:number,items?:Evidence[],send:Send,now:number}){
  const [text,setText]=useState('')
  const {items:proposed,lesson,assisted}=propose(text,learning)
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
      send({kind:'addEvidence',slot,items,approved:true,...(lesson?{lesson:lesson(items[0])}:{})})
    }}>
      <label>Fictional update<input autoComplete="off" maxLength={360} value={text} onChange={e=>setText(e.target.value)}
        placeholder="We have the equipment, and Marta might be available on Saturday."/></label>
      <small>The original stays in this tab. Saving confirms your review of each label. Only reviewed conditions are stored privately. They stop counting after 24 hours or at the deadline, whichever comes first.</small>
      {text&&(proposed.length&&proposed.length<=room?<div key={JSON.stringify([text,assisted])}>
        {assisted?<p>Learned wording · Check this suggestion. The evidence is still uncertain. Editing the wording before saving will stop this rule if it disagrees.</p>:
          lesson&&<small>Saving may teach a wording pattern. Only a general pattern and a link to this check are used.</small>}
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

export function LearningPanel({learning,send}:{learning?:Learning,send:(c:LearningEdit)=>void}){
  return <section className="card">
    <h2>Learn from my wording</h2>
    <p>For 24 hours, learn from corrections you save under Review conditions across your private projects. No extra ratings, model calls or messages.</p>
    <details><summary>What can change?</summary>
      <p>For example, type “Waiting for Lina” and enter “Lina is confirmed” as the required fact. Pick the actual evidence separately. Try different names in later updates.</p>
      <p>Two examples create a rule. Two more must agree before it can fill an empty field automatically. The suggested status stays uncertain. A different saved wording stops that rule. Four fresh examples can qualify one replacement. Restoring a rule manually stops retries.</p>
      <small>Up to four patterns are stored locally with references to your checks. The draft itself stays in this tab. Changing or forgetting a source can remove a rule. Turning this off deletes all patterns and keeps your checks.</small>
    </details>
    {!learning?<button className={secondary} onClick={()=>send({kind:'enableLearning',approved:true})}>Allow automatic wording for 24 hours</button>:
    <>
      <p>On until {new Date(learning.until).toLocaleString()} · {learning.rules.length} of 4 patterns</p>
      {!learning.rules.length&&<small>Waiting for a saved correction to a blank requirement.</small>}
      {learning.rules.map(rule=><div key={rule.pattern} className="fo-row">
        {rule.prior&&<small>Earlier rule stopped after a disagreement · [subject] {rule.prior.ending}. One replacement permitted.</small>}
        <strong>{rule.pattern.replace('*','[subject]')} → [subject] {rule.ending}</strong>
        <p>{rule.stop==='disagreement'?'Stopped after a disagreement':rule.stop==='restored'?'Original restored':
          phase(rule)==='active'?'Active for uncertain drafts':phase(rule)==='testing'?'Testing without suggestions':'Learning'}</p>
        <small>{Math.min(2,rule.sources.length)} of 2 examples · {Math.max(0,rule.sources.length-2)} of 2 later matches · expires by {new Date(Math.min(learning.until,...rule.sources.map(s=>s.until),...rule.prior?.sources.map(s=>s.until)??[])).toLocaleString()}</small>
        {rule.stop!=='restored'&&<button className={secondary} onClick={()=>send({kind:'restorePattern',pattern:rule.pattern})}>Restore original wording</button>}
      </div>)}
      <button className={secondary} onClick={()=>send({kind:'stopLearning'})}>Turn off and forget patterns</button>
    </>}
  </section>
}
