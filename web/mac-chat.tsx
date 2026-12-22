import {useEffect,useState} from 'react'
import type {AssistAction,PlanCheck,Reply} from '../src/eight/assistant.ts'
import {reviewedBrief} from '../src/eight/mac-roles.ts'

type Props={
  project?:string,id?:string,name?:string,revision?:string,label?:string,publicOnly:boolean,
  text:string,reply?:Reply,send:(action:AssistAction)=>Promise<boolean|undefined>,
  edit:(text:string)=>void,busy:boolean
}

// Keep only the current project's short-lived plan check in this view.
// Each follow-up requires a fresh Send with the exact current text.
export function useMacChat({project,id,name,revision,label,publicOnly,text,reply,send,edit,busy}:Props){
  const [check,setCheck]=useState<PlanCheck&{revision?:string}>()
  const [sent,setSent]=useState('')
  const brief=text.trim()
  const payload=label&&brief?reviewedBrief(label,brief):''
  const preview=reply?.preview
  const reviewing=preview?.phase==='project'&&preview.project===project&&preview.resource.id===id&&preview.role==='planning'&&
    preview.resource.source==='chatgpt'&&preview.text===payload&&project?preview:undefined
  const ready=check&&check.id===id&&check.project===project&&check.revision===revision&&
    !publicOnly&&Date.now()<check.until?check:undefined
  useEffect(()=>{
    const next=reply?.planCheck
    if(next)setCheck({...next,revision})
    else setCheck(undefined)
  },[revision])
  useEffect(()=>{
    if(!check||!ready)return
    const timer=setTimeout(()=>setCheck(undefined),Math.max(0,check.until-Date.now()))
    return ()=>clearTimeout(timer)
  },[check,ready])
  useEffect(()=>{
    if(busy||!sent)return
    if(reply?.result?.source==='chatgpt'&&sent===brief)edit('')
    if(!reply?.result)setSent('')
  },[busy,reply?.result])
  function forget(){setCheck(undefined)}
  async function end(){
    forget()
    await send({kind:'assist',request:{op:'status'}})
  }
  async function confirm(remember:boolean){
    if(!reviewing||busy||document.hidden)return
    setSent(brief)
    await send({kind:'assist',request:{op:'approve',ticket:reviewing.ticket,approved:true,own:true,allowance:true,
      ...(publicOnly&&{publicOnly:true}),...(remember&&{rememberPlan:true})}})
  }
  async function submit(){
    if(!id||!project||!brief||busy||document.hidden)return
    if(reviewing)return
    if(!ready||Date.now()>=ready.until){
      await send({kind:'assist',request:{op:'preview',role:'planning',id,phase:'project',brief}})
      return
    }
    setSent(brief)
    await send({kind:'assist',request:{op:'sendChat',id,project,brief,text:payload,
      receipt:ready.receipt,approved:true,own:true}})
  }
  const details=<details key={project} className="chat-detail">
    <summary>What’s shared?</summary>
    <p>OpenAI receives your message, the planning instructions below and connection details. No previous messages, notes or files are attached. A cancelled request may still use your allowance.</p>
    <pre>{reviewing?.text??payload}</pre>
    {ready&&<div className="chat-line">
      <span>Send confirms my personal plan limits still apply.</span>
      <button onClick={end}>Ask me each time</button>
    </div>}
  </details>
  const footer=<div className="chat-send">
    <div className="chat-line">
      <span>{reviewing?.resource.name??name??'ChatGPT'} · This message only</span>
      {details}
    </div>
    {reviewing?<div className="chat-check">
      <p>Each Send confirms this is your own {publicOnly?'public ':''}information. No other person’s data or contributions.</p>
      <p>By sending, I confirm my personal plan has app credits off and Planetary’s limit below 100% in <a target="_blank" rel="noopener noreferrer" href="https://chatgpt.com/settings/usage">ChatGPT Usage</a>. Planetary can’t verify this.</p>
      <div className="chat-line">
        {!publicOnly&&<button className="cta" onClick={()=>confirm(true)}>Send &amp; remember plan for 15 min</button>}
        <button className={publicOnly?'cta':'quiet'} onClick={()=>confirm(false)}>{publicOnly?'Send my public text once':'Send once'}</button>
        <button className="quiet" onClick={end}>Cancel</button>
      </div>
    </div>:null}
    {project&&reply?.message&&!reply.result&&<p role="status">{reply.message}</p>}
  </div>
  return {footer,submit,forget,reviewing:!!reviewing,ready:!!ready,question:reply?.result?sent:''}
}
