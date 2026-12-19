import { useState } from 'react'
import { assessment, canTry, pairs, type ComparisonEdit } from '../src/outcome-learning.ts'
import { names, options, skills, type guide, type Skill, type Choice } from '../src/guidance.ts'
import type { current, Portfolio } from '../src/first-owner.ts'

const secondary='button button-secondary'
type Props={config:ReturnType<typeof guide>,send:(cmd:ComparisonEdit)=>void}

export function ResultSettings({config,send,projects}:Props&{projects:Portfolio['projects']}){
  const [skill,setSkill]=useState<Skill>('decomposition')
  const [adaptive,setAdaptive]=useState(true)
  const switchOrder=skill==='clarification'&&adaptive
  const c=config.comparison
  return <section className="card">
    <h2>Learn from results</h2>
    {!c?<details><summary>Compare two approaches</summary>

      <form onSubmit={e=>{
        e.preventDefault()
        const usual=new FormData(e.currentTarget).get('usual') as Choice
        send({kind:'compareResults',skill,usual,adaptive:switchOrder,approved:true})
      }}>
        <label>What to compare<select value={skill} onChange={e=>setSkill(e.target.value as Skill)}>
          {skills.map(s=><option key={s} value={s}>{names[s]}</option>)}
        </select></label>
        {skill==='clarification'&&<label>How to learn<select value={adaptive?'switch':'pairs'}
          onChange={e=>setAdaptive(e.target.value==='switch')}>
          <option value="switch">Change order after a miss</option>
          <option value="pairs">Compare four projects</option>
        </select></label>}
        <p>{switchOrder?'Start with your usual order. Keep it after a success and switch after a miss, for up to eight attempts. Answering yes or no on an eligible private question starts each attempt automatically. Only your explicit result changes the order.':
          'Try your usual approach, the alternative twice, then your usual approach again on four different projects. Two wins can change your suggested starting point. Choose whether to start each attempt.'}</p>
        <label>My usual approach<select key={skill} name="usual">
          {pairs[skill].map(v=><option key={v} value={v}>{options[v]}</option>)}
        </select></label>
        <small>Only your project number, approach, completion report, dates and private answer count enter this comparison. No notes or messages. You can stop or delete at any time.</small>
        <button className={secondary}>Allow comparison for up to 24 hours</button>
      </form>
    </details>:<>
      <p>{names[c.skill]} · {options[c.usual]} versus {options[c.alternative]}</p>
      <small>Ends by {new Date(c.until).toLocaleString()}. Changing a project during its attempt or skipping a result stops the comparison.</small>
      <details><summary>Review {c.results.length} results · {c.skipped} skipped</summary>
        <small>Corrections stop the trial and remove any recommendation. They do not rewrite project notes.</small>
        {c.results.map((r,row)=><div className="fo-row" key={row}>
          <strong>{projects[r.index].title} · {options[r.method]}</strong>
          <p>{r.completed?'Completed':'Fell short'} · {r.checks} private answers</p>
          <button className={secondary} onClick={()=>send({kind:'correctResult',row,completed:!r.completed,approved:true})}>
            {r.completed?'Correct to fell short':'Correct to completed'}
          </button>
        </div>)}
      </details>
      {!c.stop&&<button className={secondary} onClick={()=>send({kind:'restoreProcedure'})}>Stop and restore guidance</button>}
      <button className={secondary} onClick={()=>send({kind:'forgetResults'})}>Delete comparison</button>
    </>}
  </section>
}

const reasons={
  restored:'Stopped by you.',corrected:'A result was corrected. The earlier recommendation was withdrawn.',
  regression:'The suggested approach fell short. Your previous guidance is restored.',
  incomplete:'An attempt was skipped or changed. It was not counted as a failure.'
}
export function ResultCard({config,send,p,index,view}:Props&{p:Portfolio,index:number,view:ReturnType<typeof current>}){
  const c=config.comparison
  if(!c)return null
  const {next,promoted}=assessment(c)
  const pending=c.pending
  const progress=c.adaptive?(next?'Question order · Attempt '+(c.results.length+1)+' of 8':'Question order trial ended'):promoted?'Suggested after two comparisons':c.stop||!next?'Comparison ended':'Comparison · '+(c.results.length+1)+' of 4'
  return <section className="card" aria-live="polite">
    <p className="eyebrow">{progress}</p>
    {c.stop?<p>{reasons[c.stop]}</p>:<>
      {c.adaptive&&next&&c.results.length>0&&<p>{c.results.at(-1)?.completed?
        'You completed the last attempt. Try the same order again.':'The last attempt fell short. Try the opposite order.'}</p>}
      {promoted&&<p>You reported completing both projects with {options[c.alternative]} and neither with {options[c.usual]}. Four projects are limited evidence. A failed follow-up restores the earlier guidance.</p>}
      {pending?pending.index!==index?<p>Finish or skip your attempt in {p.projects[pending.index].title}.</p>:<>
        <h2>Trying {options[pending.method]}</h2>
        <p>Use this approach and record whether you reached your objective. No message is sent.</p>
        {!view.project.decision&&(c.skill!=='clarification'||pending.checks>0)&&<button className={secondary}
          onClick={()=>send({kind:'failedAttempt',method:pending.method,approved:true})}>I tried it and fell short before deciding</button>}
        <button className={secondary} onClick={()=>send({kind:'skipProcedure'})}>Skip and stop comparison</button>
      </>:!next?<p>{c.adaptive?'Eight attempts recorded. Your previous guidance is restored.':promoted?'Follow-up complete.':'No repeated advantage. Your usual guidance stays in place.'}</p>:
        canTry(c,index,view,config.time)?<>
          <p>{promoted?'Optional follow-up':'Next approach'} · {options[next]} for {view.project.title}</p>
          {c.adaptive?config.automatic?<p>Answer yes or no below to start automatically. No result is assumed.</p>:
            <p>Your manual choice takes priority for this revision.</p>:
            <button className={secondary} onClick={()=>send({kind:'tryProcedure',method:next,approved:true})}>Try this approach</button>}
        </>:<p>Choose another open project{c.skill==='clarification'?' with at least two unresolved private checks on the same contender':''}.</p>}
    </>}
    <small>Review or delete this comparison under Learn from results.</small>
  </section>
}
