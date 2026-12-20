import { useEffect,useRef,useState } from 'react'
import type { Choice,SessionView } from '../src/objective/consultation.ts'
import { countQuestion } from '../src/objective/contract.ts'

const primary='button button-primary'
const secondary='button button-secondary'
const labels={supports:'Supporting information',obstacle:'Possible obstacle',unsure:'Still uncertain'}
const complete=(p:SessionView)=>['declined','ended','failed'].includes(p.phase)
export function Contribution({token,workspace,tasks}:{token:string|null,workspace?:string,tasks?:{text:string,done:boolean}[]}){
  const [pair,update]=useState<SessionView>()
  const [error,warn]=useState('')
  const [task,focus]=useState('')
  const [label,mark]=useState<keyof typeof labels|''>('')
  const [text,edit]=useState('')
  const [busy,work]=useState(false)
  const pending=useRef<AbortController|null>(null)
  const posting=useRef(false)
  const owner=!!workspace
  async function refresh(action?:Choice){
    if((posting.current&&action?.kind!=='withdraw')||(!action&&pending.current))return
    pending.current?.abort()
    const control=pending.current=new AbortController()
    posting.current=!!action
    if(action){work(true);warn('')}
    try{
      const response=await fetch('/api/contribution',{
        headers:{authorization:'Bearer '+token,'content-type':'application/json'},
        method:action?'POST':'GET',cache:'no-store',credentials:'omit',redirect:'error',
        signal:AbortSignal.any([control.signal,AbortSignal.timeout(action?80000:3500)]),
        body:action?JSON.stringify({action,workspace,revision:pair?.revision}):undefined})
      if(!response.ok)throw Error()
      const current:SessionView=await response.json()
      if(control.signal.aborted)return
      if(action||complete(current))edit('')
      update(current)
    }catch{
      if(!control.signal.aborted){
        update(undefined)
        warn('Connection interrupted or exchange changed. Check the latest state before acting. Delivery may be uncertain.')
      }
    }finally{
      if(pending.current===control){
        pending.current=null
        posting.current=false
        work(false)
      }
    }
  }
  useEffect(()=>{
    const hide=()=>{pending.current?.abort();update(undefined);edit('')}
    window.addEventListener('pagehide',hide)
    void refresh()
    return ()=>{window.removeEventListener('pagehide',hide);hide()}
  },[])
  useEffect(()=>{
    if(pair&&complete(pair))return
    const poll=setInterval(()=>void refresh(),900)
    const limit=pair&&setTimeout(()=>{update(undefined);edit('')},Math.max(1,pair.until-pair.now))
    return ()=>{clearInterval(poll);clearTimeout(limit)}
  },[pair])
  const phase=pair?.phase
  const numeric=pair?.question===countQuestion
  const value=numeric?Number(text):text.trim()
  return <section className="card ob-pair">
    <p className="eyebrow">Resonance · Synthetic rehearsal</p>
    <h2>{owner?'Ask a contributor':'Help with one question'}</h2>
    {error&&<p role="alert">{error}</p>}
    {pair&&complete(pair)?<p role="status">{phase==='failed'?'Delivery uncertain. The connection closed without retry.':
      phase==='declined'?'The contributor declined. Continue independently.':'Exchange closed. Shared details removed.'}</p>:
    pair?<><p>One question and one reply on this computer. Use fictional details only. Both people can withdraw. This clears the shared view but cannot undo what someone has read.</p>
      <small>Until {new Date(pair.until).toLocaleTimeString()} · No automatic saving, learning or forwarding. Editing the workspace after agreeing closes the exchange.</small>
      <div aria-live="polite">
        {phase==='waiting'&&<p>Waiting for the other person to agree.</p>}
        {phase==='connecting'&&<p>Verifying the connection…</p>}
        {phase==='sending'&&<p>Sending securely…</p>}
        {phase==='ready'&&!owner&&<p>Waiting for a question.</p>}
        {(phase==='ready'||phase==='invitation')&&owner&&!pair.canAsk&&<p>Only confirmed, active objectives that allow collaboration can be shared.</p>}
        {pair.focus&&<p><strong>Private task</strong> · {pair.focus}</p>}
        {pair.assessment&&<p>{labels[pair.assessment]}</p>}
        {pair.question&&<blockquote>{pair.question}</blockquote>}
        {phase==='asked'&&owner&&<p>Waiting for a reply.</p>}
        {pair.answer!==undefined&&<p><strong>Unverified reply</strong> · {pair.answer}</p>}
        {pair.decision&&<div className="ob-tint"><strong>Temporary assessment</strong><p>{pair.decision}</p></div>}
      </div>
      {phase==='ready'&&owner&&pair.canAsk&&<>
        {pair.countAvailable&&<button className={secondary} disabled={busy} onClick={()=>edit(countQuestion)}>Use household count question</button>}
        {tasks&&text!==countQuestion&&<label>Which step could this change? (private)
          <select value={task} onChange={e=>focus(e.target.value)} disabled={busy}>
            <option value="">Overall objective</option>
            {tasks.map((t,i)=>!t.done&&<option value={i} key={i}>{t.text}</option>)}
          </select>
        </label>}
        <label>Question to share<textarea autoComplete="off" spellCheck={false} value={text} maxLength={240} disabled={busy} onChange={e=>edit(e.target.value)}/></label>
        <small>Only the exact question above goes to the contributor. Leave private context out.</small>
      </>}
      {phase==='asked'&&!owner&&<label>{numeric?'Interested households':'Your answer'}
        <input autoComplete="off" spellCheck={false} type={numeric?'number':'text'} min={0} max={100000} maxLength={240} value={text} disabled={busy} onChange={e=>edit(e.target.value)}/>
      </label>}
      {phase==='asked'&&!owner&&!numeric&&<label>What does your answer add?
        <select value={label} disabled={busy} onChange={e=>mark(e.target.value as typeof label)}>
          <option value="">Share the answer alone</option>
          {Object.entries(labels).map(([id,name])=><option key={id} value={id}>{name}</option>)}
        </select>
        <small>Your answer and the optional label go to the owner together. Neither creates a commitment.</small>
      </label>}
      <div className="ob-line">
        {phase==='invitation'&&<button disabled={busy||owner&&!pair.canAsk} className={primary} onClick={()=>refresh({kind:'allow',approved:true})}>Allow this connection</button>}
        {phase==='ready'&&owner&&pair.canAsk&&<button className={primary} disabled={busy||!text.trim()||text!==text.trim()} onClick={()=>refresh({kind:'ask',approved:true,question:text,...(task!==''&&text!==countQuestion?{task:Number(task)}:{})})}>Send this question</button>}
        {phase==='asked'&&!owner&&<button className={primary} disabled={busy||!text.trim()||numeric&&(!Number.isSafeInteger(value)||Number(value)<0||Number(value)>100000)}
          onClick={()=>refresh({kind:'answer',approved:true,answer:value,...(label&&!numeric?{assessment:label}:{})})}>Share this answer</button>}
        {phase==='answered'&&owner&&<button className={primary} disabled={busy} onClick={()=>refresh({kind:'review',approved:true})}>Review contribution</button>}
        {!owner&&(phase==='invitation'||phase==='asked')&&<button className={secondary} disabled={busy} onClick={()=>refresh({kind:'decline'})}>Decline</button>}
        <button className="button button-danger" onClick={()=>refresh({kind:'withdraw'})}>Withdraw from exchange</button>
      </div>
    </>:<p>Checking the connection…</p>}
  </section>
}
