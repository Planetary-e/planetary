import { useEffect, useRef, useState } from 'react'
import type { Catalogue, Edit } from '../src/capabilities.ts'
import { Action } from './shared.tsx'

type Props={preparation?:boolean,suggestion:string,token:string,peer:string,scope:string,latest:string,close:()=>void,offer?:React.RefObject<HTMLTextAreaElement|null>}
const when=(ms:number)=>new Date(ms).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})
type Request=Edit|{action:'capabilities'}|{action:'reviewSkills',approved:true}|{action:'copySkill',id:string}

export function Capabilities({preparation,suggestion,token,peer,scope,latest,close,offer}:Props){
  const [book,setBook]=useState<Catalogue>()
  const [busy,setBusy]=useState('')
  const [notice,setNotice]=useState('')
  const [draft,setDraft]=useState(suggestion)
  const [daily,setDaily]=useState(!!latest)
  const active=useRef<AbortController|null>(null)
  async function send(command:Request){
    if(active.current)return
    const control=active.current=new AbortController()
    setBusy(command.action)
    setNotice('')
    try{
      const response=await fetch('/api/memory',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
        signal:AbortSignal.any([control.signal,AbortSignal.timeout(155000)]),
        headers:{authorization:'Bearer '+token,'Planetary-Peer':peer,'content-type':'application/json'},
        body:JSON.stringify({scope,revision:book?.revision??0,command})})
      const data=await response.json()
      if(active.current!==control)return
      if(!response.ok||data.peer!==peer||data.scope!==scope){
        setBook(undefined)
        return setNotice(response.ok?'Reload this owner workspace.':data.error||'Reload to verify these entries.')
      }
      if(command.action==='copySkill'){
        const field=offer?.current
        if(!field||field.value||typeof data.statement!=='string')return setNotice('Check the existing offer before copying.')
        field.value=data.statement
        close()
        field.focus()
        return
      }
      setBook(data)
      if(command.action==='observe'){setDraft('');setDaily(true)}
      if(command.action==='reviewSkills')setNotice(data.entries.length>book!.entries.length?'Review the new suggestion below.':'No distinct suggestion this time.')
    }catch{
      if(active.current===control)setNotice('Review interrupted. Reload to check the latest entries.')
    }finally{
      if(active.current===control){active.current=null;setBusy('')}
    }
  }
  useEffect(()=>{
    void send({action:'capabilities'})
    return ()=>{active.current?.abort();active.current=null}
  },[])
  useEffect(()=>{
    if(!book)return
    const end=Math.min(book.until??Infinity,...book.entries.map(e=>e.expires))
    if(!Number.isFinite(end))return
    const timer=setTimeout(()=>{setBook(undefined);void send({action:'capabilities'})},Math.max(1000,end-Date.now()))
    return ()=>clearTimeout(timer)
  },[book])
  return <section className="delegation">
    <h3>What I can contribute</h3>
    <p>Only add your own experiences. These observations stay encrypted here {preparation?'until the rehearsal ends':'for seven days'}. Nothing is published automatically. A copied offer becomes a separate task record readable on this demo device.</p>
    {notice&&<p role="status">{notice}</p>}
    {busy==='reviewSkills'&&<Action danger onClick={()=>active.current?.abort()}>Stop review</Action>}
    <fieldset className="interaction" disabled={!!busy}>
      <Action secondary onClick={()=>send({action:'capabilities'})}>Reload capabilities</Action>
      {book&&<>
        <form onSubmit={e=>{e.preventDefault();void send({action:'observe',origin:daily?'interaction':'onboarding',statement:draft.trim(),approved:true})}}>
          <label>{daily?'What did you do or learn today?':'What do people ask you for help with?'}
            <textarea autoComplete="off" spellCheck={false} rows={3} value={draft} maxLength={240}
              onChange={e=>setDraft(e.target.value)} placeholder="I help neighbours repair bicycles. I only advise on weekends."/>
          </label>
          <div className="actions">
            {latest&&<Action secondary disabled={!!draft} onClick={()=>{setDaily(true);setDraft(latest)}}>Review my latest message</Action>}
            <Action secondary onClick={()=>setDaily(!daily)}>{daily?'Use onboarding question':'Add a daily observation'}</Action>
            <Action submit disabled={!draft.trim()||draft.length>240}>Save private observation</Action>
          </div>
          {draft.length>240&&<p>Keep only the relevant part, up to 240 characters.</p>}
        </form>
        <h3>Local consolidation</h3>
        <p>Offline Gemma can suggest one capability from up to four active observations, including earlier context. Review suggestions before use. {!preparation&&'Nightly review covers new observations for seven days at 02:00 local time or when this node next runs.'}</p>
        <div className="actions">
          <Action disabled={!book.entries.some(e=>!e.paused&&!e.reviewed&&e.origin!=='review')} onClick={()=>send({action:'reviewSkills',approved:true})}>Review now with Gemma</Action>
          {!preparation&&<Action secondary onClick={()=>send({action:'overnight',enabled:!book.until})}>{book.until?'Disable nightly review':'Enable nightly review'}</Action>}
        </div>
        {book.next&&<p>Next review {when(book.next)} · Ends {when(book.until!)}</p>}
        {book.last&&<p>Last review {when(book.last)}</p>}
        {book.entries.length>0&&<p className="small">Editing, pausing or deleting a source removes dependent suggestions. Already copied offers are independent. Withdraw those in the collaboration workspace.</p>}
        {[...book.entries].reverse().map(e=><article className="finding" key={e.id}>
          <h4>{e.paused?'Paused':e.confirmed?'Confirmed privately':e.origin==='review'?(e.suggestedBy?'Gemma suggestion':'Earlier suggestion'):'Private observation'}</h4>
          <p>{e.statement}</p>
          <p className="small">{e.origin} · Expires {when(e.expires)}</p>
          {!!e.evidence.length&&<details><summary>Supporting observations</summary>
            {e.evidence.map(id=><p key={id}>{book.entries.find(o=>o.id===id)?.confirmed??book.entries.find(o=>o.id===id)?.statement}</p>)}</details>}
          {!e.paused&&<form key={e.confirmed??''} onSubmit={ev=>{
            ev.preventDefault()
            void send({action:'confirmSkill',approved:true,id:e.id,statement:String(new FormData(ev.currentTarget).get('skill'))})
          }}>
            <label>Capability to confirm<input name="skill" required autoComplete="off" spellCheck={false} maxLength={240} defaultValue={e.confirmed??e.statement}/></label>
            <Action secondary submit>{e.confirmed?'Save correction':'Confirm privately'}</Action>
          </form>}
          {e.confirmed&&!e.paused&&offer&&<>
            <p>Copy “{e.confirmed}” to a separate draft for review before publication.</p>
            <Action onClick={()=>send({action:'copySkill',id:e.id})}>Copy confirmed wording to offer</Action>
          </>}
          <div className="actions">
            <Action secondary onClick={()=>send({action:e.paused?'resumeSkill':'suspendSkill',id:e.id})}>{e.paused?'Resume':'Pause'}</Action>
            <Action danger onClick={()=>send({action:'forgetSkill',id:e.id})}>Forget</Action>
          </div>
        </article>)}
      </>}
    </fieldset>
  </section>
}
