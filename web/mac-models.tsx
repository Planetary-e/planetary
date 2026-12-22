import {useState} from 'react'
import {allLocal,hybrid,localModel,localNames,macRoles,roleTasks,type Assignments} from '../src/eight/mac-roles.ts'
import type {Assistance,AssistAction,Reply} from '../src/eight/assistant.ts'

const labels={
  talker:['Talker','Replies while you work'],
  judge:['Judge','Chooses the next step'],
  doer:['Doer','Develops the answer'],
  reviewer:['Reviewer','Checks the draft and asks for fixes']
}

type Props={info:Assistance,reply?:Reply,welcome:React.ReactNode,
  send:(a:AssistAction)=>Promise<boolean|undefined>,close:()=>void,access:()=>void}

export function ModelChoices({info,send,reply,welcome,close,access}:Props){
  const {config,device,auth,candidates}=info
  const local=device.local.filter(localModel)
  const [values,set]=useState<Assignments>(()=>config.assignments??allLocal(local[0]??'gemma'))
  if(reply?.preview)return <div>{welcome}</div>
  const options=macRoles.map(key=>{
    const value=values[key]
    const task=key==='doer'||key==='reviewer'?roleTasks[key]:undefined
    const [label,description]=labels[key]
    const selected=candidates.find(r=>r.id===value)
    const check=selected?.checks.find(c=>c.role===task)
    const available=local.includes(value as typeof local[number])||!!check
    const usable=available&&(!check||check.usable)
    return {usable,field:<div key={key} className="role-choice">
      <label htmlFor={'model-'+key}><strong>{label}</strong><small>{description}</small></label>
      <select aria-label={label} id={'model-'+key} value={value} onChange={e=>set({...values,[key]:e.target.value})}>
        {!available&&<option value={value} disabled>Unavailable</option>}
        {local.map(id=><option key={id} value={id}>{localNames[id]} · Local</option>)}
        {task&&candidates.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}
      </select>
      {task&&check&&!check.usable&&(check.allowed?
        <button className="mac-link" onClick={()=>send({kind:'assist',request:{op:'checkRole',role:task,id:value}})}>Review a fictional check for {label}</button>:
        <small>Sharing is disabled for this responsibility.</small>)}
    </div>}
  })
  return <section className="role-editor">
    <p>Conversation and routing stay on this Mac. Choose who drafts and checks the answer.</p>
    {options.map(x=>x.field)}
    {!local.length&&<p role="alert">Custom requires a compatible local model.</p>}
    <div className="mac-tabs">
      {auth.state==='authorized'&&!auth.models.length&&<button className="mac-link" onClick={()=>send({kind:'assist',request:{op:'models'}})}>Load ChatGPT models</button>}
      {info.server&&!candidates.some(r=>r.source==='server')&&<button className="mac-link" onClick={()=>send({kind:'assist',request:{op:'server'}})}>Load server models</button>}
      <button className="mac-link" onClick={access}>{auth.state==='disconnected'?'Connect ChatGPT':'Account & privacy'}</button>
    </div>
    {reply?.message&&<p role="status">{reply.message}</p>}
    <small>{hybrid(values)?'Only your current message and generated drafts or feedback can be shared. Review and approve each external call. No saved notes or history.':
      'All four roles run locally. Switching between models can slow down a reply.'}</small>
    <div className="mac-tabs">
      <button className="button button-primary" disabled={info.unavailable||options.some(x=>!x.usable)} onClick={async()=>{
        if(await send({kind:'assist',request:{op:'custom',assignments:values,approved:true}}))close()
      }}>Use Custom</button>
      <button className="mac-link" onClick={close}>Cancel</button>
    </div>
  </section>
}
