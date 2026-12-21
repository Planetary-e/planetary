import { useState } from 'react'
import { breakEven,trialScope,trialVerdict } from '../src/objective/qualification.ts'
import type { Note,ObjectiveAction,ObjectiveView } from '../src/objective/contract.ts'

type Props={current:NonNullable<ObjectiveView['current']>,question:string,notes:Note[],
  plain:boolean,send:(action:ObjectiveAction)=>void}
const secondary='button button-secondary'

export function ReaderTrial({current,question,notes,plain,send}:Props){
  const [answer,edit]=useState('')
  const [support,select]=useState<string[]>([])
  const project=current.id,{version,until,phase,pilot,monitored}=current.study!
  const {stats,baselineHits}=pilot!
  const {quick,thinking,checks,failed}=stats
  const gap=checks===3
  const recovery=breakEven(stats)
  const preview={context:notes.map(n=>n.text),ids:notes.map(n=>n.id)}
  const base={project,version,question,preview,approved:true} as const
  const canCompare=gap||!!answer.trim()&&notes.some(n=>support.includes(n.id)&&n.text.includes(answer.trim()))
  const canUse=phase==='active'
  return <>
    <p><strong>Try a lighter reader</strong> · {checks}/4 checks · {monitored} later uses</p>
    <small>Expires {new Date(until).toLocaleString()}. Changing memory settings can erase this trial.</small>
    {checks>0&&<ul className="ob-trail">
      <li>Quick · {checks-Number(failed)} correct · {quick.output} generated tokens · {(quick.ms/1000).toFixed(1)} s</li>
      <li>Thinking · {baselineHits} correct · {thinking.output} generated tokens · {(thinking.ms/1000).toFixed(1)} s</li>
    </ul>}
    {recovery&&phase!=='withdrawn'&&<small>At these averages, recovering the cost of all eight test calls would take about {recovery.callsForTime} quick lookups for time and {recovery.callsForTokens} for generated tokens. This estimate excludes your effort.</small>}
    {phase==='withdrawn'?<p>Trial stopped. {failed?'Quick missed an expected answer or clarification.':trialVerdict(stats)==='withdrawn'?'The measured savings were too small.':'A problem was reported or the output was invalid.'} Your usual reader is unchanged.</p>:
      phase==='ready'?<>
        <p>Quick passed all four checks with fewer tokens and less time. It can still invent an answer when evidence is missing.</p>
        <button className={secondary} onClick={()=>send({kind:'approveMemory',project,version,approved:true})}>Offer quick reading for this project</button>
      </>:<>
        {canUse?<p>Choose quick separately for each new question. Check the original facts yourself.</p>:
          <p>Try three questions with different leading facts, then one with a missing answer. Quick must pass every check, run faster overall and use at least 25% fewer generated tokens.</p>}
        {!plain?<p>Turn off general notes, labels, topics and the second reading to test plain project facts.</p>:
          !trialScope(question,notes,project)?<p>Ask a question where one of three or four confirmed project facts matches more words than the others, with at least two matches.</p>:
          canUse?<button className={secondary} onClick={()=>send({kind:'useReader',...base})}>Read once with Gemma quick · up to 192 tokens</button>:
          <>
            {gap?<p>Use a new question these records cannot answer. Check that the model asks for clarification.</p>:<>
              <p>Choose one or two records needed for the answer.</p>
              {notes.map(n=><label className="ob-scope" key={n.id}>
                <input type="checkbox" checked={support.includes(n.id)} disabled={support.length===2&&!support.includes(n.id)}
                  onChange={e=>select(e.target.checked?[...support,n.id]:support.filter(id=>id!==n.id))}/>{n.text}
              </label>)}
              <label>Exact answer from the selected records<input maxLength={160} value={answer} autoComplete="off"
                spellCheck={false} onChange={e=>edit(e.target.value)}/></label>
            </>}
            <small>Both local readers see your question and the displayed passages. Your answer key stays out. Up to 448 and 192 generated tokens. A miss ends this trial.</small>
            <button className={secondary} disabled={!canCompare} onClick={()=>send({kind:'compareReader',...base,
              answer:gap?'':answer.trim(),support:gap?[]:support})}>{gap?'Compare on missing information':'Compare readers locally'}</button>
          </>}
        {canUse&&<button className={secondary} onClick={()=>send({kind:'stopReader',project,version})}>Report a mistake and stop quick reading</button>}
      </>}
    <button className={secondary} onClick={()=>send({kind:'forgetMemoryStudy',project,version})}>Erase reader trial</button>
  </>
}
