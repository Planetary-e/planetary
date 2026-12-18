import type { LessonQuestion } from '../src/lesson-review.ts'
import {useState} from 'react'
import type {Lesson} from '../src/experience.ts'
import {Action} from './shared.tsx'

export function LessonEntry({item,selected,allowed,busy,toggle,edit}:{
  item:Lesson,selected:boolean,allowed:boolean,busy:boolean,toggle:()=>void,
  edit:(command:Record<string,unknown>,message:string)=>Promise<void>
}){
  const [mode,setMode]=useState<'replace'|'withdraw'|'forget'>()
  const retired=item.replacedBy||item.withdrawn
  const scope=item.type==='method'?'My method':'Coordination with this peer'
  const expiry=new Date(item.expires).toLocaleString()
  const status=item.withdrawn?'Withdrawn':item.replacedBy?'Replaced':item.replaces?'Current correction':'Available'
  return <div className="lesson">
    <p className="small">{scope} · {status}</p>
    {retired?<p>{item.text}</p>:<label className="attest">
      <input type="checkbox" disabled={busy||!allowed} checked={selected} onChange={toggle}/>{item.text}
    </label>}
    <p className="small muted">{item.outcome} · {item.reason} · Expires {expiry}</p>
    {!retired&&item.type==='relationship'&&!allowed&&<p className="small">Both people must renew consent to use or correct this lesson.</p>}
    {!mode&&<div className="actions">
      {!retired&&<>
        <Action secondary disabled={busy||!allowed} onClick={()=>setMode('replace')}>Correct lesson</Action>
        <Action secondary disabled={busy} onClick={()=>setMode('withdraw')}>Withdraw</Action>
      </>}
      <Action secondary disabled={busy} onClick={()=>setMode('forget')}>Forget version</Action>
    </div>}
    {mode&&<form key={mode} onSubmit={e=>{
      e.preventDefault()
      const fields=new FormData(e.currentTarget)
      if(mode==='replace'){
        void edit({action:'replaceLesson',approved:true,id:item.id,type:item.type,
          text:String(fields.get('text')).trim(),reason:String(fields.get('reason')).trim()},
          'Correction saved. Review and select it before use. The original deadline still applies.')
      }else if(mode==='withdraw'){
        void edit({action:'withdrawLesson',approved:true,id:item.id},'Lesson withdrawn. Confirm current terms before relying on this subject.')
      }else{
        void edit({action:'forgetLesson',id:item.id},'Version forgotten. Earlier versions stay retired.')
      }
    }}>
      {mode==='replace'?<>
        <label>Corrected lesson<input name="text" defaultValue={item.text} maxLength={240} required/></label>
        <label>Why has this changed?<input name="reason" maxLength={180} required/></label>
        <label className="attest"><input type="checkbox" required/>Replace this specific lesson for the same subject and scope. Keep its original expiry.</label>
      </>:<p>{mode==='withdraw'?'Stop using this lesson and keep it for private review until expiry?':'Permanently remove this version from local history?'} Earlier versions will stay retired.</p>}
      <div className="actions">
        <Action submit danger={mode!=='replace'} disabled={busy||(mode==='replace'&&!allowed)}>
          {mode==='replace'?'Confirm correction':mode==='withdraw'?'Confirm withdrawal':'Confirm deletion'}
        </Action>
        <Action secondary disabled={busy} onClick={()=>setMode(undefined)}>Cancel edit</Action>
      </div>
    </form>}
  </div>
}

export function LessonDecision({incoming,question,busy,waiting,choose,cancel}:{
  incoming:string,question:LessonQuestion,busy:boolean,waiting:boolean,choose:(choice:string)=>void,cancel:()=>void
}){
  return <section className="lesson" aria-label="Possible lesson change" aria-live="polite">
    <h3>{question.candidates.length===1?'Does this replace your earlier lesson?':'Which earlier lesson, if any, does this replace?'}</h3>
    <p>Proposed lesson</p>
    <blockquote>{incoming}</blockquote>
    <p>Nothing saved yet. Replacing keeps the original scope, assessment and expiry. The earlier wording stays in private history.</p>
    {question.candidates.map((c,i)=><div className="lesson" key={c.id}>
      <p className="small">{c.hint}</p>
      <blockquote>{c.prior}</blockquote>
      <p className="small muted">{c.outcome} · Expires {new Date(c.expires).toLocaleString()}</p>
      <Action secondary disabled={busy||waiting} onClick={()=>choose(c.id)}>
        {question.candidates.length===1?'Replace this lesson':'Replace lesson '+(i+1)}
      </Action>
    </div>)}
    <div className="actions">
      <Action secondary disabled={busy||waiting} onClick={()=>choose('separate')}>Keep as a separate lesson</Action>
      <Action secondary disabled={busy} onClick={cancel}>Cancel and edit</Action>
    </div>
  </section>
}
