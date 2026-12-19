import { calculate } from '../src/task-tool.ts'
import { useEffect,useRef,useState } from 'react'
import { briefBytes,briefSize } from '../src/effort.ts'
import type { Outcome, Progress, Stage } from '../src/dispatch.ts'
import type { Memory } from '../src/understanding.ts'
import { Action } from './shared.tsx'

const stages:Record<Stage,string>={
  accepted:'I’m on it. Your request stays on this device.',
  intake:'The Talker is reading your message.',
  judgment:'Checking what can be done with the information you supplied.',
  draft:'The Doer is preparing a private answer.',
  review:'Checking the draft against the original request.',
  revision:'The Doer is revising the draft.',
  tool:'Calculating locally.'
}
const headings:Record<Outcome['route'],string>={
  local:'Private draft',memory:'From selected notes',talk:'Talker',tool:'Local calculation',
  owner:'Your input would help',peer:'Ask a collaborator',compute:'More computing power may help',
  permission:'Decision required',stop:'Request paused'
}
type Props={peer:string,scope:string,token:string,revision:number,notes:Memory[],initial:string,
  objective?:React.RefObject<HTMLTextAreaElement|null>,close:()=>void}

export function Delegation({peer,scope,token,revision,notes,initial,objective,close}:Props){
  const [text,setText]=useState(initial)
  const [ids,setIds]=useState<string[]>([])
  const [sent,setSent]=useState('')
  const [result,setResult]=useState<Outcome>()
  const [stage,setStage]=useState<Stage>()
  const [message,setMessage]=useState('')
  const [reply,setReply]=useState('')
  const [correction,setCorrection]=useState('')
  const [exchange,setExchange]=useState<string[]>([])
  const active=useRef<AbortController|null>(null)
  const input=useRef<HTMLTextAreaElement>(null)
  useEffect(()=>()=>{active.current?.abort();active.current=null},[])
  const current=(value:string)=>value.trim().replace(/\s+/gu,' ')
  const valid=(value:string)=>!!current(value)&&briefSize(current(value))<=briefBytes
  function stop(){
    active.current?.abort()
    active.current=null
    setStage(undefined)
    setResult(undefined)
    setMessage('Stopped. You can edit and start again.')
  }
  async function run(value:string){
    if(active.current||!valid(value))return
    const task=crypto.randomUUID()
    const control=active.current=new AbortController()
    const signal=AbortSignal.any([control.signal,AbortSignal.timeout(215000)])
    const latest=()=>active.current===control
    const request=current(value)
    setStage('accepted')
    setResult(undefined)
    setSent(request)
    setMessage('')
    setExchange([])
    setCorrection('')
    setReply('')
    async function local(command:object){
      const response=await fetch('/api/memory',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
        signal,headers:{authorization:'Bearer '+token,'Planetary-Peer':peer,'content-type':'application/json'},
        body:JSON.stringify({scope,revision,command})})
      const data=await response.json()
      if(!response.ok||data.peer!==peer||data.scope!==scope)throw Error()
      return data
    }
    let polling=false,sequence=0
    const timer=setInterval(async()=>{
      if(polling||!latest())return
      polling=true
      try{
        const {progress}:{progress:Progress}=await local({action:'taskStatus',task})
        if(latest()&&progress.task===task&&progress.sequence>sequence){
          sequence=progress.sequence
          setStage(progress.stage)
        }
      }catch{ /* The final request is authoritative, including cancellation. */ }
      finally{polling=false}
    },750)
    try{
      const data=await local({action:'delegate',task,text:request,ids,approved:true})
      if(!latest())return
      if(signal.aborted||data.task!==task||data.revision!==revision||!Object.hasOwn(headings,data.outcome.route)||
        ids.some(id=>!notes.some(n=>n.id===id&&!n.paused&&n.updated<=Date.now()&&n.expires>Date.now())))throw Error()
      setReply('')
      setResult(data.outcome)
    }catch{
      if(latest())setMessage('No verified result. Check your notes and local model or try again when the current review finishes.')
    }finally{
      clearInterval(timer)
      control.abort()
      if(latest()){active.current=null;setStage(undefined)}
    }
  }
  function converse(){
    const value=current(reply)
    if(!value||!stage)return
    if(/^(cancel|stop|cancelar|para)[.!]?$/iu.test(value)){stop();return}
    const calculation=calculate(value)
    const greeting=/^(hi|hello|hola|thanks|gracias)[!.,]?$/iu.test(value)
    const status=/^(status|progress|estado|how is it going)[?]?$/iu.test(value)
    const answer=calculation?calculation.evidence+' = '+calculation.text:
      greeting?'I’m here. '+stages[stage]:
      status?stages[stage]:
      'I kept this separate. You can stop and review it as a correction.'
    setCorrection(calculation||greeting||status?'':value)
    setExchange(old=>[...old.slice(-2),value,answer])
    setReply('')
  }
  function handoff(){
    const field=objective?.current
    if(!field||field.value||sent.length>field.maxLength||briefSize(sent)>field.maxLength)
      return setMessage('Check the existing objective or enter a shorter one yourself.')
    field.value=sent
    close()
    field.focus()
  }
  return <section className="delegation">
    <p className="small">The Talker responds immediately. Local Gemma can route your task, reason at high effort and review up to three drafts. No automatic sharing, purchases or saving.</p>
    <form onSubmit={e=>{e.preventDefault();void run(text)}}>
      <label>What should I work on?
        <textarea autoFocus ref={input} rows={3} disabled={!!stage} autoComplete="off" spellCheck={false} value={text}
          placeholder="Plan a 45-minute class using my selected notes."
          onChange={e=>{setText(e.target.value);setResult(undefined);setMessage('');setReply('')}}/>
      </label>
      {!!notes.length&&<details><summary>Include private notes · {ids.length} of 3</summary>
        {notes.map(n=><label key={n.id} className="attest"><input type="checkbox" checked={ids.includes(n.id)}
          disabled={!!stage||(!ids.includes(n.id)&&ids.length>=3)} onChange={e=>{
            setResult(undefined);setReply('');setIds(e.target.checked?[...ids,n.id]:ids.filter(id=>id!==n.id))
          }}/>{n.text}</label>)}
      </details>}
      <p className="small">Only this request and selected notes are used. Closing the conversation stops the task.</p>
      {briefSize(current(text))>briefBytes&&<p role="alert">Shorten the request to 10,000 bytes.</p>}
      {!stage&&<div className="actions"><Action submit disabled={!valid(text)}>Start private task</Action></div>}
    </form>
    {stage&&<div className="finding">
      <p role="status">{stages[stage]}</p>
      {exchange.map((line,i)=><p key={i}><strong>{i%2?'Talker':'You'} · </strong>{line}</p>)}
      <form onSubmit={e=>{e.preventDefault();converse()}}>
        <label>Talk while I work<input autoComplete="off" spellCheck={false} maxLength={240} value={reply}
          placeholder="Try status, 35 × 8, a correction or stop" onChange={e=>setReply(e.target.value)}/></label>
        <div className="actions">
          <Action secondary submit disabled={!reply.trim()}>Ask Talker</Action>
          {correction&&<Action secondary onClick={()=>{
            stop()
            setText(sent+' Correction: '+correction)
            setMessage('Stopped. Review your correction before starting again.')
          }}>Stop and edit with this correction</Action>}
          <Action danger onClick={stop}>Stop task</Action>
        </div>
      </form>
    </div>}
    {result&&<div className="finding" role="status">
      <h3>{headings[result.route]}</h3>
      <p>{result.text}</p>
      {result.evidence&&<p>Basis · {result.evidence}</p>}
      {result.question&&<p className="agent-question">{result.question}</p>}
      {result.route==='owner'&&<p className="small">Skip inappropriate questions. Never provide credentials or someone else’s private details.</p>}
      {result.route==='owner'&&<form onSubmit={e=>{
        e.preventDefault()
        if(!current(reply))return
        const updated=sent+' My clarification: '+current(reply)
        if(!valid(updated))return setMessage('Shorten the request and clarification first.')
        setText(updated);void run(updated)
      }}>
        <label>One private clarification<input maxLength={240} value={reply} autoComplete="off" spellCheck={false}
          onChange={e=>setReply(e.target.value)}/></label>
        <div className="actions"><Action submit disabled={!current(reply)}>Use for this request</Action>
          <Action secondary onClick={()=>{setResult({route:'peer',text:'You chose to ask someone else. No message has been sent.'});setReply('')}}>Someone else knows</Action>
          <Action secondary onClick={()=>{setResult(undefined);setReply('');setMessage('Skipped. No further work requested.')}}>Skip</Action></div>
      </form>}
      {result.route==='peer'&&<>
        <p className="small">Use the collaboration workspace to find a contributor through Resonance or invite a person by test email. You write and approve any outbound request separately.</p>
        {objective&&<Action secondary onClick={handoff}>Copy my request to the private objective</Action>}
      </>}
      <p className="small">Review the suggestion yourself. Nothing was sent or authorized.</p>
      <Action secondary onClick={()=>{setResult(undefined);setText('');setIds([]);setReply('');setSent('');setMessage('');input.current?.focus()}}>Clear task</Action>
    </div>}
    {message&&<p role="status">{message}</p>}
  </section>
}
