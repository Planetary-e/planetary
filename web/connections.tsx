import { canConsult } from '../src/objective/planning.ts'
import { useState } from 'react'
import type { ConnectionAction,ConnectionState } from '../src/objective/connections.ts'
import type { ObjectiveView } from '../src/objective/contract.ts'

const button='button button-secondary'
type Props={state:ConnectionState,work:NonNullable<ObjectiveView['current']>,send:(cmd:ConnectionAction)=>void}
export function Connections({state,work,send}:Props){
  const [code,type]=useState('')
  const reveal=(window as Window & {webkit?:{messageHandlers?:{planetaryContributor?:{postMessage:(command:string)=>void}}}}).webkit?.messageHandlers?.planetaryContributor
  const project=work.id
  const {mode}=state
  if(work.closed)return null
  const privateOnly=work.dependency.owner==='solo'||!canConsult(work.goal+' '+work.criterion)
  const ready=work.confirmed&&!work.catchUp.conflicts.length&&!work.grounding?.blocked&&work.plan.mode!=='reconsider'
  if(mode==='off')return <details className="card">
    <summary>Connect to this project</summary>
    <p>One private session at a time on this computer. Use fictional information only. Saving a desktop change ends the session.</p>
    {!state.disableCompanion&&<details className="ob-inset">
      <summary>Review tasks on a companion</summary>
      <p>Open a local preview. After pairing it can read this goal, confirm your success criterion and update personal tasks for five minutes. Projects with unresolved conflicts, generated plans or participant replies stay private.</p>
      <button className={button} onClick={()=>send({kind:'connect',via:'companion',project,approved:true})}>Open companion</button>
    </details>}
    {privateOnly?<p>Keeping this work private.</p>:!ready?<p>Confirm the success criterion and resolve any holds before working with others.</p>:state.peer?<><details className="ob-inset">
      <summary>Ask a contributor on Resonance</summary>
      <p>This private local session uses Resonance on this Mac. Prepare a separate contributor view for ten minutes. Both people must agree before connecting. Approve each message separately. You can allow one clarification.</p>
      <button className={button} onClick={()=>send({kind:'connect',via:'contributor',project,approved:true})}>Prepare contributor view</button>
    </details>
    {state.workshop&&<details className="ob-inset">
      <summary>Plan a workshop with a team and an email guest</summary>
      <p>Copy just this goal to the organizer’s temporary private notebook on this computer for up to twenty minutes.</p>
      <p className="ob-tint">{work.goal}</p>
      <p>Each person decides what to share. The team’s messages and decision stay out of your personal history.</p>
      {work.goal.length>240?<small>This notebook only accepts goals up to 240 characters.</small>:
      <button className={button} onClick={()=>send({kind:'connect',via:'workshop',goal:work.goal,project,approved:true})}>Copy goal and open workshop</button>}
    </details>}</>:<p>Local Resonance is unavailable. You can still work independently.</p>}
  </details>
  return <section className="card">
    <div className="eyebrow">Private session · This computer</div>
    {mode==='pairing'?<>
      <h2>Check the companion</h2>
      <p>Use the six digits on the local preview within 90 seconds. This allows access to this project’s goal, success criterion and personal tasks for five minutes.</p>
      <form onSubmit={e=>{e.preventDefault();type('');send({kind:'pair',project,code,approved:true})}}>
        <label>Pairing code<input autoComplete="off" type="password" inputMode="numeric" maxLength={6} value={code} onChange={e=>type(e.target.value)}/></label>
        <button className="button button-primary" disabled={!/^[0-9]{6}$/.test(code)}>Allow companion</button>
      </form>
    </>:mode==='companion'?<>
      <h2>Companion connected</h2>
      <p>Open the project in the companion window. Changes appear here automatically.</p>
    </>:mode==='contributor'?<>
      <h2>Contributor session</h2>
      {reveal?<><p>Open the contributor file in a separate browser profile on this Mac. Keep the link private. The reply is temporary.</p>
        <button className={button} onClick={()=>reveal.postMessage('reveal')}>Show contributor file in Finder</button></>:<p>While the invitation is open, use <strong>contributor.html</strong> beside your private launcher in a separate browser profile. Review the exchange below. The reply is temporary.</p>}
    </>:<>
      <h2>Workshop in progress</h2>
      <p>Open the workshop folder beside your private launcher. Use the organizer and contributor open.html files in separate profiles. The guest uses test email in the venue folder.</p>
      <p>Temporary files expire by {new Date(state.until!).toLocaleTimeString()}. Closing ends both nodes and removes the local mailboxes.</p>
    </>}
    <small>Editing from the desktop or changing projects ends this session.</small>
    <button className={button} onClick={()=>send({kind:'disconnect',project,grant:state.grant!})}>{mode==='companion'?'Revoke companion':'End session'}</button>
  </section>
}
