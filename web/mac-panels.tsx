import {useEffect,useRef,useState} from 'react'
import {Checks,Learning,Memory,Notes,Outcome,People,Strategy,Tasks,type ObjectiveProps} from './objective.tsx'
import {Dependency,Procedure,SuggestedTask} from './objective-adaptation.tsx'
import {Deliverable} from './objective-review.tsx'
import {CatchUp,Guest,Intelligence} from './personal.tsx'
import {ResetWarnings} from './preflight.tsx'
import {SymbolIcon} from './mac-art.tsx'

const titles={
  custom:'Choose models',search:'Search projects',settings:'Settings',access:'Assistance & privacy',backup:'Export & recovery',
  memory:'Memory',learning:'How I learn',people:'People',plan:'Project plan',context:'Project context',
  outcome:'Review & finish',review:'Review request',email:'Test email'
}
export type Panel=keyof typeof titles
type Props=ObjectiveProps & {custom?:React.ReactNode,personal?:boolean,reply?:import('../src/eight/assistant.ts').Reply,panel:Panel,open:(panel:Panel)=>void,close:()=>void,select:(id:string)=>void}

export function Status({error,notice,busy,cancel}:Pick<ObjectiveProps,'error'|'notice'|'busy'|'cancel'>){
  if(!busy&&!error&&!notice)return null
  return <div className="mac-status" role={error?'alert':'status'}>
    {busy?<>Working… <button onClick={cancel}>Cancel</button></>:error||notice}
  </div>
}

export function MacPanel(props:Props){
  const {panel,open,close,select,view,send,welcome,busy,letter,connections,consultation,recovery}=props
  const w=view.current
  const dialog=useRef<HTMLDialogElement>(null)
  const [query,filter]=useState('')
  const results=view.goals.filter(g=>g.goal.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).reverse()
  useEffect(()=>{
    const node=dialog.current!
    node.showModal()
    if(panel==='search')node.querySelector('input')?.focus()
    return ()=>node.close()
  },[panel])
  const link=(to:Panel,label=titles[to])=><button className="mac-link" onClick={()=>open(to)}>{label}<SymbolIcon name="right"/></button>
  const project=['people','plan','context','outcome','review','email'].includes(panel)
  return <dialog ref={dialog} className="mac-panel" aria-labelledby="panel-title"
    onCancel={e=>{e.preventDefault();if(!busy)close()}} onClick={e=>{if(e.target===dialog.current&&!busy)close()}}>
    <div className="mac-content">
      <div className="mac-heading">
        <h2 id="panel-title">{panel==='review'&&props.reply?.result?'Review suggestion':titles[panel]}</h2>
        <button aria-label="Close" disabled={busy} onClick={close}><SymbolIcon name="close"/></button>
      </div>
      <Status {...props}/>
      <fieldset className="interaction ob ob-column" disabled={busy}>
        {project&&w&&<strong className="mac-caption">{w.goal}</strong>}
        {panel==='search'&&<>
          <input type="search" value={query} onChange={e=>filter(e.target.value)} placeholder="Search by objective" aria-label="Search by objective" spellCheck={false} autoComplete="off"
            onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&results.length)select(results[0].id)}}/>
          {results.map(g=><button key={g.id} className="mac-link" onClick={()=>select(g.id)}>{g.closed?'Closed · ':''}{g.goal}<SymbolIcon name="right"/></button>)}
          {!results.length&&<p>No matching projects.</p>}
        </>}
        {panel==='settings'&&<>
          <p>{props.personal?'Personal node · Close the window to keep working in the background. Quit Planetary to stop.':'Inés Vidal · Fictional workspace'}<br/>Your projects and the key to open them stay on this Mac. Keep sensitive information out until security review.</p>
          {link('access')}{link('memory')}{link('learning')}{link('backup')}
        </>}
        {panel==='custom'&&props.custom}
        {panel==='access'&&welcome}
        {panel==='review'&&(props.reply?.preview||props.reply?.result?welcome:
          <p role="status">{props.reply?.message??'No request pending. Return to the project to continue.'}</p>)}
        {panel==='backup'&&<>
          <Intelligence view={view}/>{recovery}
          <details className="card"><summary>Erase this workspace</summary>
            <p>Disconnect from ChatGPT first to revoke access at OpenAI.</p>
            <button className="button button-danger" onClick={()=>{
              if(confirm('Erase all projects, notes, contact preferences, results, learning and the local ChatGPT login?'))send({kind:'erase'})
            }}>Erase workspace</button>
          </details>
        </>}
        {panel==='memory'&&<>
          {w&&!w.closed&&link('context','Add or correct project knowledge')}
          {link('learning')}<Memory view={view} send={send}/>
        </>}
        {panel==='learning'&&<><Procedure view={view} send={send}/><Learning view={view} send={send}/></>}
        {panel==='people'&&!w&&<p>Start a project to see who could help.</p>}
        {w&&<>
          {panel==='plan'&&<>
            <div className="mac-tabs">{link('context','Context')}{link('people')}{link('outcome','Outcome')}</div>
            <Strategy work={w} send={send}/>
            <Tasks work={w} send={send}/>
            <SuggestedTask work={w} view={view} send={send}/>
            <Checks work={w} send={send}/>
          </>}
          {panel==='context'&&<>
            <ResetWarnings/>
            <CatchUp key={JSON.stringify([w.id,view.notes.map(n=>n.id),Object.keys(view.headings??{})])} view={view} send={send}/>
            <section className="card"><h2>Relevant sources</h2>{w.evidence.length?<Notes notes={w.evidence}/>:<p>No current matches.</p>}</section>
          </>}
          {panel==='people'&&<>
            <ResetWarnings/>
            {(w.canAskGuest||letter)&&link('email',letter?'Review Mira’s reply':'Ask a guest by test email')}
            <Dependency work={w} send={send}/>
            {!props.personal&&<People work={w} send={send} view={view}/>}{connections}{consultation}
          </>}
          {panel==='email'&&(letter||w.canAskGuest?<Guest view={view} send={send} letter={letter} dismiss={close} expanded/>:<p>No guest reply available. The test mailbox allows one attempt per workspace.</p>)}
          {panel==='outcome'&&<>
            <ResetWarnings/>
            {w.confirmed&&!w.closed&&w.plan.mode!=='reconsider'&&!w.catchUp.conflicts.length&&
              <Deliverable key={JSON.stringify([w.answer?.at,w.plan.strategy,w.pool.map(n=>n.id)])} view={view} send={send}/>}
            <Outcome work={w} send={send}/>
          </>}
        </>}
      </fieldset>
    </div>
  </dialog>
}
