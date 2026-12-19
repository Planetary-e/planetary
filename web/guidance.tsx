import { useState } from 'react'
import { active, breakdown, names, options, skills, type Choice, type GuideEdit, type Skill, type Trial, type guide } from '../src/guidance.ts'
import { files, type current } from '../src/first-owner.ts'

type Settings={config:ReturnType<typeof guide>,send:(cmd:GuideEdit)=>void}
const secondary='button button-secondary'
function progress(t:Trial){
  const a=t.attempt
  if(a.stop)return 'Stopped · '+a.stop+(t.previous||a.stop==='restored'?'':' · one new trial possible')
  if(active(a))return 'Active · '+a.gains+' gains over the default'
  return a.rule?'Checking later choices · '+a.checks+'/2':'Learning · '+a.examples.length+'/2 choices'
}

export function PracticeSettings({config,send}:Settings){
  const remaining=skills.filter(s=>!config.trials?.[s])
  return <section className="card">
    <h2>Personalize project guidance</h2>
    <p>Choose what can adapt across your private projects for up to 24 hours. No model or messages.</p>
    <details><summary>How learning works</summary>
      <p>Choosing a view or question order records a preference, your project number, its revision and whether it is due in 48 hours. No project text is copied. Only the first choice per revision counts.</p>
      <p>Two examples propose a rule. Two later choices must agree and beat the original at least once. The rule can then change your starting view or question order. A different choice stops it. One fresh trial is allowed. Restore stops retries.</p>
    </details>
    {remaining.length>0&&<form key={remaining.join()} onSubmit={e=>{
      e.preventDefault()
      const chosen=new FormData(e.currentTarget).getAll('skill') as Skill[]
      if(chosen.length)send({kind:'allowGuidance',skills:chosen,approved:true})
    }}>
      {remaining.map(skill=><label key={skill}><input type="checkbox" name="skill" value={skill}/> {names[skill]}</label>)}
      <button className={secondary}>Allow selected trials</button>
    </form>}
    {skills.map(skill=>{
      const t=config.trials?.[skill]
      if(!t)return null
      const {rule}=t.attempt
      return <details key={skill}><summary>{names[skill]} · {progress(t)}</summary>
        <p>Trial {t.previous?2:1} · until {new Date(t.until).toLocaleString()}</p>
        {t.previous&&<small>Earlier trial stopped · {t.previous.stop} · {t.previous.hits}/{t.previous.checks} later matches</small>}
        {rule&&<p>Usual choice · {options[rule.normal]}<br/>Due within 48 hours · {options[rule.urgent]}</p>}
        <small>{t.attempt.hits} of {t.attempt.checks} later matches · {t.attempt.losses} losses against the default. Unavailable choices use the default.</small>
        {t.attempt.stop!=='restored'&&<button className={secondary} onClick={()=>send({kind:'restoreGuidance',skill})}>Restore default</button>}
        <button className={secondary} onClick={()=>send({kind:'forgetGuidance',skill})}>Forget this trial</button>
      </details>
    })}
    {config.trials&&<button className={secondary} onClick={()=>send({kind:'forgetGuidance',skill:'all'})}>Forget all guidance trials</button>}
  </section>
}

export function Order({config,send,skill,manual,choose}:Settings&{skill:Skill,manual?:Choice,choose?:(c:Choice)=>void}){
  if(config.trying)return null
  const trial=config.trials?.[skill]?.attempt.stop==='restored'?undefined:config.trials?.[skill]
  if(config.choices[skill].length<2||(!trial&&!choose))return null
  return <div role="group" aria-label={names[skill]} className="fo-guidance">
    {config.choices[skill].map(choice=><button type="button" className={secondary}
      aria-pressed={choice===(trial?config.select(skill):manual)} key={choice}
      onClick={()=>trial?send({kind:'useGuidance',skill,choice,urgent:config.urgent}):choose?.(choice)}>
      {options[choice]}
    </button>)}
  </div>
}

export function GuideCard({config,send,view,index}:Settings&{view:ReturnType<typeof current>,index:number}){
  const [manual,setManual]=useState<Partial<Record<Skill,Choice>>>({})
  if(!config.open)return null
  const focus=config.trying??config.advised
  const compared=focus?config.comparison?.skill:undefined
  const learning=skills.filter(s=>config.trials?.[s]&&config.trials[s]?.attempt.stop!=='restored')
  if(!learning.length&&(!compared||compared==='clarification'))return null
  const selected=(skill:Skill)=>compared===skill||learning.includes(skill)?config.select(skill):manual[skill]??config.select(skill)
  const menu=(skill:Skill)=><Order config={config} send={send} skill={skill} manual={selected(skill)}
    choose={choice=>setManual({...manual,[skill]:choice})}/>
  const route=compared==='decomposition'?'plan':compared==='retrieval'?'recall':selected('routing')
  const records=selected('retrieval')
  const {project,best,ask,available,valid}=view
  return <section className="card">
    <p className="eyebrow">Private guidance · Start here</p>
    {!compared&&menu('routing')}
    {route==='compare'?<>
      <p>{best?best.name+' · reach '+best.reach+' within €'+available+'.':'No verified option yet. Check your limits and required facts.'}</p>
      {ask&&!valid&&<p>{ask.name} could improve the result if its remaining requirements hold.</p>}
    </>:route==='recall'?<>
      {!compared&&menu('retrieval')}
      {records==='history'&&project.history?.length?project.history.map((d,i)=><p key={i}>{d.name} · {d.next} · {d.outcome??'No outcome recorded'}</p>):
        records==='quotes'?view.rows.map(row=><p key={row.i}>{row.name} · {row.source} · {row.issues.join(', ')||(row.pending?'Needs verification':'Eligible')}</p>):
        files[index].map(line=><p key={line}>{line}</p>)}
    </>:<>
      {!compared&&menu('decomposition')}
      {breakdown(view,selected('decomposition')).map(group=><div key={group.title}>
        <p><strong>{group.title}</strong></p><ol>{group.steps.map(s=><li key={s}>{s}</li>)}</ol>
      </div>)}
    </>}
    {compared?<small>Private comparison · No commitment made.</small>:
      <small>Learning from explicit choices in {learning.map(s=>names[s].toLowerCase()).join(', ')}. No commitments made.</small>}
  </section>
}
