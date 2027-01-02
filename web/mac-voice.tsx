import {computer,windows} from './desktop.ts'
import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import type {AgentJob} from '../src/eight/node-agent.ts'

type Snapshot={played?:number,state:string,text?:string,ready?:boolean,original?:string,caution?:string,listening?:boolean}
type Bridge={postMessage:(command:Record<string,string>)=>Promise<Snapshot>}
type Props={
  enabled:boolean,scope:string,goal?:string,creating?:string,provider:string,route:string,
  text:string,limit:number,edit:(value:string)=>void,submit:()=>Promise<unknown>,
  busy:boolean,chatting?:boolean,review:boolean,job?:AgentJob,error?:string
}
type Session={
  id:string,scope:string,route:string,lang:string,auto:boolean,state:string,caption:string,
  reading?:string,remainder?:string,aside?:boolean,priorAside?:number,command?:string,pending?:boolean,listening?:boolean,voice:string,previous?:string,message?:string,job?:string,deadline:number
}
const failures:Record<string,string>={
  denied:windows?'Allow desktop apps to use your microphone in Windows privacy settings.':'Allow Planetary in System Settings → Privacy & Security → Microphone.',
  permission:'Allow microphone access, then tap the mic again.',
  failed:`Can’t hear you. Check the ${computer}’s sound input and try again.`,
  noVoice:'No system voice available. Your reply is in the chat.'
}

// Polling is also a lease. Closing, suspending or losing the page stops the native tap.
export function useVoice(props:Props){
  const bridge=(window as Window & {webkit?:{messageHandlers?:{planetaryVoice?:Bridge}}}).webkit?.messageHandlers?.planetaryVoice
  const current=useRef<Session>(undefined)
  const latest=useRef(props)
  const [notice,warn]=useState('')
  const [alternate,keep]=useState<{scope:string,text:string,original:string}>()
  const [voice,chooseVoice]=useState('pocket')
  const [,refresh]=useState(0)
  const [language,setLanguage]=useState(navigator.language.startsWith('es')?'es':'en')
  const redraw=()=>refresh(n=>n+1)
  function stop(reason=''){
    const s=current.current
    if(!s)return
    current.current=undefined
    void bridge?.postMessage({op:'cancel',id:s.id}).catch(()=>{})
    warn(reason)
    redraw()
  }
  useLayoutEffect(()=>{
    latest.current=props
    if(alternate&&(props.text!==alternate.text||props.scope!==alternate.scope)){keep(undefined);warn('')}
    const s=current.current
    if(!s)return
    if(s.state==='waiting'&&s.scope.startsWith('home/')&&props.creating===s.message&&props.goal===s.message)s.scope=props.scope
    if(!props.enabled||props.scope!==s.scope||props.route!==s.route||props.error||
       props.text&&props.text!==s.message||s.state!=='waiting'&&props.busy)stop()
  })
  useEffect(()=>{
    const cancel=()=>stop()
    const escape=(event:KeyboardEvent)=>{if(event.key==='Escape')stop()}
    const leave=(event:Event)=>{
      if(current.current&&event.target instanceof Element&&event.target.closest('button,a,input,dialog')&&
         !event.target.closest('.voice-bar'))stop()
    }
    document.addEventListener('pointerdown',leave,true)
    document.addEventListener('focusin',leave,true)
    window.addEventListener('keydown',escape)
    window.addEventListener('blur',cancel)
    document.addEventListener('visibilitychange',cancel)
    const timer=bridge?setInterval(()=>{if(current.current)void tick(current.current)},150):undefined
    return ()=>{
      clearInterval(timer)
      document.removeEventListener('pointerdown',leave,true)
      document.removeEventListener('focusin',leave,true)
      window.removeEventListener('keydown',escape)
      window.removeEventListener('blur',cancel)
      document.removeEventListener('visibilitychange',cancel)
      stop()
    }
  },[!!bridge])

  function start(lang:string){
    if(!bridge||!props.enabled||props.busy||props.text||document.hidden)return
    stop()
    window.speechSynthesis?.cancel()
    warn('')
    setLanguage(lang)
    const s:Session={id:crypto.randomUUID(),lang,voice,scope:props.scope,route:props.route,auto:false,
      state:'starting',caption:'',command:'start',deadline:Date.now()+15000}
    current.current=s
    redraw()
    void tick(s)
  }
  async function tick(s:Session){
    if(!bridge||s.pending||current.current!==s)return
    if(document.querySelector('dialog[open]')){stop();return}
    if(document.hidden||Date.now()>s.deadline){stop('Voice stopped. You can continue in the chat.');return}
    const request:Record<string,string>={op:s.command??'poll',id:s.id,lang:s.lang,voice:s.voice}
    s.command=undefined
    if(s.state==='waiting'){
      const {job,error}=latest.current
      if(error){stop();return}
      if(s.aside){
        if(!job||job.id!==s.previous||job.error||job.waiting||job.searchOffer){stop();return}
        if(job.aside&&job.aside.message===s.message&&job.aside.ms!==undefined&&job.aside.reply&&job.aside.at!==s.priorAside){
          request.op='speak'
          request.reply=job.aside.reply
        }else if(job.ms!==undefined){stop();return}
      }else if(job&&job.id!==s.previous){
        if(job.message!==s.message||job.error||job.waiting||job.searchOffer||s.job&&job.id!==s.job){stop();return}
        s.job=job.id
        if(job.ms!==undefined){
          if(!job.outcome?.text){stop();return}
          const reply=[job.outcome.text,job.outcome.question].filter(Boolean).join(' ')
          if(reply.length>4000){stop('Long reply ready to read in the chat.');return}
          request.op='speak'
          request.reply=reply
        }
      }else if(s.job){stop();return}
    }
    if(s.state==='resuming'&&request.op==='speak'&&s.remainder)request.reply=s.remainder
    if(request.op==='speak'){s.reading=request.reply;s.remainder=undefined}
    s.pending=true
    try{
      const answer=await bridge.postMessage(request)
      if(current.current!==s||document.hidden)return
      if(answer.state==='idle'||failures[answer.state]){stop(failures[answer.state]);return}
      if(s.state==='waiting'&&request.op==='poll')return
      s.listening=answer.listening
      // Native playback acknowledges complete phrases in UTF-16. Keep
      // the unfinished phrase in this session only, never in model context.
      if(s.reading&&(request.op==='interrupt'||s.state==='speaking'&&answer.state==='listening')){
        const offset=answer.played
        s.remainder=s.reading.slice(typeof offset==='number'&&Number.isSafeInteger(offset)&&offset>0&&offset<=s.reading.length?offset:0).trim()
        s.reading=undefined
      }
      if(answer.state==='spoken'){
        s.state='starting';s.caption='';s.message=undefined;s.job=undefined
        s.deadline=Date.now()+15000
        s.command='next'
      }else if(answer.state==='final'||answer.state==='draft'){
        const value=answer.text?.trim().replace(/\s*\n\s*/g,' ')
        const p=latest.current
        if(!value){stop('I didn’t catch that. Tap the mic to try again.');return}
        if(p.text||p.busy){stop();return}
        if(!s.auto||answer.state==='draft'||value.length>p.limit){
          const reason=answer.caution==='check'?'I heard two versions. Check the wording before sending.':
            answer.caution==='overlap'?'Check what I heard during playback before sending.':
            answer.caution==='unavailable'?'Final transcription unavailable. Check the live caption.':
            answer.caution==='paused'?'I stopped listening. Review your draft.':''
          stop(value.length>p.limit?'Shorten your draft before sending.':reason)
          p.edit(value)
          if(answer.original&&answer.original!==value)keep({scope:p.scope,text:value,original:answer.original})
          return
        }
        if(s.remainder&&/^(?:continue reading|resume reading|sigue leyendo)[.!?]*$/iu.test(value)){
          s.command='speak';s.state='resuming';s.caption='';redraw();return
        }
        // Render the final draft first so the same command / tool / permission
        // checks as a typed message run before any automatic submission.
        s.message=value;s.state='review';s.previous=p.job?.id;s.aside=p.chatting;s.priorAside=p.job?.aside?.at
        p.edit(value)
      }else{
        if(s.state==='speaking'&&answer.state==='listening'){
          s.message=undefined;s.job=undefined
        }
        if(s.state!==answer.state)s.deadline=Date.now()+(answer.state==='speaking'?420000:110000)
        s.state=answer.state;s.caption=answer.text??''
        if(answer.state==='listening'&&answer.ready&&s.auto&&!s.command)s.command='pause'
      }
      redraw()
    }catch{if(current.current===s)stop('Voice stopped. Tap the mic to try again.')}
    finally{s.pending=false}
  }
  useEffect(()=>{
    const s=current.current
    if(s?.state!=='review')return
    if(s.aside&&(!props.chatting||props.job?.id!==s.previous)||document.querySelector('dialog[open]')||!document.hasFocus()||!props.provider||props.text!==s.message||props.review||props.busy||document.hidden){
      stop('Review this message before sending.')
      return
    }
    s.state='waiting';s.deadline=Date.now()+180000
    redraw()
    void props.submit().then(ok=>{if(!ok&&current.current===s)stop()}).catch(()=>{if(current.current===s)stop()})
  })
  const s=current.current
  const recording=s&&['starting','listening','finishing','review'].includes(s.state)
  const label=s?.state==='listening'?'Listening':s?.state==='speaking'?'Speaking':s?.state==='waiting'?'Waiting for reply':s?.state==='starting'?'Starting…':'Finishing…'
  return {
    recording,caption:s?.caption,
    button:bridge&&props.enabled&&!s&&!props.text&&!props.busy&&
      <button type="button" className="icon mic" aria-label="Voice input" title="Voice input" onClick={e=>{if(e.isTrusted)start(language)}}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3"/>
        </svg>
      </button>,
    bar:s?<div className="voice-bar" role="group" aria-label="Voice conversation">
      <span role="status">{label}</span>
      {s.state==='listening'&&<>
        {!s.caption&&<select aria-label="Speech language" value={language} onChange={e=>{if(e.isTrusted)start(e.target.value)}}>
          <option value="en">English</option><option value="es">Español</option>
        </select>}
        {props.provider&&<button type="button" aria-pressed={s.auto} onClick={e=>{
          if(!e.isTrusted)return
          s.auto=!s.auto
          s.command=s.auto?'warm':'cool'
          redraw()
        }}>Hands-free</button>}
        {s.auto&&<select aria-label="Reply voice" value={s.voice} onChange={e=>{
          if(!e.isTrusted)return
          s.voice=e.target.value;chooseVoice(s.voice);s.command='warm'
        }}>
          <option value="pocket">Pocket voice</option><option value="system">{windows?'Windows':'Mac'} voice</option>
        </select>}
        <button type="button" onClick={e=>{if(e.isTrusted)s.command='finish'}}>{s.auto?'Send now':'Done'}</button>
      </>}
      {s.state==='waiting'&&props.chatting&&!s.aside&&s.job===props.job?.id&&<button type="button" onClick={e=>{
        if(!e.isTrusted||current.current!==s)return
        s.state='starting';s.command='follow';s.caption='';s.message=undefined;s.job=undefined
        s.deadline=Date.now()+15000;redraw()
      }}>Ask while working</button>}
      {s.state==='speaking'&&<button type="button" onClick={()=>{s.command='interrupt'}}>Interrupt</button>}
      <button type="button" className="end" onClick={()=>stop()}>End voice</button>
      {s.state==='listening'&&s.auto&&s.remainder&&<div>{s.lang==='es'?'Di «sigue leyendo» para continuar.':'Say “continue reading” to resume.'}</div>}
      {s.state==='listening'&&props.provider&&<div>{s.auto?'Sends to '+props.provider+' after a pause. '+(!windows&&s.voice==='pocket'?'Mic stays on during replies so you can interrupt.':'Tap Interrupt to speak.'):'Hands-free sends to '+props.provider+' after a pause and reads replies aloud.'}</div>}
      {s.state==='speaking'&&<div>{s.listening?'Mic on · Speak to interrupt':'Mic off · Tap Interrupt to speak'}</div>}
    </div>:<>{notice&&<small role="status">{notice}</small>}
      {alternate&&props.scope===alternate.scope&&props.text===alternate.text&&<details className="voice-caption">
        <summary>Compare live caption</summary><p>{alternate.original}</p>
        <button type="button" onClick={()=>props.edit(alternate.original)}>Use live caption</button>
      </details>}</>
  }
}
