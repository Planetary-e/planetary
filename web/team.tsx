import { gemmaId } from '../src/effort.ts'
import { useEffect,useRef,useState } from 'react'
import { Action,Card,Intro,expiration } from './shared.tsx'
import { ChannelStatus } from './channel.tsx'
import { Coverage } from './coverage.tsx'
import { PersonalAgent } from './personal-agent.tsx'
import { Collaboration } from './collaboration.tsx'
import { statedOverlap } from '../src/overlap.ts'
import { teamProgress } from '../src/team-progress.ts'
import type { Command,ChannelView,Organizer } from '../src/contracts.ts'
import { canWithdrawSearch,reviewSearches,trackSearch,type Search } from '../src/search-review.ts'
import type { Selection } from '../src/team.ts'
import type { FitReview } from '../src/applicability.ts'
import type { Advice } from '../src/reason.ts'

type Session={peer:string,scope:string,revision:number,view:Organizer,channel:ChannelView,humanReplies?:import('../src/mail.ts').Message[]}
type Props={names:string[],token:string,request:(name:string,payload?:{command:Command,scope:string,revision:number},signal?:AbortSignal)=>Promise<unknown>}
const title=(name:string)=>name[0].toUpperCase()+name.slice(1)
function selection(row:Session):Selection|undefined{
  const c=row.channel,w=row.view.work
  if(!w?.response?.team||w.response.model!==gemmaId||w.closed||w.outcome||w.clarification||!w.task||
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
    <p className="small">Only this need and the verified offer go to local Gemma. No message is sent. Check the comparison before deciding.</p>
    {checking?<Action danger onClick={()=>controller.current?.abort()}>Stop comparison</Action>:
      <Action secondary disabled={!need.trim()} onClick={()=>check()}>Check fit with Gemma</Action>}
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

function Outcome(){
  const [result,setResult]=useState('')
  return <details className="alpha-outcome">
    <summary>Assess the whole objective</summary>
    <p>Compare the result with your success criterion. This self-assessment stays in this view until the work changes or you leave. It never approves a reply or closes a conversation.</p>
    {result?<><p role="status">{result}</p><Action secondary onClick={()=>setResult('')}>Clear assessment</Action></>:
      <form onSubmit={e=>{
        e.preventDefault()
        const data=new FormData(e.currentTarget)
        setResult(String(data.get('result'))+' · '+String(data.get('help')))
      }}>
        <label>Was your goal achieved?<select required name="result" defaultValue="">
          <option value="" disabled>Choose an outcome</option>
          <option>Met the criterion</option><option>Needs more work</option><option>Stopped without a result</option>
        </select></label>
        <label>Who contributed to the result?<select required name="help" defaultValue="">
          <option value="" disabled>Choose a contribution</option>
          <option>Someone I could not identify at the start</option><option>Only people I already knew</option>
          <option>No external contribution</option><option>Unsure</option>
        </select></label>
        <Action secondary submit>Confirm in this view</Action>
      </form>}
  </details>
}

export function TeamBoard({names,token,request}:Props){
  const [book,setBook]=useState(names[0])
  const [detail,setDetail]=useState<{peer:string,scope:string,id:string}>()
  const [edit,setEdit]=useState(0)
  const objectiveField=useRef<HTMLTextAreaElement>(null)
  const [rows,setRows]=useState<Record<string,Session>>({})
  const [errors,setErrors]=useState<Record<string,string>>({})
  const [busy,setBusy]=useState<Record<string,boolean>>({})
  const [picked,setPicked]=useState<Record<string,string>>({})
  const [draft,setDraft]=useState<{key:string,answer:Advice,expires:number}>()
  const [message,setMessage]=useState('')
  const [thinking,setThinking]=useState(false)
  const controller=useRef<AbortController|null>(null)
  const searches=useRef<Record<string,Search>>({})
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
            const search=searches.current[name]
            if(search&&(!work||work.closed||work.expires<=Date.now()||work.id!==search.work||
              next.scope!==search.scope||next.channel.stage==='stopped'))delete searches.current[name]
            else if(search&&work?.invitation)search.need=''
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
  const {advice,caution,refine,missing,distinct}=reviewSearches(Object.values(rows),searches.current,Date.now())
  const ready=names.every(n=>rows[n])
  const progress=teamProgress(names.flatMap(n=>rows[n]??[]),Date.now())
  const active=progress.goal
  const primary=names.filter(name=>!rows[name]?.channel.reserve)
  const sources=primary.flatMap(peer=>{
    const r=rows[peer],w=r?.view.work,c=r?.channel
    if(!w||w.closed||w.human||w.outcome||w.clarification||w.expires<=Date.now()||
      !c.verified||c.unavailable||c.closing||c.paused||c.pending||c.queued||
      !(w.decision==='declined'||w.declined||w.response))return []
    return [{peer,scope:r.scope,revision:r.revision,work:w.id}]
  })
  const canReplace=active&&ready&&sources.length===3&&progress.declined===1&&progress.replies===2
  const privateRow=rows[book]
  const focused=detail&&rows[detail.peer]
  const open=(row:Session)=>{
    if(!row.view.work)return
    setDraft(undefined)
    controller.current?.abort()
    setDetail({peer:row.peer,scope:row.scope,id:row.view.work.id})
    window.scrollTo(0,0)
  }
  const refs=names.flatMap(n=>{
    const ref=rows[n]&&selection(rows[n])
    return ref&&picked[n]===JSON.stringify(ref)?[ref]:[]
  })
  const key=JSON.stringify(refs)
  const limits=draft?.key===key&&draft.expires>Date.now()?
    statedOverlap(refs.map(s=>rows[s.peer].view.work!.response!.text)):undefined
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
        if(command.action==='findSkill'&&row.view.work)trackSearch(searches.current,name,{work:row.view.work.id,scope:row.scope,need:command.wording})
        if(command.action==='inviteWork'&&searches.current[name])searches.current[name].need=''
        if(['withdrawSearch','closeWork','clearWork'].includes(command.action))delete searches.current[name]
        setRows(old=>({...old,[name]:row}))
      }
      return row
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
  const agentBar=ready&&<div className="alpha-bar">
    <label>Private workspace<select aria-label="Private workspace" value={book} onChange={e=>setBook(e.target.value)}>
      {names.filter(n=>!rows[n]?.channel.reserve||!!rows[n]?.view.work).map(n=><option key={n} value={n}>{title(n)}</option>)}
    </select></label>
    <PersonalAgent key={privateRow.scope} peer={book} scope={privateRow.scope} token={token}
      objective={active?undefined:objectiveField} goal={privateRow.view.work?.closed?undefined:privateRow.view.work?.objective}/>
  </div>
  if(detail){
    const work=focused?.view.work
    return <main className="planetary-main alpha">
      <div className="alpha-bar">
        <Action secondary onClick={()=>setDetail(undefined)}>Back to team</Action>
        <span>Alex · {title(detail.peer)} workspace</span>
      </div>
      {focused&&focused.scope===detail.scope&&work&&work.id===detail.id&&
        (work.closed||work.response||work.human||['idle','stopped'].includes(focused.channel.stage))?
        <fieldset className="interaction" disabled={busy[focused.peer]} key={detail.scope+detail.id}>
          {errors[focused.peer]&&<p role="alert">{errors[focused.peer]}</p>}
          {!work.human&&<PersonalAgent peer={focused.peer} scope={focused.scope} token={token}
            goal={work.closed?undefined:work.objective} onEdit={()=>setEdit(i=>i+1)}/>}
          {!work.human&&<ChannelStatus channel={focused.channel} organizer perform={cmd=>void send(focused,cmd)}/>}
          <Collaboration role="a" peer={focused.peer} scope={focused.scope} token={token} channel={focused.channel}
            revision={focused.revision} notebookEdit={edit} w={work} humanReplies={focused.humanReplies}
            perform={cmd=>void send(focused,cmd)}/>
        </fieldset>:<p role="status">This workspace changed or is unavailable. Return to the team to check its status.</p>}
    </main>
  }
  return <main className="planetary-main alpha">
    <Intro eyebrow="Local collaboration · Alpha 1" title={active?'Your collaboration':'What would you like to achieve?'}>
      {active?'Review each contribution against your goal. You can close a conversation at any time.':
        'Start privately. You decide who to ask and exactly what each person receives. Use fictional details only.'}
    </Intro>
    {!ready&&<p role="status">Checking your local workspaces…</p>}
    {progress.mixed&&<p role="alert">These workspaces have different goals. Review them separately or close a conversation before continuing.</p>}
    {!active&&!progress.mixed&&ready&&<Card title="Your objective">
      {agentBar}
      <p className="small">Each workspace has its own private notes. Opening your agent or saving a goal never contacts the person named here.</p>
      <form className="alpha-start" onSubmit={e=>{
        e.preventDefault()
        const form=new FormData(e.currentTarget)
        const objective=String(form.get('objective')),criteria=String(form.get('criteria'))
        if((e.nativeEvent as SubmitEvent).submitter?.getAttribute('name')==='private'){
          if(names.some(n=>String(form.get(n)||'').trim())){
            setMessage('Clear the discovery fields to save privately, or review the wording and search selected routes.')
            return
          }
          if(!privateRow.view.work)void send(privateRow,{action:'objective',objective,criteria}).then(row=>{if(row)open(row)})
          return
        }
        if(!names.some(n=>String(form.get(n)||'').trim())){
          setMessage('Enter at least one discovery description.')
          return
        }
        setMessage('')
        for(const name of names){
          const wording=String(form.get(name)||'').trim()
          if(wording&&!rows[name].view.work)void send(rows[name],{action:'objective',objective,criteria},
            {action:'findSkill',approved:true,wording})
        }
      }}>
        <label>Private team objective<textarea ref={objectiveField} required name="objective" maxLength={460}
          placeholder="I need paper that takes our ink and is in stock."/></label>
        <label>Success criterion<input required name="criteria" maxLength={180}
          placeholder="Name one paper that passes both checks."/></label>
        <button className="button button-secondary" type="submit" name="private"
          disabled={privateRow.channel.reserve||!!privateRow.view.work||Object.values(busy).some(Boolean)}>Save privately in {title(book)} workspace</button>
        <p className="small">Leave the discovery fields empty to work privately or ask Sam by test email.</p>
        <h3>Discover contributors</h3>
        <p>Searching saves your objective and criterion locally in each selected workspace. Leave a field blank to skip it. The relays receive discovery fingerprints and deadlines. Topics may be inferred.</p>
        <p className="small">Optional wording checks send just one field to offline Gemma. You can revise it privately. Only searching publishes a fingerprint.</p>
        <div className="team-grid">{primary.map(n=><DiscoveryWording key={n} token={token} peer={n} disabled={!!rows[n]?.view.work}/>)}</div>
        {primary.every(n=>rows[n]?.view.work?.closed)?<p>Clear a closed workspace before starting another search.</p>:<>
          <Action submit disabled={Object.values(busy).some(Boolean)}>Search selected routes</Action>
          {message&&<p role="status">{message}</p>}
        </>}
      </form>
    </Card>}
    {active&&<Card title={active.objective!}><p>{active.criteria}</p>
      {agentBar}
      <p className="alpha-counts">Contributions {progress.replies} · Reviewed {progress.reviewed} · Declined {progress.declined} · Email threads {progress.mail}</p>
      {ready&&distinct>1&&missing.length>0&&<p role="status">No clear match yet on {missing.map(title).join(', ')}. If every skill is essential, wait or refine that search before alerting other people. You can proceed if the routes are alternatives.</p>}
      {!!progress.declined&&<p role="status">A contributor declined. Keep the other replies. Use a separate route for the missing skill only.</p>}
      <p className="small">Only selected replies with separate permission can enter a local draft. Closing a conversation stops future use. Recipients may keep earlier copies.</p>
      {ready&&<Outcome key={progress.key}/>}
    </Card>}
    <div className="team-grid">{names.map(name=>{
      const row=rows[name]
      if(!row)return <Card key={name} title={title(name)}>Checking the workspace…</Card>
      const w=row.view.work,c=row.channel,ref=selection(row)
      const assessment=advice.get(name)
      const act=(command:Command)=>void send(row,command)
      if(c.reserve&&!w)return <section key={name} aria-label={title(name)+' workspace'}>
        <Card title={title(name)+' · Backup'}>
          {errors[name]&&<p role="alert">{errors[name]}</p>}
          {canReplace?<form key={progress.key} onSubmit={e=>{
            e.preventDefault()
            act({action:'prepareBackup',approved:true,sources})
          }}>
            <p>Prepare one additional route for the missing skill. Only your goal and criterion are copied locally. The earliest deadline stays in place. No messages or permissions carry over.</p>
            <label className="attest"><input required type="checkbox"/>I approve looking for one replacement.</label>
            <Action submit disabled={busy[name]}>Prepare backup privately</Action>
          </form>:<p>Available after one refusal and two live replies to the same goal. No automatic contact.</p>}
        </Card>
      </section>
      return <section key={name} aria-label={title(name)+' workspace'}>
        <fieldset className="interaction" disabled={busy[name]}>
          <Card title={title(name)}>
            {errors[name]&&<p role="alert">{errors[name]}</p>}
            {w&&!w.human&&<ChannelStatus channel={c} organizer perform={act}/>}
            {w&&!w.closed&&<p className="small">Expires {expiration(w.expires)}</p>}
            {!w&&!active&&!progress.mixed&&<p>Available for a private search.</p>}
            {progress.mixed&&w&&!w.closed&&<p>{w.objective} · {w.criteria}</p>}
            {w?.human?<><p>Sam · Test email · {w.human.link.status}</p>
              <Action secondary onClick={()=>open(row)}>Open test email</Action></>:
            w?.closed?<><p>Closed · {w.closed}</p><Action disabled={c.closing} secondary onClick={()=>act({action:'clearWork'})}>Clear workspace</Action></>:
              <>
                {w&&(w.response||w.outcome||['idle','stopped'].includes(c.stage))&&
                  <Action secondary onClick={()=>open(row)}>{w.response?'Review with my agent':'Open private workspace'}</Action>}
                {active&&ready&&!c.closing&&!w?.offer&&(!w||c.stage==='idle'||c.stage==='stopped')&&<form onSubmit={e=>{
                  e.preventDefault()
                  const wording=String(new FormData(e.currentTarget).get('wording'))
                  const find={action:'findSkill',approved:true,wording} as const
                  if(w)act(find)
                  else void send(row,{action:'objective',objective:active.objective!,criteria:active.criteria!},find)
                }}>
                  <DiscoveryWording token={token} peer={name} single/>
                  <p className="small">A wording check uses only this field with offline Gemma. Searching sends a fingerprint to the relay. It may reveal the topic.</p>
                  <Action submit>Search this route</Action>
                </form>}
                {c.stage==='listing'&&<p>{c.fit!==undefined?'Weak match withheld. No contact requested.':'Waiting for a relevant offer.'}</p>}
                {canWithdrawSearch(w,c,Date.now())&&<div className="lesson">
                  {ready&&refine===name&&<p role="status">What specific result do you need? This match is uncertain. You can withdraw and use a clearer action and outcome before alerting anyone. Leave out private details.</p>}
                  <Action secondary onClick={()=>act({action:'withdrawSearch'})}>Withdraw this search</Action>
                  <p className="small">Keep your goal, deadline and other conversations. You can enter new wording after withdrawal.</p>
                </div>}
                {c.stage==='matched'&&!(ready&&refine===name)&&<p className="small" role="status">{caution.has(name)?
                  'A similar request was declined. This alternative has a limited match signal. Consider refining the search before alerting another person.':assessment?({
                  review:'Worth reviewing first. Similar wording alone cannot establish fit.',
                  tentative:'Possible paraphrase. This weak match leads so far. Review only if you want to alert this person.',
                  hold:'Hold off for now. The signal is weak or too close to another result. Consider clarifying the service first.',
                  wait:'Another match currently ranks higher for this wording. Consider checking it first.'
                })[assessment]:'Compare manually. The original search wording or a current result is unavailable.'}</p>}
                {c.reserve&&c.stage==='matched'&&(c.fit??0)<.8&&<p>Backup match too uncertain. Withdraw the search and refine the wording.</p>}
                {!c.reserve&&c.stage==='matched'&&c.weak&&<details>
                  <summary>Weak match withheld</summary>
                  <p>This may be unrelated. Asking for a private channel alerts {title(name)}. Your objective and search wording stay private.</p>
                  <Action secondary disabled={c.pending} onClick={()=>act({action:'requestWeakChannel'})}>Request channel for weak match</Action>
                </details>}
                {c.stage==='matched'&&!c.weak&&(!c.reserve||(c.fit??0)>=.8)&&<><p>Possible fit. Verify before sharing anything.</p><Action secondary={caution.has(name)||assessment==='wait'} disabled={c.pending} onClick={()=>act({action:'requestChannel'})}>Request private channel</Action></>}
                {c.stage==='active'&&w&&!w.offer&&!c.awaitingOffer&&<Action onClick={()=>act({action:'inspectWork'})}>Verify and read offer</Action>}
                {w?.offer&&<blockquote>{w.offer.text}</blockquote>}
                {w?.offer&&!w.invitation&&(w.offer.model!==gemmaId?<p className="small">Manual review only. The contributor has not allowed model use.</p>:
                  c.verified&&!c.unavailable&&!c.paused&&!c.pending&&!c.closing&&!c.queued&&w.expires>Date.now()&&
                  <OfferCheck key={JSON.stringify([row.scope,row.revision,w.id,w.offer.id])} row={row} token={token}
                    wording={searches.current[name]?.work===w.id&&searches.current[name].scope===row.scope?searches.current[name].need:''}/>)}
                {w?.offer&&!w.invitation&&<form key={w.id} onSubmit={e=>{
                  e.preventDefault()
                  act({action:'inviteWork',history:new FormData(e.currentTarget).has('history')})
                }}>
                  <label className="attest"><input name="history" type="checkbox"/>Ask to keep private coordination notes for 24 hours. Both of you must agree again before reuse.</label>
                  <Action submit>Invite to collaborate</Action>
                </form>}
                {w?.invitation&&!w.decision&&<p>Waiting for consent.</p>}
                {w?.decision==='declined'||w?.declined?<p>Declined.</p>:w?.decision==='accepted'&&!w.request&&<form onSubmit={e=>{
                  e.preventDefault()
                  const f=new FormData(e.currentTarget)
                  act({action:'askWork',text:String(f.get('question')),model:f.has('model')})
                }}>
                  <p className="small">Give enough context to interpret the question. Ask for the specific fact this person can verify. Include only details you want to share.</p>
                  <label>Question for {title(name)}<textarea name="question" required maxLength={400}/></label>
                  <label className="attest"><input name="model" type="checkbox"/>Allow their local Gemma 4 E4B to use this question for the task.</label>
                  <Action submit>Queue question</Action>
                </form>}
                {w?.request&&<p>Asked · {w.request.text}</p>}
                {w?.response&&<><blockquote>{w.response.text}</blockquote><p>Evidence · {w.response.source}</p>
                  {w.outcome?<p>Reviewed · {w.outcome}</p>:ref?<label className="attest"><input type="checkbox" checked={picked[name]===JSON.stringify(ref)}
                    onChange={e=>{const value=e.target.checked?JSON.stringify(ref):'';setPicked(old=>({...old,[name]:value}))}}/>Include {title(name)} in private synthesis</label>:
                    <p>Unavailable for synthesis. Check the grant and connection.</p>}
                  {w.clarification&&<p>{w.clarification.answer===undefined?'Waiting for clarification.':w.clarification.answer?'Clarification received. Review it in this conversation.':'Clarification declined.'}</p>}
                  {!w.outcome&&(!w.clarification||w.clarification.answer!==undefined)&&<details><summary>Review this contribution</summary>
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
            {!w?.human&&<Coverage key={JSON.stringify([row.peer,row.scope,row.revision,w?.id])} row={row} token={token}/>}
          </Card>
        </fieldset>
      </section>
    })}</div>
    {active&&<Card title="Private synthesis">
      <p>Use the shared objective, criterion and selected answers with their evidence. No other notes or conversations. Review the draft yourself. Nothing is sent.</p>
      {thinking?<Action danger onClick={()=>controller.current?.abort()}>Stop synthesis</Action>:
        <Action disabled={refs.length<2} onClick={combine}>Combine selected replies with Gemma</Action>}
      {message&&<p role="status">{message}</p>}
      {draft?.key===key&&draft.expires>Date.now()&&<div className="finding" role="status">
        {limits&&<div><h3>Check the stated ranges</h3>
          <p>{limits.overlap?'Common range from '+limits.overlap.first+' to '+limits.overlap.second+' '+limits.unit+' inclusive.':'The stated ranges do not overlap.'}</p>
          <p>Calculated from the selected answers alone. Check that the units, conditions and original sources agree before using the draft.</p>
        </div>}
        <h3>Private team draft</h3><p>{draft.answer.proposal}</p><p>{draft.answer.evidence}</p><p>{draft.answer.question}</p>
        <Action secondary onClick={()=>setDraft(undefined)}>Discard draft</Action></div>}
    </Card>}
  </main>
}
