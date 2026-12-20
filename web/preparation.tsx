import { EvolverReview } from './evolver.tsx'
import { useState } from 'react'
import { current, type Portfolio } from '../src/first-owner.ts'
import { availableTargets, copySources, livePreparation, readyPreparation, type PrepareEdit } from '../src/preparation.ts'
import { shortlist } from '../src/project-brief.ts'
import type { Finding } from '../src/evidence.ts'

const secondary='button button-secondary'
export function PreparationPanel({p,index,now,send}:{
  p:Portfolio,index:number,now:number,send:(c:PrepareEdit)=>void
}){
  const [chosen,select]=useState<number[]>([])
  const rule=livePreparation(p,now)
  const [addition,change]=useState('')
  const [picked,pick]=useState('')
  const sources=rule&&!rule.stopped?[]:copySources(p,now)
  const source=sources.find(s=>picked===s.index+'-'+s.slot)
  const claims=source?.claims??readyPreparation(p,now)
  const extra=addition.trim()||undefined
  const reviewed=extra&&claims?[...claims,extra]:claims
  const view=current(p,index,now)
  const eligible=availableTargets(view)
  const short=shortlist(p,index,now)
  return <section className="card">
    <h2>Prepare a joint choice</h2>
    <p>{short.labels.length>=2?'Ready for a private shortlist review':'Need at least two verified options'} · {short.labels.length} eligible</p>
    {short.labels.length>0&&<p>{short.labels.join(' · ')}</p>}
    <small>Only verified options within your limits can move forward. Nothing is sent. Review labels separately in the connected preview.</small>
    <EvolverReview/>
    {sources.length>0&&eligible.length>0&&<label>Use a previous list once
      <select value={picked} onChange={event=>{pick(event.target.value);select([]);change('')}}>
        <option value="">Choose a source without learning</option>
        {sources.map(s=><option key={s.index+'-'+s.slot} value={s.index+'-'+s.slot}>{s.label}</option>)}
      </select>
    </label>}
    {!rule?<details><summary>Reuse recurring requirements</summary>
      <p>Look for the same requirements in the next three lists you save under Review conditions on different options across your projects. Only new lists with at least two checks count. No need to change your questions or rate the results.</p>
      <small>For up to 24 hours, keep private references to those lists on this device. No AI or contact. I’ll compare the first two lists and test the common wording on the third. You approve each use. You can delete the rule at any time.</small>
      <button className={secondary} onClick={()=>send({kind:'learnPreparation',approved:true})}>Learn from three private lists</button>
    </details>:<>
      <p>{rule.stopped==='different'?'The requirements changed. Reuse stopped.':
        rule.stopped==='declined'?'You stopped reuse.':rule.stopped==='limit'?'Four uses complete. Reuse stopped.':
        claims?'Recurring requirements ready':rule.sources.length+' of 3 private lists reviewed'}</p>
      <small>Until {new Date(rule.until).toLocaleString()} · {rule.uses} of 4 uses</small>
      {!!rule.sources.length&&<details><summary>Where did this come from?</summary>
        {rule.sources.map(({index:i,slot},n)=><p key={n}>{n===2?'Test':'Example'} · {p.projects[i].title} · {p.projects[i].offers[slot].name}</p>)}
        <small>Only exact shared wording can transfer. A later manual list missing a shared requirement stops reuse.</small>
      </details>}
    </>}
      {claims&&reviewed&&<>
        <ul>{claims.map(c=><li key={c}>{c}</li>)}</ul>
        <p>Do these checks belong here? Select only the options they apply to. Check what changed. If several requirements are missing, use Review conditions instead. Earlier answers never carry over. Saving adds these words to your private project and owner download.</p>
        <form key={picked} onSubmit={event=>{
          event.preventDefault()
          const data=new FormData(event.currentTarget)
          const targets=chosen.map(slot=>({slot,name:view.rows[slot].name,
            answers:reviewed.map((_,j)=>data.get(slot+'-'+j) as Finding)}))
          if(source)send({kind:'copyEvidence',source:{index:source.index,slot:source.slot},approved:true,claims,extra,targets})
          else send({kind:'prepareEvidence',approved:true,claims,extra,targets})
        }}>
          {eligible.length>0&&claims.length<6&&<label>Another requirement for this project (optional)
            <input maxLength={108} autoComplete="off" placeholder="Permission is signed" value={addition} onChange={event=>change(event.target.value)}/>
          </label>}
          {eligible.map(o=><div className="fo-row" key={o.i}>
            <label><input type="checkbox" checked={chosen.includes(o.i)} onChange={event=>
              select(event.target.checked?[...chosen,o.i]:chosen.filter(i=>i!==o.i))}/> Check {o.name}</label>
            {chosen.includes(o.i)&&reviewed.map((c,j)=><label key={j+'-'+c}>{c}
              <select aria-label={o.name+' · '+c} name={o.i+'-'+j} defaultValue="unknown">
                <option value="unknown">Uncertain</option>
                <option value="yes">Confirmed</option>
                <option value="no">Ruled out</option>
                <option value="conflict">Conflicting reports</option>
              </select>
            </label>)}
          </div>)}
          {!eligible.length?<p>No unchecked options within the current limits.</p>:<>
            <small>Saving creates separate project checks, reopens your decision and clears this project’s saved group choice. Uncertain options stay off the shortlist. Removing the rule leaves these checks in place.</small>
            <button className="button button-primary" disabled={!chosen.length||chosen.some(i=>!eligible.some(o=>o.i===i))}>Save reviewed requirements</button>
          </>}
        </form>
        {rule&&!rule.stopped&&<button className={secondary} onClick={()=>send({kind:'declinePreparation'})}>These no longer apply · Stop reuse</button>}
      </>}
      {rule&&<button className={secondary} onClick={()=>send({kind:'forgetPreparation'})}>Delete preparation rule</button>}
  </section>
}
