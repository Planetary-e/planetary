import {useEffect,useState} from 'react'
import type {AssistAction,Reply,ChatSend} from '../src/eight/assistant.ts'
import {conversationText,type ProjectTurn} from '../src/eight/mac-roles.ts'

type Props={
  project?:string,id?:string,name?:string,model?:string,publicOnly:boolean,
  thread?:ProjectTurn[],text:string,reply?:Reply,send:(action:AssistAction)=>Promise<boolean|undefined>,
  ask:(project:string,message:string,chat:ChatSend)=>Promise<boolean>,edit:(text:string)=>void,busy:boolean
}

export function useMacChat({project,id,name,model,publicOnly,thread=[],text,reply,send,ask,edit,busy}:Props){
  const [review,setReview]=useState<string>()
  const brief=text.trim().replace(/\s*\n\s*/g,' ')
  const ready=!!id&&model===id&&!publicOnly
  const reviewing=!!project&&review===project&&!ready
  const context=conversationText(brief,id??'',publicOnly?[]:thread)
  useEffect(()=>setReview(undefined),[project,id])
  async function submit(value=brief,mode:'enable'|'once'|'continue'='continue'){
    if(!id||!project||!value||busy||document.hidden)return
    if(!ready&&mode==='continue'){setReview(project);return}
    const outgoing=conversationText(value,id,mode==='once'?[]:thread)
    setReview(undefined)
    if(await ask(project,value,{id,project,brief:value,text:outgoing.text,mode,
      approved:true,own:true,...(mode!=='continue'&&{allowance:true}),...(publicOnly&&{publicOnly:true})}))edit('')
  }
  const footer=<div className="chat-send">
    <div className="chat-line">
      <details key={project} className="chat-detail">
        <summary>What’s shared?</summary>
        <span>{name??'ChatGPT'}{ready&&context.count?' · '+context.count+' previous '+(context.count===1?'reply':'replies'):''}</span>
        <p>OpenAI receives your message and connection details. Follow-ups can include up to 12 recent exchanges in this project with the same account and model.</p>
        <p>One-off messages, local replies, private notes and files stay out of future requests.</p>
        <p>Each step can use your allowance, even if you stop early.</p>
        <details><summary>What else can be sent?</summary>
          <p>Instructions, calculations, specialist requests, findings, drafts and reviews. The first reply uses only instructions and your new message. Later steps may use project history.</p>
          <p>Tool suggestions can include field names and types if enabled. Saved rows stay private.</p>
        </details>
        <pre>{context.text}</pre>
        {reviewing&&!!context.count&&<details><summary>Send once</summary><pre>{conversationText(brief,id!,[]).text}</pre></details>}
        {ready&&<button onClick={()=>send({kind:'assist',request:{op:'pauseChat'}})}>Ask me each time</button>}
      </details>
    </div>
    {reviewing&&<div className="chat-check">
      <p>{publicOnly?'Send only your own public text.':'Continue with ChatGPT across projects on this Mac? Each project has its own conversation. Send only your own information.'}</p>
      <p>Uses your included allowance for this work. You can stop at any time. No one is contacted.</p>
      <p>Sending confirms a personal plan with app credits off and Planetary’s limit below 100% in <a target="_blank" rel="noopener noreferrer" href="https://chatgpt.com/settings/usage">ChatGPT Usage</a>.</p>
      <div className="chat-line">
        {!publicOnly&&<button disabled={!brief} className="cta" onClick={()=>submit(brief,'enable')}>Use ChatGPT and send</button>}
        <button disabled={!brief} className={publicOnly?'cta':'quiet'} onClick={()=>submit(brief,'once')}>{publicOnly?'Send my public text once':'Send once'}</button>
        <button className="quiet" onClick={()=>setReview(undefined)}>Cancel</button>
      </div>
    </div>}
    {project&&reply?.message&&!reply.result&&<p role="status">{reply.message}</p>}
  </div>
  return {footer,submit,reviewing,ready}
}
