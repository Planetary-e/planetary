import { ConditionCheck } from './condition-check.tsx'
import { Preflight } from './preflight.tsx'
import { useState } from 'react'
import { claimTopic,describeClaim,type Claim,type SaveClaim } from '../src/objective/claim.ts'
import type { ObjectiveAction,ObjectiveView } from '../src/objective/contract.ts'

type Props={view:ObjectiveView,send:(action:ObjectiveAction)=>void}
const secondary='button button-secondary'
const blank:Claim={subject:'',object:'',quote:'',status:'uncertain'}
const periods=[1,7,30,365] as const
const label=(n:number)=>n===1?'One day':n+' days'

export function MemoryWriter({view,send}:Props){
  const w=view.current!
  const [speaker,who]=useState(''),[text,edit]=useState(''),[source,locate]=useState('')
  const [replace,correct]=useState('')
  const [manual,setManual]=useState(false)
  const [dismissed,dismiss]=useState<number>()
  const input={speaker:speaker.trim(),text:text.trim().replace(/\s*\r?\n\s*/g,' ')}
  const proposed=view.proposal&&dismissed!==view.now&&view.proposal.input.speaker===input.speaker&&
    view.proposal.input.text===input.text?view.proposal:undefined
  const previous=view.notes.filter(n=>n.claim&&n.project===w.id)
  const prior=previous.find(n=>n.id===replace)
  function reset(){
    dismiss(view.now)
    setManual(false)
  }
  function clear(){reset();who('');edit('');locate('');correct('')}
  const ready=!!input.speaker&&!!input.text
  return <details className="ob-inset">
    <summary>Remember a statement</summary>
    <p>Use one authorized fictional excerpt. Leave out private correspondence. A report of permission never gives Planetary permission to act.</p>
    {!!previous.length&&<label>Record to replace<select value={replace} onChange={e=>{clear();correct(e.target.value)}}>
      <option value="">Keep existing records</option>
      {previous.map(n=><option key={n.id} value={n.id}>{n.source} · {n.claim!.subject} · {n.claim!.object}</option>)}
    </select></label>}
    {prior&&<p>Saving will remove this earlier statement and may invalidate work based on it. {prior.text}</p>}
    <label>Who said this?<input value={speaker} maxLength={36} autoComplete="off" spellCheck={false} onChange={e=>{reset();who(e.target.value)}}/></label>
    <label>Original words<textarea rows={3} value={text} maxLength={600} autoComplete="off" spellCheck={false} onChange={e=>{reset();edit(e.target.value)}}/></label>
    <label>Source label<input value={source} maxLength={50} autoComplete="off" spellCheck={false} onChange={e=>locate(e.target.value)} placeholder="Meeting note, 3 May"/></label>
    {w.memoryLimit>0&&<>
      {ready&&<Preflight view={view} preview={{kind:'write',...input}} matched={!!proposed}/>}
      <small>Only the speaker and original words go to {w.memoryEngine} on this device. One call, up to {w.memoryLimit} tokens. Nothing is saved as memory until you choose.</small>
      <button className={secondary} disabled={!ready} onClick={()=>{
        reset()
        send({kind:'proposeClaim',project:w.id,input,approved:true})
      }}>Suggest a record</button>
      {ready&&!manual&&!proposed&&<ConditionCheck speaker={input.speaker} view={view} send={send} role="write" ids={[]} evidence={[input.text]}/>}
    </>}
    <button className={secondary} disabled={!ready} onClick={()=>{dismiss(view.now);setManual(true)}}>Enter it myself</button>
    <button className={secondary} onClick={clear}>Clear statement</button>
    {proposed&&!proposed.claim&&<p role="status">No reliable excerpt was found. Select the words yourself.</p>}
    {ready&&(manual||proposed)&&<Review key={manual?'manual':String(view.now)}
      initial={{...blank,...proposed?.claim}} source={source.trim()} input={input} replace={replace} view={view} send={send}/>}
    <small>Source labels and saved details are in your private export. The full excerpt is used to check the selected words. Clear unsaved fields or reload when finished.</small>
  </details>
}

function Review({initial,input,replace,source,view,send}:Props&Pick<SaveClaim,'input'|'replace'|'source'>&{initial:Claim}){
  const [claim,update]=useState(initial)
  const [evidence,allow]=useState(false)
  const [days,keep]=useState<SaveClaim['days']>(7)
  const [validDays,limit]=useState<SaveClaim['days']>(1)
  const project=view.current!.id
  const use=evidence&&claim.status!=='uncertain'?'evidence':'inspect'
  const preview=describeClaim({...claim,speaker:input.speaker,use})
  const conflicts=use==='evidence'&&view.notes.some(n=>n.project===project&&n.id!==replace&&n.claim?.use==='evidence'&&
    n.state!=='outdated'&&n.topic===claimTopic(claim)&&n.text!==preview)
  const fields=['subject','object','quote'] as const
  const valid=claim.quote.includes(claim.subject)&&claim.quote.includes(claim.object)&&fields.every(k=>claim[k]&&claim[k].trim()===claim[k]&&input.text.includes(claim[k]))
  return <div className="ob-tint">
    <strong>Check the meaning</strong>
    <p>Copy exact words, including limits and exceptions. Decide for yourself whether this was a refusal. A speaker may be quoting someone else.</p>
    {fields.map((k,i)=><label key={k}>{['Who or what is this about?','Which item or action?','Supporting words'][i]}
      <input value={claim[k]} autoComplete="off" spellCheck={false} maxLength={k==='quote'?160:48}
        onChange={e=>{allow(false);update({...claim,[k]:e.target.value})}}/></label>)}
    <label>How was it stated?<select value={claim.status} onChange={e=>{allow(false);update({...claim,status:e.target.value as Claim['status']})}}>
      <option value="uncertain">Uncertain or proposed</option>
      <option value="asserted">Confirmed a positive statement</option>
      <option value="denied">Refused, denied or withdrew</option>
    </select></label>
    <label>Keep record for<select value={days} onChange={e=>{
      const n=Number(e.target.value) as SaveClaim['days']
      keep(n);if(validDays>n)limit(n)
    }}>{periods.map(n=><option value={n} key={n}>{label(n)}</option>)}</select></label>
    <label>Current from now for<select value={validDays} onChange={e=>limit(Number(e.target.value) as SaveClaim['days'])}>
      {periods.filter(n=>n<=days).map(n=><option value={n} key={n}>{label(n)}</option>)}</select></label>
    {claim.status!=='uncertain'&&<label className="ob-scope"><input type="checkbox" checked={evidence}
      onChange={e=>allow(e.target.checked)}/>Use in this project's brief and approved local reasoning</label>}
    <p>{valid?preview:'Copy one exact passage containing both the subject and the item.'}</p>
    {!source&&<small>Add a source label before saving.</small>}
    {conflicts&&<p role="alert">This differs from another current record. Both will be withheld from answers until resolved.</p>}
    <small>{use==='inspect'?'Private inspection only.':'Only for this objective while current.'} You confirm the attribution. No authority to act or contact anyone.</small>
    <button className="button button-primary" disabled={!valid||!source} onClick={()=>send({kind:'saveClaim',project,
      approved:true,input,claim,source,use,days,validDays,replace})}>{replace?'Confirm replacement':'Save reviewed statement'}</button>
  </div>
}
