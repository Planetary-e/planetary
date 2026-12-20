import { useState } from 'react'
import { liveEvolution, report, type EvolveEdit } from '../src/evolution.ts'
import { describe } from '../src/procedure.ts'
import type { Portfolio } from '../src/first-owner.ts'

const secondary='button button-secondary'
const status={testing:'Testing on later reviews',ready:'Ready for your review',active:'In use',
  declined:'Kept the original order',reverted:'Regression detected · original order restored'}
export function MethodPanel({p,now,send}:{p:Portfolio,now:number,send:(cmd:EvolveEdit)=>void}){
  const [auto,allow]=useState(false)
  const e=liveEvolution(p,now)
  return <section className="card">
    <h2>Improve how I check options</h2>
    {!e?<details><summary>Test a new procedure</summary>
      <p>Learn which two requirements to check first. Use eight resolved reviews to propose an order and four later reviews to test it. A failed check counts even when other answers are missing. Keep every requirement and every sharing decision.</p>
      <small>Only new private checklists with 3–6 items qualify. Use up to 32 resolved reviews and two versions. This saves categories, status patterns, project and option numbers and context flags locally for up to 24 hours. No model calls or messages. Delete any time.</small>
      <label><input type="checkbox" checked={auto} onChange={event=>allow(event.target.checked)}/> Apply passing methods automatically during this trial</label>
      <button className={secondary} onClick={()=>send({kind:'startEvolution',tour:false,auto,approved:true})}>Learn from future reviews</button>
      <p>Or try twelve invented reviews. Inspect the result before using it. If you apply it, future private reviews will check for regressions under the same limits.</p>
      <button className={secondary} onClick={()=>send({kind:'startEvolution',tour:true,auto:false,approved:true})}>Rehearse with fictional reviews</button>
    </details>:<>
      <p>{e.tour?'Fictional rehearsal':'Private trial'} · {e.stopped?'Stopped':e.auto?'Automatic adoption':'You approve changes'}</p>
      <small>{e.history.length} resolved reviews · {e.incomplete} partial reviews excluded · {e.outOfScope} unfamiliar lists skipped · Ends by {new Date(e.until).toLocaleString()}</small>
      {!e.generations.length&&<p>Waiting for {8-e.history.length} more resolved reviews. Keep using your usual order.</p>}
      {e.generations.map((g,i)=>{
        const diagnostic=report(e,g)
        const result=g.check?.comparisons[0]
        return <div key={i} className="fo-row">
          <strong>Version {i+1} · {e.stopped?'Archived':status[g.status]}</strong>
          <p>{describe(g.plan)}</p>
          <small>Unfamiliar checklists keep the original order. Stop if a requirement fails.</small>
          {result?<p>Settled {result.settled} of {result.total} later reviews · {result.gains} gains and {result.losses} possible losses against original order.</p>:
            <p>{e.history.length-g.fit} of 4 later reviews checked.</p>}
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
