import {computer} from './desktop.ts'
import {useState} from 'react'
import {allLocal,hybrid,localModel,localNames,macRoles,roleNames,roleTasks,type Assignments} from '../src/eight/mac-roles.ts'
import type {Assistance,AssistAction,Reply} from '../src/eight/assistant.ts'

const descriptions={
  talker:'Understands and replies to your message',
  judge:'Suggests the next step',
  doer:'Develops the answer',
  reviewer:'Checks the draft and asks for fixes'
}

type Props={info:Assistance,reply?:Reply,welcome:React.ReactNode,
  send:(a:AssistAction)=>Promise<boolean|undefined>,close:()=>void,access:()=>void}

export function ModelChoices({info,send,reply,welcome,close,access}:Props){
  const {config,device,auth,candidates}=info
  const local=device.local.filter(localModel)
  const [values,set]=useState<Assignments>(()=>config.assignments??(local.length?allLocal(local[0]):
    {talker:'',judge:'',doer:'',reviewer:''}))
  if(reply?.preview)return <div>{welcome}</div>
  const options=macRoles.map(key=>{
    const value=values[key]
    const task=roleTasks[key]
    const label=roleNames[key]
    const selected=candidates.find(r=>r.id===value)
    const check=selected?.checks.find(c=>c.role===task)
    const available=localModel(value)?local.includes(value):!!check
    const usable=available&&(!check||check.usable)
    return {available,usable,field:<div key={key} className="role-choice">
      <label htmlFor={'model-'+key}><strong>{label}</strong><small>{descriptions[key]}</small></label>
      <select aria-label={label} id={'model-'+key} value={value} onChange={e=>set({...values,[key]:e.target.value})}>
        {!available&&<option value={value} disabled>{value?'Unavailable':'Choose a model'}</option>}
        {local.map(id=><option key={id} value={id}>{localNames[id]} · Local</option>)}
        {candidates.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}
      </select>
      {check&&!check.usable&&(check.allowed?
        <button className="mac-link" onClick={()=>send({kind:'assist',request:{op:'checkRole',role:task,id:value}})}>Review a fictional check for {label}</button>:
        <small>Sharing is disabled for this responsibility.</small>)}
    </div>}
  })
  return <section className="role-editor">
    <p>Choose a model for each role. Your {computer} controls permissions, sharing and contact with other people.</p>
    {options.map(x=>x.field)}
    {!local.length&&!candidates.length&&<p role="status">Connect or load a service to choose models.</p>}
    <div className="mac-tabs">
      {auth.state==='authorized'&&!auth.models.length&&<button className="mac-link" onClick={()=>send({kind:'assist',request:{op:'models'}})}>Load ChatGPT models</button>}
      {info.server&&!candidates.some(r=>r.source==='server')&&<button className="mac-link" onClick={()=>send({kind:'assist',request:{op:'server'}})}>Load server models</button>}
      <button className="mac-link" onClick={access}>{auth.state==='disconnected'?'Connect ChatGPT':'Account & privacy'}</button>
    </div>
    {reply?.message&&<p role="status">{reply.message}</p>}
    {values.talker&&!localModel(values.talker)&&<small>The Talker needs approval before replying. Quick questions during a task require a local Talker.</small>}
    {options.every(x=>x.available)&&<small>{hybrid(values)?'You approve each external call. Only this message and any drafts or feedback from this turn can be shared. No saved notes or history.':
      'All four roles run locally. Switching between models can slow down a reply.'}</small>}
    <div className="mac-tabs">
      <button className="button button-primary" disabled={info.unavailable||options.some(x=>!x.usable)} onClick={async()=>{
        if(await send({kind:'assist',request:{op:'custom',assignments:values,approved:true}}))close()
      }}>Use Custom</button>
      <button className="mac-link" onClick={close}>Cancel</button>
    </div>
  </section>
}
