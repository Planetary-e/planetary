import { useEffect,useRef,useState } from 'react'
import { Action,Card,Intro,expiration } from './shared.tsx'
import { ChannelStatus } from './channel.tsx'
import type { Command,ChannelView,Organizer } from '../src/contracts.ts'
import { precontact } from '../src/match-priority.ts'
import type { Selection } from '../src/team.ts'
import type { FitReview } from '../src/applicability.ts'
import type { Advice } from '../src/reason.ts'

type Session={peer:string,scope:string,revision:number,view:Organizer,channel:ChannelView}
type Props={names:string[],token:string,request:(name:string,payload?:{command:Command,scope:string,revision:number},signal?:AbortSignal)=>Promise<unknown>}
const title=(name:string)=>name[0].toUpperCase()+name.slice(1)
function selection(row:Session):Selection|undefined{
  const c=row.channel,w=row.view.work
  if(!w?.response?.team||!w.response.model||w.closed||w.outcome||w.clarification||!w.task||
    w.expires<=Date.now()||!c.verified||c.unavailable||c.pending||c.paused||c.closing)return
  return {peer:row.peer,scope:row.scope,revision:row.revision,work:w.id,task:w.task}
}

async function localReview(token:string,body:object,signal:AbortSignal){
  const response=await fetch('/api/team',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
    signal:AbortSignal.any([signal,AbortSignal.timeout(155000)]),
    headers:{authorization:'Bearer '+token,'content-type':'application/json'},
    body:JSON.stringify(body)})
  const data=await response.json()
  if(!response.ok)throw Error(data.error)
  return data
}

function DiscoveryWording({token,peer,single=false,disabled=false}:{
  token:string,peer:string,single?:boolean,disabled?:boolean
}){
  const [wording,setWording]=useState('')
  const [status,setStatus]=useState('')
  const [question,setQuestion]=useState('')
  const [busy,setBusy]=useState(false)
  const controller=useRef<AbortController|null>(null)
  const input=useRef<HTMLInputElement>(null)
  useEffect(()=>()=>{controller.current?.abort()},[])
  // A local check can neither submit the form nor edit the discovery text.
  // Stop pending submissions including implicit Enter while a question is open.
  function reset(){
    controller.current?.abort()
    controller.current=null
    setBusy(false);setStatus('');setQuestion('')
    input.current?.setCustomValidity('')
  }
  async function check(){
    const control=controller.current=new AbortController()
    setBusy(true);setStatus('');setQuestion('')
    input.current?.setCustomValidity('Wait for the local check or stop it.')
    try{
      const answer=await localReview(token,{action:'checkWording',approved:true,wording},control.signal)
      if(control.signal.aborted)return
      reset()
      if(answer.question){
        setQuestion(answer.question)
        input.current?.setCustomValidity('Edit the wording or choose to keep it.')
      }else setStatus('The request looks specific. Review it before searching.')
    }catch{
      if(!control.signal.aborted){
        reset()
        setStatus('Local check unavailable. Review the wording yourself.')
      }
    }
  }
  return <div>
    <label>Discovery wording for {title(peer)}
      <input ref={input} name={single?'wording':peer} required={single} maxLength={240} disabled={disabled}
        value={wording} onChange={e=>{reset();setWording(e.target.value)}}/>
    </label>
    {wording.trim()&&!disabled&&<>
      {busy?<Action secondary onClick={reset}>Stop wording check</Action>:
        question?<div className="lesson" role="status">
          <strong>{question}</strong>
          <p>Edit the wording above to clarify. Include only details you want used for discovery.</p>
          <Action secondary onClick={reset}>Keep my wording</Action>
        </div>:<Action secondary onClick={check}>Check wording privately</Action>}
      {status&&<p role="status">{status}</p>}
    </>}
  </div>
}

function OfferCheck({row,token,wording}:{row:Session,token:string,wording:string}){
  const [need,setNeed]=useState(wording)
  const [review,setReview]=useState<FitReview>()
  const [second,setSecond]=useState<FitReview>()
  const [error,setError]=useState('')
  const [checking,setChecking]=useState(false)
  const controller=useRef<AbortController|null>(null)
  const work=row.view.work!
  useEffect(()=>{
    const timer=setTimeout(()=>{controller.current?.abort();setReview(undefined);setSecond(undefined)},Math.max(0,work.expires-Date.now()))
    return ()=>{clearTimeout(timer);controller.current?.abort()}
  },[work.expires])
  async function check(rethink=false){
    if(controller.current)return
    const control=controller.current=new AbortController()
    setChecking(true);setError('');setSecond(undefined)
    if(!rethink)setReview(undefined)
    try{
      const data=await localReview(token,{approved:true,need,effort:rethink?'medium':undefined,peer:row.peer,revision:row.revision,
        scope:row.scope,work:work.id,offer:work.offer!.id},control.signal)
      if(!control.signal.aborted&&data.expires>Date.now()){
        if(rethink)setSecond(data.answer)
        else setReview(data.answer)
      }
    }catch(error){setError(control.signal.aborted?'Review stopped.':String(error))}
    finally{controller.current=null;setChecking(false)}
  }
  const label={supported:'Likely fit',different:'Different work',unclear:'Needs clarification'}
  return <div className="lesson">
    <label>Need to compare privately<input maxLength={240} value={need} disabled={checking}
      onChange={e=>{setNeed(e.target.value);setReview(undefined);setSecond(undefined);setError('')}}/></label>
    <p className="small">Only this need and the verified offer go to local Qwen. No message is sent. Check the comparison before deciding.</p>
    {checking?<Action danger onClick={()=>controller.current?.abort()}>Stop comparison</Action>:
      <Action secondary disabled={!need.trim()} onClick={()=>check()}>Check fit with Qwen</Action>}
    {error&&<p role="alert">{error}</p>}
    {review&&<div role="status"><strong>{label[review.verdict]}</strong>
      <p>{review.comparison}</p>
      {review.verdict!=='supported'&&!row.channel.weak&&!second&&!checking&&
        <Action secondary onClick={()=>check(true)}>Recheck with medium thinking</Action>}
      {second&&<><p>Second opinion · <strong>{label[second.verdict]}</strong></p><p>{second.comparison}</p>
        {second.verdict!==review.verdict&&<p>The readings differ. Check the original offer yourself.</p>}</>}
      {review.verdict!=='supported'&&<p>Verify the gap yourself. You can revise the need locally or close this conversation.</p>}
    </div>}
  </div>
}

export function TeamBoard({names,token,request}:Props){
  const [rows,setRows]=useState<Record<string,Session>>({})
  const [errors,setErrors]=useState<Record<string,string>>({})
  const [busy,setBusy]=useState<Record<string,boolean>>({})
  const [picked,setPicked]=useState<Record<string,string>>({})
  const [draft,setDraft]=useState<{key:string,answer:Advice,expires:number}>()
  const [message,setMessage]=useState('')
  const [thinking,setThinking]=useState(false)
  const controller=useRef<AbortController|null>(null)
  const searches=useRef<Record<string,{work:string,need:string}>>({})
  const writes=useRef(new Set<string>())
  const stamp=useRef<Record<string,number>>({})
  const roster=names.join('/')
  function verify(raw:unknown,name:string){
    const row=raw as Session
    if(row.peer!==name||row.view.role!=='a'||row.channel.team!==name)throw Error('Check this enrollment.')
    return row
  }
  useEffect(()=>{
    const stop=new AbortController()
    const timers=names.map(name=>{
      let reading=false
      async function poll(){
        if(reading||writes.current.has(name))return
        reading=true
        const seen=stamp.current[name]
        try{
          const next=verify(await request(name,undefined,stop.signal),name)
          if(!stop.signal.aborted&&seen===stamp.current[name]){
            const work=next.view.work
            if(!work||work.closed||work.invitation||work.expires<=Date.now())delete searches.current[name]
            setRows(old=>({...old,[name]:next}))
          }
        }catch{
          if(!stop.signal.aborted&&seen===stamp.current[name])setRows(old=>{const copy={...old};delete copy[name];return copy})
        }finally{reading=false}
      }
      void poll()
      return setInterval(poll,1600)
    })
    return ()=>{stop.abort();timers.forEach(clearInterval);controller.current?.abort()}
  },[roster,request])
  const advice=precontact(Object.values(rows).flatMap(({peer,view,channel:c})=>{
    const search=searches.current[peer],w=view.work
    return search&&w&&search.work===w.id&&!w.closed&&w.expires>Date.now()&&c.fit!==undefined&&
      !c.unavailable&&!c.paused&&!c.closing&&['matched','requested','active'].includes(c.stage)?
      [{id:peer,need:search.need,score:c.fit}]:[]
  }))
  const ready=names.every(n=>rows[n])
  const active=Object.values(rows).find(r=>r.view.work&&!r.view.work.closed)?.view.work
  const refs=names.flatMap(n=>{
    const ref=rows[n]&&selection(rows[n])
    return ref&&picked[n]===JSON.stringify(ref)?[ref]:[]
  })
  const key=JSON.stringify(refs)
  useEffect(()=>{
    setDraft(undefined)
    controller.current?.abort()
  },[key])
  useEffect(()=>{
    if(!draft)return
    const timer=setTimeout(()=>setDraft(undefined),Math.max(0,draft.expires-Date.now()))
    return ()=>clearTimeout(timer)
  },[draft])
  async function send(row:Session,...commands:Command[]){
    const name=row.peer
    if(writes.current.has(name))return
    stamp.current[name]=(stamp.current[name]??0)+1
    writes.current.add(name)
    setBusy(old=>({...old,[name]:true}))
    setErrors(old=>({...old,[name]:''}))
    try{
      for(const command of commands){
        row=verify(await request(name,{command,scope:row.scope,revision:row.revision}),name)
        if(command.action==='findSkill'&&row.view.work)searches.current[name]={work:row.view.work.id,need:command.wording}
        if(command.action==='closeWork'||command.action==='clearWork')delete searches.current[name]
        setRows(old=>({...old,[name]:row}))
      }
    }catch(error){setErrors(old=>({...old,[name]:String(error)}))}
    finally{writes.current.delete(name);setBusy(old=>({...old,[name]:false}))}
  }
  async function combine(){
    if(controller.current||refs.length<2)return
    const control=controller.current=new AbortController()
    setThinking(true);setDraft(undefined);setMessage('')
    try{
      const data=await localReview(token,{selected:refs,approved:true},control.signal)
      if(!control.signal.aborted&&data.expires>Date.now())setDraft({key,...data})
    }catch(error){setMessage(control.signal.aborted?'Stopped. Check the current permissions.':String(error))}
    finally{controller.current=null;setThinking(false)}
  }
  return <main className="planetary-main">
    <Intro eyebrow="Alex · Local team" title="One objective, separate conversations">
      Each contributor sees only what you approve for them. A match never sends a question.
    </Intro>
    {!active&&ready&&<Card title="Discover contributors">
      <form onSubmit={e=>{
        e.preventDefault()
        const form=new FormData(e.currentTarget)
        if(!names.some(n=>String(form.get(n)||'').trim())){
          setMessage('Enter at least one discovery description.')
          return
        }
        setMessage('')
        const objective=String(form.get('objective')),criteria=String(form.get('criteria'))
        for(const name of names){
          const wording=String(form.get(name)||'').trim()
          if(wording&&!rows[name].view.work)void send(rows[name],{action:'objective',objective,criteria},
            {action:'findSkill',approved:true,wording})
        }
      }}>
        <label>Private team objective<textarea required name="objective" maxLength={460}/></label>
        <label>Success criterion<input required name="criteria" maxLength={180}/></label>
        <p>Enter the same need or different roles. Leave a field blank to skip it. The local relays receive fingerprints and deadlines. Topics may be inferred.</p>
        <p className="small">Optional wording checks send just one field to offline Qwen. You can revise it privately. Only searching publishes a fingerprint.</p>
        <div className="team-grid">{names.map(n=><DiscoveryWording key={n} token={token} peer={n} disabled={!!rows[n]?.view.work}/>)}</div>
        {names.every(n=>rows[n]?.view.work?.closed)?<p>Clear a closed workspace before starting another search.</p>:<>
          <Action submit disabled={Object.values(busy).some(Boolean)}>Search selected routes</Action>
          {message&&<p role="status">{message}</p>}
        </>}
      </form>
    </Card>}
    {active&&<Card title={active.objective!}><p>{active.criteria}</p>
      <p className="small">Only selected replies with separate permission can enter a local draft. Closing a conversation stops future use. Recipients may keep earlier copies.</p>
    </Card>}
    <div className="team-grid">{names.map(name=>{
      const row=rows[name]
      if(!row)return <Card key={name} title={title(name)}>Checking the workspace…</Card>
      const w=row.view.work,c=row.channel,ref=selection(row)
      const assessment=advice.get(name)
      const act=(command:Command)=>void send(row,command)
      return <section key={name} aria-label={title(name)+' workspace'}>
        <fieldset className="interaction" disabled={busy[name]}>
          <Card title={title(name)}>
            {errors[name]&&<p role="alert">{errors[name]}</p>}
            {w&&<ChannelStatus channel={c} organizer perform={act}/>}
            {w&&!w.closed&&<p className="small">Expires {expiration(w.expires)}</p>}
            {!w&&!active&&<p>Available for a private search.</p>}
            {w?.closed?<><p>Closed · {w.closed}</p><Action disabled={c.closing} secondary onClick={()=>act({action:'clearWork'})}>Clear workspace</Action></>:
              <>
                {active&&(!w||c.stage==='idle'||c.stage==='stopped')&&<form onSubmit={e=>{
                  e.preventDefault()
                  const wording=String(new FormData(e.currentTarget).get('wording'))
                  const find={action:'findSkill',approved:true,wording} as const
                  if(w)act(find)
                  else void send(row,{action:'objective',objective:active.objective!,criteria:active.criteria!},find)
                }}>
                  <DiscoveryWording token={token} peer={name} single/>
                  <p className="small">A wording check uses only this field with offline Qwen. Searching sends a fingerprint to the relay. It may reveal the topic.</p>
                  <Action submit>Search this route</Action>
                </form>}
                {c.stage==='listing'&&<p>{c.fit!==undefined?'Weak match withheld. No contact requested.':'Waiting for a relevant offer.'}</p>}
                {c.stage==='matched'&&<p className="small" role="status">{assessment?({
                  review:'Worth reviewing first. Similar wording alone cannot establish fit.',
                  tentative:'Possible paraphrase. This weak match leads so far. Review only if you want to alert this person.',
                  hold:'Hold off for now. The signal is weak or too close to another result. Consider clarifying the service first.',
                  wait:'Another match currently ranks higher for this wording. Consider checking it first.'
                })[assessment]:'Compare manually. The original search wording or a current result is unavailable.'}</p>}
                {c.stage==='matched'&&c.weak&&<details>
                  <summary>Weak match withheld</summary>
                  <p>This may be unrelated. Asking for a private channel alerts {title(name)}. Your objective and search wording stay private.</p>
                  <Action secondary disabled={c.pending} onClick={()=>act({action:'requestWeakChannel'})}>Request channel for weak match</Action>
                </details>}
                {c.stage==='matched'&&!c.weak&&<><p>Possible fit. Verify before sharing anything.</p><Action secondary={assessment==='wait'} disabled={c.pending} onClick={()=>act({action:'requestChannel'})}>Request private channel</Action></>}
                {c.stage==='active'&&w&&!w.offer&&!c.awaitingOffer&&<Action onClick={()=>act({action:'inspectWork'})}>Verify and read offer</Action>}
                {w?.offer&&<blockquote>{w.offer.text}</blockquote>}
                {w?.offer&&!w.invitation&&(!w.offer.model?<p className="small">Manual review only. The contributor has not allowed model use.</p>:
                  c.verified&&!c.unavailable&&!c.paused&&!c.pending&&!c.closing&&!c.queued&&w.expires>Date.now()&&
                  <OfferCheck key={JSON.stringify([row.scope,row.revision,w.id,w.offer.id])} row={row} token={token}
                    wording={searches.current[name]?.work===w.id?searches.current[name].need:''}/>)}
                {w?.offer&&!w.invitation&&<Action onClick={()=>act({action:'inviteWork',history:false})}>Invite to collaborate</Action>}
                {w?.invitation&&!w.decision&&<p>Waiting for consent.</p>}
                {w?.decision==='declined'||w?.declined?<p>Declined.</p>:w?.decision==='accepted'&&!w.request&&<form onSubmit={e=>{
                  e.preventDefault()
                  const f=new FormData(e.currentTarget)
                  act({action:'askWork',text:String(f.get('question')),model:f.has('model')})
                }}>
                  <label>Question for {title(name)}<textarea name="question" required maxLength={400}/></label>
                  <label className="attest"><input name="model" type="checkbox"/>Allow their local Qwen to use this question for the task.</label>
                  <Action submit>Queue question</Action>
                </form>}
                {w?.request&&<p>Asked · {w.request.text}</p>}
                {w?.response&&<><blockquote>{w.response.text}</blockquote><p>Evidence · {w.response.source}</p>
                  {w.outcome?<p>Reviewed · {w.outcome}</p>:ref?<label className="attest"><input type="checkbox" checked={picked[name]===JSON.stringify(ref)}
                    onChange={e=>{const value=e.target.checked?JSON.stringify(ref):'';setPicked(old=>({...old,[name]:value}))}}/>Include {title(name)} in private synthesis</label>:
                    <p>Unavailable for synthesis. Check the grant and connection.</p>}
                  {!w.outcome&&<details><summary>Review this contribution</summary>
                    <form onSubmit={e=>{
                      e.preventDefault()
                      const f=new FormData(e.currentTarget)
                      act({action:'reviewWork',reason:String(f.get('reason')),accept:f.get('decision')==='accept'})
                    }}>
                      <p>Recording a decision privately ends synthesis access for this reply.</p>
                      <label>Assessment<input name="reason" maxLength={180} required/></label>
                      <label>Decision<select name="decision" required defaultValue=""><option disabled value="">Choose…</option>
                        <option value="accept">Accept</option><option value="reject">Needs revision</option>
                      </select></label>
                      <Action secondary submit>Record private decision</Action>
                    </form>
                  </details>}</>}
                {w&&<div className="actions"><Action danger onClick={()=>act({action:'closeWork'})}>Close conversation</Action></div>}
              </>}
          </Card>
        </fieldset>
      </section>
    })}</div>
    {active&&<Card title="Private synthesis">
      <p>Use the shared objective, criterion and selected answers with their evidence. No other notes or conversations. Review the draft yourself. Nothing is sent.</p>
      {thinking?<Action danger onClick={()=>controller.current?.abort()}>Stop synthesis</Action>:
        <Action disabled={refs.length<2} onClick={combine}>Combine selected replies with Qwen</Action>}
      {message&&<p role="status">{message}</p>}
      {draft?.key===key&&draft.expires>Date.now()&&<div className="finding" role="status">
        <h3>Private team draft</h3><p>{draft.answer.proposal}</p><p>{draft.answer.evidence}</p><p>{draft.answer.question}</p>
        <Action secondary onClick={()=>setDraft(undefined)}>Discard draft</Action></div>}
    </Card>}
  </main>
}
