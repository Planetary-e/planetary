import type { ObjectiveAction,ObjectiveView } from '../src/objective/contract.ts'
type Send=(action:ObjectiveAction)=>void
type Work=NonNullable<ObjectiveView['current']>
const secondary='button button-secondary'
const primary='button button-primary'
const danger='button button-danger'

export function Dependency({work,send}:{work:Work,send:Send}){
  const {need,owner,why,assessment,canReview}=work.dependency
  if(work.plan.mode==='reconsider')return null
  return <section className="card">
    <p className="eyebrow">{owner?'Your decision':assessment?'Local AI suggestion':'Initial estimate · No AI'}</p>
    <h2>{need==='solo'?'Start on your own':need==='outside'?'Someone else may be needed':'Does this need another person?'}</h2>
    <p>{why}</p>
    {assessment&&<>
      {assessment.evidence&&<blockquote>{assessment.evidence}</blockquote>}
      <small>{work.dependency.previousEngine} · {(assessment.ms/1000).toFixed(1)} seconds · {assessment.input} input and {assessment.output} output tokens</small>
    </>}
    {need==='outside'&&!work.contacts.length&&!work.replies.length&&<p>No current offer. Identify the missing skill or decision before depending on anyone.</p>}
    {canReview&&<>
      <div className="actions">
        {owner!=='solo'&&<button className={secondary} onClick={()=>send({kind:'need',need:'solo'})}>I can finish alone</button>}
        {owner!=='outside'&&<button className={secondary} onClick={()=>send({kind:'need',need:'outside'})}>I need someone</button>}
        {(owner||assessment)&&<button className={secondary} onClick={()=>send({kind:'need',need:'reset'})}>Reset assessment</button>}
      </div>
      <small>No one is contacted. Changing the scope removes a previous AI draft and any added verification suggestion. Your choice guides the plan and any learning you enable.</small>
      {!owner&&work.dependency.enabled&&<details className="ob-inset">
        <summary>Check with local AI</summary>
        <p>One offline {work.dependency.engine} call (up to {work.dependency.limit} generated tokens) with just the following text. No directory, memory, or messages. Up to two minutes.</p>
        <p>{work.goal}</p>
        <p>{work.criterion||'No criterion yet.'}</p>
        <button className={secondary} onClick={()=>send({kind:'reviewNeed',goal:work.goal,criterion:work.criterion,approved:true})}>Check who is needed</button>
      </details>}
    </>}
  </section>
}

export function Procedure({view,send}:{view:ObjectiveView,send:Send}){
  const study=view.procedure
  const c=study?.candidate
  return <details className="card">
    <summary>Learn a verification step</summary>
    <p>Planetary can spot a check you add to different projects. It can suggest that step with the next project’s success criterion.</p>
    <small>Only new projects count. For seven days, keep up to 24 local examples of the wording around your criterion, a private comparison code and whether help is needed. No messages or model tasks. A suggestion can never run or send anything.</small>
    {!study?<button className={secondary} onClick={()=>send({kind:'startProcedure',approved:true})}>Learn from checks I add</button>:<>
      <p>{study.stopped?'Stopped':c?.paused?'Paused':'Observing'} · {study.count} of 24 outcomes · Clears {new Date(study.until).toLocaleString()}</p>
      {study.lastFailure&&<p role="status">Version {study.lastFailure.version} {study.lastFailure.active?'withdrawn':'discarded'} after {study.lastFailure.reason==='outcome'?'a setback.':'a check was omitted or changed.'}</p>}
      {!study.stopped&&<>
        {c?<div className="ob-tint">
          <strong>Verification step {c.version} · {c.active?'In use':c.paused?'Paused':c.ready?'Ready for approval':'Testing privately'}</strong>
          <p>For projects {c.outside?'that need another person':'you can finish independently'}.</p>
          <p>{c.trained} examples · {c.checks} later matches · {c.accepted} subsequent uses</p>
          {c.ready?<><blockquote>{c.prefix}<strong>[new success criterion]</strong>{c.suffix}</blockquote>
            {c.active&&<button className={secondary} onClick={()=>send({kind:'procedure',action:{kind:'pause',version:c.version}})}>Pause suggestions and learning</button>}
            {!c.active&&<button className={primary} onClick={()=>send({kind:'procedure',action:{kind:c.paused?'resume':'approve',version:c.version,approved:true}})}>{c.paused?'Resume verification step':'Approve verification step'}</button>}</>:
            <p>Continue working as usual. A different project must independently confirm the wording before review.</p>}
        </div>:<p>Add a check containing the exact confirmed criterion to two successful projects. Keep the words around it the same. Only simple verification language is eligible.</p>}
        {study.count>0&&<button className={secondary} onClick={()=>send({kind:'procedure',action:{kind:'undo'}})}>Undo last check example</button>}
        <button className={secondary} onClick={()=>send({kind:'procedure',action:{kind:'stop'}})}>Stop suggesting checks</button>
      </>}
      <button className={danger} onClick={()=>send({kind:'forgetProcedure'})}>Forget verification learning</button>
      <small>Stopping or forgetting keeps tasks you already added to your projects.</small>
    </>}
  </details>
}

export function SuggestedTask({work,view,send}:{work:Work,view:ObjectiveView,send:Send}){
  const text=work.suggestedTask,c=view.procedure?.candidate
  if(!c||!text)return null
  return <section className="card">
    <p className="eyebrow">From your projects · Verification step {c.version}</p>
    <h2>One more check?</h2>
    <p>{text}</p>
    <small>Only added to the private report if you choose it. Skipping it on completion withdraws the suggestion for future projects.</small>
    <button className={primary} onClick={()=>send({kind:'useTask',version:c.version,text})}>Add this check</button>
  </section>
}
