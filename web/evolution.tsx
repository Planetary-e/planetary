import { useState } from 'react'
import { liveEvolution, report, type EvolveEdit } from '../src/evolution.ts'
import { describe } from '../src/procedure.ts'
import type { Portfolio } from '../src/first-owner.ts'

const secondary='button button-secondary'
const reasons={
  interrupted:'A review was interrupted. The comparison ended without replacing it.',
  regression:'The proposed pair missed a confirmed blocker. Original order restored.',
  training:'The first eight reviews did not justify testing a new order.',
  validation:'The later reviews did not show enough benefit. Original order retained.',
  limit:'The review limit was reached. Original order restored.'
}
const names={original:'Original order',ends:'First and last',reverse:'Reverse',candidate:'New order'}
const status={testing:'Testing on later reviews',ready:'Ready for your review',active:'In use',
  declined:'Kept the original order',reverted:'Regression detected · original order restored'}
export function MethodPanel({p,now,send}:{p:Portfolio,now:number,send:(cmd:EvolveEdit)=>void}){
  const [auto,allow]=useState(false)
  const [vary,setVary]=useState(false)
  const e=liveEvolution(p,now)
  return <section className="card">
    <h2>Improve how I check options</h2>
    {!e?<details><summary>Test a new procedure</summary>
      <p>Learn which two requirements to check first. Use eight resolved reviews to propose an order and four later reviews to test it. A failed check counts even when other answers are missing. Keep every requirement and every sharing decision.</p>
      <small>Only new private checklists with 3–6 items qualify. Use up to 32 resolved reviews and two versions. This saves categories, status patterns, project and option numbers and context flags locally for up to 24 hours. No model calls or messages. Delete any time.</small>
      <label><input type="checkbox" checked={auto} onChange={event=>allow(event.target.checked)}/> Apply passing methods automatically during this trial</label>
      <button className={secondary} onClick={()=>send({kind:'startEvolution',tour:false,auto,approved:true})}>Learn from future reviews</button>
      <details>
        <summary>Compare orders as I work</summary>
        <p>Try different orders on new private lists that start with all answers unknown. Use eight reviews to learn, then compare one proposal with three familiar orders over sixteen more reviews. Each order gets four turns. A different order can take more answers. In one fictional trial, 58 of 192 owners needed more answers overall. No ratings or extra requirements.</p>
        <small>One trial at a time. A pause or replacement of an unfinished list ends the trial. A passing order can run for up to eight further reviews within the same 24 hours. {auto?'Automatic use is selected above.':'You approve the result before further use.'}</small>
        <label><input type="checkbox" checked={vary} onChange={event=>setVary(event.target.checked)}/> Allow random changes to question order during this comparison</label>
        <button className={secondary} disabled={!vary} onClick={()=>{setVary(false);send({kind:'startProspective',varyOrder:true,auto,approved:true})}}>Start private comparison</button>
      </details>
      <p>Or try twelve invented reviews. Inspect the result before using it. If you apply it, future private reviews will check for regressions under the same limits.</p>
      <button className={secondary} onClick={()=>send({kind:'startEvolution',tour:true,auto:false,approved:true})}>Rehearse with fictional reviews</button>
    </details>:<>
      <p>{e.tour?'Fictional rehearsal':e.trial?'Randomized comparison':'Private trial'} · {e.stopped?'Stopped':e.auto?'Automatic adoption':'You approve changes'}</p>
      <small>{e.history.length} resolved reviews · {e.incomplete} partial reviews excluded · {e.outOfScope} unfamiliar lists skipped · Ends by {new Date(e.until).toLocaleString()}</small>
      {e.trial?.ended&&<p>{reasons[e.trial.ended]}</p>}
      {!e.stopped&&!e.generations.length&&<p>Waiting for {8-e.history.length} more resolved reviews. {e.trial?'The question order may vary.':'Keep using your usual order.'}</p>}
      {e.trial?.result&&<details><summary>Actual answers by order</summary>
        <p>Each order was tried on different reviews. Counts below include answers after the first two.</p>
        {e.trial.result.counts.map(r=><p key={r.arm}>{names[r.arm]} · {r.settled} of {r.total} settled early · {r.answers} answers</p>)}
      </details>}
      {e.generations.map((g,i)=>{
        const diagnostic=report(e,g)
        const result=g.check?.comparisons[0]
        return <div key={i} className="fo-row">
          <strong>Version {i+1} · {e.stopped?'Archived':status[g.status]}</strong>
          <p>{describe(g.plan)}</p>
          <small>Unfamiliar checklists keep the original order. Stop if a requirement fails.</small>
          {result?<p>Replaying the proposal settled {result.settled} of {result.total} later reviews · {result.gains} gains and {result.losses} possible losses against original order.</p>:
            <p>{e.history.length-g.fit} of {e.trial?16:4} later reviews checked.</p>}
          <details><summary>Why this order?</summary>
            <p>On eight earlier reviews the original order missed {diagnostic.avoidable} avoidable cases. {diagnostic.impossible} could never finish in two answers.</p>
            <p>{g.monitored} later reviews monitored. A verified loss restores original guidance. Missing answers are never inferred.</p>
            {g.check&&<p>{g.check.stability.broken} losses in {g.check.stability.probes} extra order checks. These reuse the same reviews.</p>}
            {g.check?.comparisons.map((r,j)=><p key={j}>{['Original','Both ends','Reverse','Uniform candidate'][j]} · {r.gains} guaranteed gains, {r.losses} possible losses · up to {r.questions} vs at least {r.priorQuestions} answers</p>)}
            <strong>Alternatives considered</strong>
            {g.archive.map(plan=><p key={describe(plan)}>{describe(plan)}</p>)}
          </details>
          {!e.stopped&&g.status==='ready'&&<button className={secondary} onClick={()=>send({kind:'useProcedure',generation:i+1,approved:true})}>Use this order privately</button>}
        </div>
      })}
      {!e.stopped&&<button className={secondary} onClick={()=>send({kind:'stopEvolution'})}>Stop and restore previous order</button>}
      <button className={secondary} onClick={()=>send({kind:'forgetEvolution'})}>Delete procedure trial</button>
    </>}
  </section>
}
