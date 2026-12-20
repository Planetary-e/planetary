import { useState } from 'react'
import review from '../benchmarks/evolver-review-v1.json' with {type:'json'}
import { action,actions } from '../src/evolver.ts'

const label={A:'Keep the list',B:'Add one requirement',C:'Rebuild the list',X:'Clarify the rules'}

// No owner state, form submission, inference, or access to project commands.
export function EvolverReview(){
  const [index,show]=useState(0)
  const [answer,choose]=useState('')
  const sample=review.examples[index]
  return <details onToggle={e=>{if(!e.currentTarget.open){show(0);choose('')}}}>
    <summary>Practice spotting changes before reusing a list</summary>
    <p>Which rules apply? A missing answer can leave a requirement in place. A replacement can make the old list misleading.</p>
    <small>Fictional practice only. Your choices stay on this screen. No AI runs here.</small>
    <p><strong>Original list</strong> · {sample.list}</p>
    <p>{sample.change}</p>
    <label>What would you do?
      <select value={answer} onChange={e=>choose(e.target.value)}>
        <option value="">Choose a next step</option>
        {actions.map(a=><option key={a} value={a}>{label[a]}</option>)}
      </select>
    </label>
    {answer&&<div aria-live="polite">
      <p>{answer===sample.expected?'That matches the example.':'Review the difference.'} {sample.explanation}</p>
      <p>Expected · {label[action(sample.expected)]}</p>
      <p>Original assistant · {label[action(sample.direct)]}<br/>Proposed method · {label[action(sample.selected)]}</p>
    </div>}
    <button type="button" className="button button-secondary" onClick={()=>{choose('');show((index+1)%review.examples.length)}}>Next fictional example</button>
    <details>
      <summary>Why keep manual review?</summary>
      <p>Evolver tried changing how the assistant checks a list. {review.summary} You still decide which conditions apply and verify each answer.</p>
      {review.rounds.map(r=><details key={r.method}>
        <summary>{r.method} · {r.correct} of 56 correct</summary>
        <p>Original assistant · {r.base} of 56. This change fixed {r.gains} and lost {r.losses}. New risky answers · {r.newUnsafe}.</p>
        <p>{r.procedure}</p>
      </details>)}
    </details>
  </details>
}
