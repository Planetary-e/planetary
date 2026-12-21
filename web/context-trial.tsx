import { useState } from 'react'
import type { ObjectiveAction,ObjectiveView } from '../src/objective/contract.ts'
import { projectContext,topicGap } from '../src/objective/memory-context.ts'

type Props={current:NonNullable<ObjectiveView['current']>,question:string,broader:boolean,send:(action:ObjectiveAction)=>void}
const secondary='button button-secondary'

export function ContextTrial({current,question,broader,send}:Props){
  const [target,pick]=useState('')
  const [answer,edit]=useState('')
  const {pool,id:project,memoryEngine,memoryLimit}=current
  const study=current.study!,{version,phase,wins,checks,trained}=study
  const {minimum,lastCheck}=study.context!
  const training=phase==='learning'
  const choices=pool.filter(n=>n.project===project&&!n.claim&&(!training||topicGap(n,question)>0))
  const selected=choices.find(n=>n.id===target)
  const plain=projectContext(pool,question,project,'plain').snapshot
  const candidate=projectContext(pool,question,project,minimum).snapshot
  const available=!!plain.ids.length&&JSON.stringify(plain.context)!==JSON.stringify(candidate.context)
  return <>
    <p>Topic trial · {trained}/2 examples · {wins} improvements in {checks} checks</p>
    <small>Expires {new Date(study.until).toLocaleString()} · {memoryEngine} · Version {version.slice(0,8)}</small>
    {minimum>0&&<p>Suggest a topic when it adds at least {minimum} matching {minimum===1?'word':'words'} missing from the passage. One stronger match can replace the last record.</p>}
    {lastCheck&&<p role="status">Last exact answer and citation · Original {lastCheck.before?'correct':'missed'} · With topics {lastCheck.after?'correct':'missed'}</p>}
    {phase==='withdrawn'?<p>Trial stopped. A check failed or a mistake was reported. Ordinary lookup is available.</p>:
      phase==='ready'?<>
        <p>Two new questions improved without a miss. You can try this method in this project. Each use still needs your approval.</p>
        <button className={secondary} onClick={()=>send({kind:'approveMemory',project,version,approved:true})}>Make this method available</button>
      </>:phase==='active'?<>
        <p>Choose learned topics for individual lookups. Report a wrong answer to stop this method.</p>
        <button className={secondary} onClick={()=>send({kind:'reportContextMiss',project,version})}>Report a mistake and stop</button>
      </>:<>
        <p>{training?'Use a question where a project topic supplies missing context. Show two examples. This step uses no model.':
          'Test different questions and records. Two improvements and no misses are required. A wrong answer or abstention stops this trial.'}</p>
        {broader?<p>Turn off general notes first.</p>:!question?<p>Enter a question above.</p>:
          !choices.length||(!training&&!available)?<p>There is no new topic context for this question.</p>:<>
            <label>Which note answers this question?
              <select value={target} onChange={e=>{pick(e.target.value);edit('')}}>
                <option value="">Choose a project note</option>
                {choices.map(n=><option key={n.id} value={n.id}>{n.topic} · {n.text}</option>)}
              </select>
            </label>
            {selected&&(training?
              <button className={secondary} onClick={()=>send({kind:'teachContext',project,version,question,target,approved:true})}>Teach from this note</button>:
              <>
                <p>{selected.text}</p>
                <label>Exact short answer from this note<input value={answer} autoComplete="off" maxLength={160} spellCheck={false} onChange={e=>edit(e.target.value)}/></label>
                <p>Original passages</p>
                <ol className="ob-trail">{plain.context.map((t,i)=><li key={i}>{t}</li>)}</ol>
                <p>Proposed passages with topics</p>
                <ol className="ob-trail">{candidate.context.map((t,i)=><li key={i}>{t}</li>)}</ol>
                <small>Two local calls to {memoryEngine}, up to {memoryLimit} generated tokens each. Each sees your question and one list above. Your answer key and source labels stay out. The trial keeps scores and duplicate checks. If interrupted, the usage total can omit a completed call.</small>
                <button className={secondary} disabled={!answer.trim()||!selected.text.includes(answer.trim())}
                  onClick={()=>send({kind:'checkContext',project,version,question,target,answer:answer.trim(),plain,candidate,approved:true})}>Compare both answers locally</button>
              </>)}
          </>}
      </>}
    <button className={secondary} onClick={()=>send({kind:'forgetMemoryStudy',project,version})}>Erase topic trial</button>
  </>
}
