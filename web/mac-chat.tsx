import {computer} from './desktop.ts'
import {SymbolIcon} from './mac-art.tsx'
import {useEffect,useRef,useState} from 'react'
import type {AssistAction,Reply,ChatSend} from '../src/eight/assistant.ts'
import {conversationText,type ProjectTurn} from '../src/eight/mac-roles.ts'

type Props={
  project?:string,id?:string,name?:string,model?:string,publicOnly:boolean,
  thread?:ProjectTurn[],text:string,reply?:Reply,send:(action:AssistAction)=>Promise<boolean|undefined>,
  ask:(project:string,message:string,chat:ChatSend)=>Promise<boolean>,busy:boolean,
  confirm:(mode:'enable'|'once')=>void,cancel:()=>void,settings:()=>void
}

export function useMacChat({project,id,name,model,publicOnly,thread=[],text,reply,send,ask,busy,confirm,cancel,settings}:Props){
  const [reviewing,review]=useState(false)
  const primary=useRef<HTMLButtonElement>(null)
  const brief=text.trim().replace(/\s*\n\s*/g,' ')
  const ready=!!id&&model===id&&!publicOnly
  const context=conversationText(brief,id??'',publicOnly?[]:thread)
  useEffect(()=>review(false),[project,id,ready,publicOnly,text])
  useEffect(()=>{if(reviewing)primary.current?.focus()},[reviewing])
  function request(){
    review(true)
    if(reviewing)primary.current?.focus()
  }
  async function submit(value:string,mode:ChatSend['mode'],images?:string[]){
    if(!id||!project||!value||busy||document.hidden||mode==='continue'&&!ready)return false
    const outgoing=conversationText(value,id,mode==='once'?[]:thread)
    const accepted=await ask(project,value,{id,project,brief:value,text:outgoing.text,mode,...(images?.length&&{images}),
      approved:true,own:true,...(mode!=='continue'&&{allowance:true}),...(publicOnly&&{publicOnly:true})})
    if(accepted)review(false)
    return accepted
  }
  const details=<details key={project} className="chat-detail">
    <summary title="What’s shared?" aria-label="What’s shared?"><SymbolIcon name="lock"/></summary>
    <p>{name??'ChatGPT'}{ready&&context.count?' · '+context.count+' previous '+(context.count===1?'reply':'replies'):''}</p>
    <p>OpenAI receives your message, any attached images and connection details. Images are sent only on that turn. Follow-ups can include up to 12 recent exchanges in this project with the same account and model.</p>
    <p>One-off messages, local replies, private notes and files stay out of future requests. Each step can use your allowance, even if you stop early.</p>
    <div className="chat-line">
      <button onClick={settings}>Assistance &amp; privacy</button>
      {ready&&<button onClick={()=>send({kind:'assist',request:{op:'pauseChat'}})}>Ask me each time</button>}
    </div>
    <details><summary>Inspect request</summary>
      <p>While work runs, side questions include the active request. Update task sends the original request with your changes. An ongoing conversation can use the recent exchanges shown below from the first reply. Later steps may include calculations, specialist requests, public search results you approve, drafts and reviews. Tool suggestions may include field names and types if enabled. Saved rows stay private.</p>
      <pre>{context.text}</pre>
      {!ready&&!!context.count&&<details><summary>Send once</summary><pre>{conversationText(brief,id!,[]).text}</pre></details>}
    </details>
  </details>
  // A returning owner can finish setup beside the picker, before typing.
  // Choosing a provider alone never sends a draft or authorizes future turns.
  const offer=!!id&&reply?.offerConversation===id&&!publicOnly
  const footer=(reviewing||offer)&&!ready?<div className="chat-check">
    <p>{publicOnly?'Send only your own public text.':`Use ChatGPT for future messages on this ${computer}? It receives your own text and recent replies from the same project.`}</p>
    <p>Only continue with a personal plan, app credits off and Planetary’s limit below 100% in <a target="_blank" rel="noopener noreferrer" href="https://chatgpt.com/settings/usage">ChatGPT Usage</a>. Uses your allowance.</p>
    <div className="chat-line" onKeyDown={e=>{if(e.key==='Enter'&&e.repeat)e.preventDefault()}}>
      {offer&&!brief?<button className="cta" disabled={busy}
        onClick={()=>send({kind:'assist',request:{op:'allowConversation',id,approved:true,own:true,allowance:true}})}>Use ChatGPT</button>:<>
        {!publicOnly&&<button ref={primary} disabled={busy||!brief} className="cta" onClick={()=>confirm('enable')}>Use ChatGPT and send</button>}
        <button ref={publicOnly?primary:undefined} disabled={busy||!brief} className={publicOnly?'cta':'quiet'} onClick={()=>confirm('once')}>{publicOnly?'Send my public text once':'Send once'}</button>
      </>}
      <button className="quiet" onClick={()=>{review(false);cancel()}}>Cancel</button>
    </div>
  </div>:project&&reply?.message&&!reply.result?<small role="status">{reply.message}</small>:null
  return {details,footer,submit,request,reviewing,ready}
}
