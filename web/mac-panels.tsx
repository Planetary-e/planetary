import {computer} from './desktop.ts'
import {ReplyText,projectDrafts,stepReply,revealReply} from './mac-result.tsx'
import {planSteps,stepDraft} from '../src/eight/project-plan.ts'
import {useEffect,useRef,useState} from 'react'
import {Checks,Learning,Memory,Notes,Outcome,People,Strategy,Tasks,type ObjectiveProps} from './objective.tsx'
import {Dependency,Procedure,SuggestedTask} from './objective-adaptation.tsx'
import {Deliverable} from './objective-review.tsx'
import {CatchUp,Guest,Intelligence} from './personal.tsx'
import {ResetWarnings} from './preflight.tsx'
import {pdfReader,publicDocument} from './public-document.ts'
import {SymbolIcon} from './mac-art.tsx'

const titles={
  custom:'Choose models',search:'Search projects',settings:'Settings',access:'Assistance & privacy',backup:'Export & recovery',
  memory:'Memory',learning:'How I learn',people:'People',drafts:'Project drafts',plan:'Project plan',context:'Project context',
  outcome:'Review & finish',review:'Review request',email:'Test email'
}
export type Panel=keyof typeof titles
type Work=NonNullable<ObjectiveProps['view']['current']>
type Props=ObjectiveProps & {label:(goal:{id:string,goal:string})=>string,daily?:boolean,emailActions?:()=>void,room?:number,insert?:(text:string)=>void,current?:Work,suggest?:(message:string)=>void,custom?:React.ReactNode,personal?:boolean,reply?:import('../src/eight/assistant.ts').Reply,panel:Panel,open:(panel:Panel)=>void,close:()=>void,select:(id:string)=>void}

export function Status({error,notice,busy,cancel}:Pick<ObjectiveProps,'error'|'notice'|'busy'|'cancel'>){
  if(!busy&&!error&&!notice)return null
  return <div className="mac-status" role={error?'alert':'status'}>
    {busy?<>Working… <button onClick={cancel}>Cancel</button></>:error||notice}
  </div>
}

export function MacPanel(props:Props){
  const {panel,open,close,select,view,send,welcome,busy,letter,connections,consultation,recovery}=props
  const w=props.current??view.current
  const dialog=useRef<HTMLDialogElement>(null)
  const [query,filter]=useState('')
  const results=view.goals.filter(g=>props.label(g).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).reverse()
  useEffect(()=>{
    const node=dialog.current!
    node.showModal()
    if(panel==='search')node.querySelector('input')?.focus()
    return ()=>node.close()
  },[panel])
  const link=(to:Panel,label=titles[to])=><button className="mac-link" onClick={()=>open(to)}>{label}<SymbolIcon name="right"/></button>
  const catchUp=w&&<CatchUp key={JSON.stringify([w.id,view.notes.map(n=>n.id),Object.keys(view.headings??{})])} view={view} send={send}/>
  const project=['people','drafts','plan','context','outcome','review','email'].includes(panel)
  return <dialog ref={dialog} className="mac-panel" aria-labelledby="panel-title"
    onCancel={e=>{e.preventDefault();if(!busy)close()}} onClick={e=>{if(e.target===dialog.current&&!busy)close()}}>
    <div className="mac-content">
      <div className="mac-heading">
        <h2 id="panel-title">{panel==='review'&&props.reply?.result?'Review suggestion':titles[panel]}</h2>
        <button aria-label="Close" disabled={busy} onClick={close}><SymbolIcon name="close"/></button>
      </div>
      <Status {...props}/>
      <fieldset className="interaction ob ob-column" disabled={busy}>
        {project&&w&&<strong className="mac-caption">{props.label(w)}</strong>}
        {panel==='search'&&<>
          <input type="search" value={query} onChange={e=>filter(e.target.value)} placeholder="Search by objective" aria-label="Search by objective" spellCheck={false} autoComplete="off"
            onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&results.length)select(results[0].id)}}/>
          {results.map(g=><button key={g.id} className="mac-link" onClick={()=>select(g.id)}>{g.closed?'Closed · ':''}{props.label(g)}<SymbolIcon name="right"/></button>)}
          {!results.length&&<p>No matching projects.</p>}
        </>}
        {panel==='settings'&&<>
          <p>{props.personal?`Running on this ${computer}. Quit Planetary to stop background work.`:'Inés Vidal · Fictional workspace'}<br/>Projects and keys stay here. Keep sensitive information out.</p>
          {link('access')}{link('memory')}{link('learning')}{link('backup')}
        </>}
        {panel==='custom'&&props.custom}
        {panel==='access'&&welcome}
        {panel==='review'&&(props.reply?.preview||props.reply?.result?welcome:
          <p role="status">{props.reply?.message??'No request pending. Return to the project to continue.'}</p>)}
        {panel==='backup'&&<>
          <Intelligence view={view}/>{recovery}
          <details className="card"><summary>Erase this workspace</summary>
            <p>Disconnect from ChatGPT first to revoke access at OpenAI.</p>
            <button className="button button-danger" onClick={()=>{
              if(confirm('Erase all projects, notes, contact preferences, results, learning and the local ChatGPT login?'))send({kind:'erase'})
            }}>Erase workspace</button>
          </details>
        </>}
        {panel==='memory'&&<>
          {w&&!w.closed&&link('context','Add or correct project knowledge')}
          {link('learning')}<Memory view={view} send={send}/>
        </>}
        {panel==='learning'&&<><Procedure view={view} send={send}/><Learning view={view} send={send}/></>}
        {panel==='people'&&!w&&<p>Start a project to see who could help.</p>}
        {w&&<>
          {panel==='drafts'&&props.personal&&<Drafts work={w} close={close} standalone/>}
          {panel==='plan'&&<>
            <div className="mac-tabs">{link('context','Context')}{link('people')}{link('outcome','Outcome')}</div>
            {props.personal?<ProjectPlan close={close} view={view} work={w} send={send} suggest={props.suggest}/>:<>
            <Strategy work={w} send={send}/>
            <Tasks work={w} send={send}/>
            <SuggestedTask work={w} view={view} send={send}/>
            <Checks work={w} send={send}/>
            </>}
          </>}
          {panel==='context'&&<>
            {props.personal&&<Documents key={w.id} daily={props.daily} work={w} send={send} insert={props.insert} room={props.room}/>}
            <ResetWarnings/>
            {props.personal?<details open={!!w.catchUp.conflicts.length}>
              <summary>Notes, memory and corrections</summary>{catchUp}
            </details>:catchUp}
            {(!props.personal||!!w.evidence.length)&&<section className="card"><h2>Relevant sources</h2>{w.evidence.length?<Notes notes={w.evidence}/>:<p>No current matches.</p>}</section>}
          </>}
          {panel==='people'&&<>
            {props.personal?<div className="project-actions">
              {props.daily&&<p>Use fictional names only. You can draft a message here. Sending, invitations and shared sessions are off.</p>}
              {w.replies.map(r=><p key={r.id}>{r.name} · {r.status}</p>)}
              {props.emailActions&&<button className="mac-link" onClick={props.emailActions}>Email and replies<SymbolIcon name="right"/></button>}
              {props.emailActions&&<p>Review replies here without connecting your inbox.</p>}
              {props.suggest&&<button className="mac-link" onClick={()=>props.suggest?.('Who could help with this project? Identify the most useful contribution and draft a short message I can send. If I can do this alone, explain how.')}>Find help and draft a message <SymbolIcon name="right"/></button>}
              {!props.daily&&!w.confirmed&&w.canChange&&w.goal.length<=200&&<button className="mac-link" onClick={()=>send({kind:'confirm',criterion:w.goal})}>Use this goal for collaboration <SymbolIcon name="right"/></button>}
            </div>:<ResetWarnings/>}
            {!props.daily&&(w.canAskGuest||letter)&&link('email',letter?'Review Mira’s reply':'Ask a guest by test email')}
            {!props.personal&&<Dependency work={w} send={send}/>}
            {!props.personal&&<People work={w} send={send} view={view}/>}{connections}{consultation}
          </>}
          {panel==='email'&&(letter||w.canAskGuest?<Guest view={view} send={send} letter={letter} dismiss={close} expanded/>:<p>No guest reply available. The test mailbox allows one attempt per workspace.</p>)}
          {panel==='outcome'&&<>
            <ResetWarnings/>
            {w.confirmed&&!w.closed&&w.plan.mode!=='reconsider'&&!w.catchUp.conflicts.length&&
              <Deliverable key={JSON.stringify([w.answer?.at,w.plan.strategy,w.pool.map(n=>n.id)])} view={view} send={send}/>}
            <Outcome work={w} send={send}/>
          </>}
        </>}
      </fieldset>
    </div>
  </dialog>
}

function Drafts({work,close,standalone=false}:{work:Work,close:()=>void,standalone?:boolean}){
  const drafts=projectDrafts(work.thread)
  if(!drafts.length)return standalone?<p>No reviewed drafts in this conversation yet.</p>:null
  function jump(at:number,row?:number){
    close()
    requestAnimationFrame(()=>revealReply(at,row))
  }
  return <section className="draft-index" aria-label="Drafts">
    {!standalone&&<h3>Drafts</h3>}
    {drafts.map(({title,at,sections})=><div key={at}>
      <button type="button" className="mac-link" onClick={()=>jump(at)}>
        <SymbolIcon name="doc"/><span className="grow">{title}</span>
        <small>{new Date(at).toLocaleDateString(undefined,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</small>
      </button>
      {sections.map(({row,name})=><button type="button" key={row} onClick={()=>jump(at,row)}>{name}</button>)}
    </div>)}
  </section>
}

function ProjectPlan({work:w,view,send,suggest,close}:{work:Work,close:()=>void,view:Props['view'],send:Props['send'],suggest:Props['suggest']}){
  const own=view.goals.find(g=>g.id===w.id)?.steps
  const steps=w.tasks.map((t,at)=>({...t,at})).filter(t=>own?own.some(s=>s.text===t.text):!w.plan.tasks.includes(t.text))
  const pinned=w.thread?.find(t=>t.at===w.planTurn)
  const selected=pinned??w.thread?.findLast(t=>t.work?.kind==='draft')??w.thread?.at(-1)
  const latest=selected?.answer
  const suggestions=[...new Set([...(selected?.work?.next?[selected.work.next]:[]),...(latest??'').split('\n').filter(line=>/^\s*(?:[-*•]|\d+[.)])\s+/.test(line))
    .map(line=>line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/,'').replaceAll('**','').trim())]
    .filter(text=>text.length>0&&text.length<=200&&!w.tasks.some(t=>t.text===text)))].slice(0,6)
  const canEdit=!w.closed&&!w.grounding?.blocked&&w.plan.mode!=='reconsider'
  return <div className="project-actions">
    {steps.map((t,i)=>{
      const reply=stepReply(w.thread,t.text)
      return <div className="row" key={t.at}><label className="thread-task grow">
      <input type="checkbox" checked={t.done} disabled={!canEdit} onChange={()=>send({kind:'task',at:t.at,done:!t.done})}/>
      <span>{i+1}. {t.text}</span>
    </label>
      {reply&&<button className="quiet" onClick={()=>{close();requestAnimationFrame(()=>revealReply(reply.at))}}>View draft</button>}
      {canEdit&&suggest&&!t.done&&<button className="quiet" onClick={()=>suggest(stepDraft(t.text))}>{reply?'Draft again':'Work on this'}</button>}</div>
    })}
    <Drafts work={w} close={close}/>
    {latest&&pinned&&planSteps(latest).length>0?<details>
      <summary>Original reply</summary>
      <div className="project-reply"><ReplyText text={latest}/></div>
      <button className="quiet" onClick={()=>send({kind:'pinPlan',at:null,project:w.id})}>Unpin</button>
    </details>:latest&&<section><h3>{pinned?'Current plan':selected?.work?.kind==='draft'?'Latest draft':'Latest reply'}</h3><div className="project-reply"><ReplyText text={latest}/></div>
      {pinned&&<button className="quiet" onClick={()=>send({kind:'pinPlan',at:null,project:w.id})}>Unpin</button>}
    </section>}
    {canEdit&&!pinned&&!!suggestions.length&&<section><h3>Add to tasks</h3>
      {suggestions.map(text=><button key={text} className="mac-link" onClick={()=>send({kind:'addTask',text})}><SymbolIcon name="plus"/>{text}</button>)}
    </section>}
    {!steps.length&&!latest&&<p>Tasks you save in the conversation will appear here.</p>}
    {canEdit&&suggest&&<button className="mac-link" onClick={()=>suggest('Create concrete tasks for the next steps in this project. Put them in order and include the first deliverable in your reply. Avoid repeating earlier steps.')}>
      {steps.length||pinned?'Update the plan':'Draft a plan'} <SymbolIcon name="right"/></button>}
    <details><summary>Tasks and project settings</summary>
      <Tasks work={w} send={send}/>
      <Strategy work={w} send={send}/>
      <SuggestedTask work={w} view={view} send={send}/>
      <Checks work={w} send={send}/>
      <Dependency work={w} send={send}/>
    </details>
    {!!w.thread?.length&&<button className="quiet" onClick={()=>{
      if(confirm(`Delete this conversation on your ${computer}? The project goal, saved notes and tasks remain. This cannot remove data already sent to a provider.`))
        send({kind:'clearThread',project:w.id})
    }}>Clear conversation</button>}
  </div>
}

function Documents({work,send,room=0,insert,daily}:{daily?:boolean,work:Work,send:Props['send'],room?:number,insert?:Props['insert']}){
  const [problem,warn]=useState('')
  const [selection,pick]=useState<{id:string,text:string}>()
  const [copy,review]=useState<{name:string,text:string}>()
  const generation=useRef(0)
  useEffect(()=>()=>{generation.current++},[])
  useEffect(()=>{review(undefined)},[work.documents?.length])
  const richFiles=daily||!!pdfReader
  const size=copy?new TextEncoder().encode(copy.text).length:0
  async function save(file:File){
    warn('')
    review(undefined)
    const key=++generation.current
    if(richFiles){
      try{
        const text=await publicDocument(file)
        if(key!==generation.current)return
        if(!text.trim()||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text))throw Error()
        if(/\.(txt|md)$/i.test(file.name)&&new TextEncoder().encode(text).length<=32768){
          send({kind:'saveDocument',project:work.id,name:file.name,text})
        }else review({name:file.name.slice(0,150)+'.txt',text})
      }catch{if(key===generation.current)warn('Cannot read this file. Try a short text export or paste a passage. Scans, protected documents, multiple sheets and formulas are unsupported.')}
      return
    }
    try{
      if(file.size>32768||!/\.(txt|md)$/i.test(file.name))throw Error()
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
      if(!text.trim())throw Error()
      send({kind:'saveDocument',project:work.id,name:file.name,text})
    }catch{warn('Choose a nonempty UTF-8 text or Markdown file up to 32 KB.')}
  }
  return <section className="project-actions">
    {!work.closed&&<label>Save a document on this {computer}
      <input type="file" accept={richFiles?'.txt,.md,.csv,.tsv,.docx,.xlsx'+(pdfReader?',.pdf':''):'.txt,.md'} onChange={e=>{
        const file=e.target.files?.[0]
        e.target.value=''
        if(file)void save(file)
      }}/>
    </label>}
    <small>{daily&&'Public documents only. '}Only text you insert into a message goes to chat.</small>
    <details><summary>Supported files</summary>
      {richFiles?<p>Text, Markdown, CSV or TSV up to 256 KB. Preview text from DOCX, simple single-sheet XLSX{pdfReader?' or searchable PDF':''} up to 4 MB.</p>:
        <p>Text and Markdown up to 32 KB.</p>}
    </details>
    {daily&&!work.closed&&!copy&&<button className="quiet" onClick={()=>review({name:'Reference.txt',text:''})}>Add a public reference or excerpt</button>}
    {copy&&!work.closed&&<>
      <p>Check this text before saving. Formatting and numbers may differ. Remove anything you don’t need. Include the source URL for a reference. Links are never fetched.</p>
      <label>Source name<input value={copy.name} maxLength={155} onChange={e=>review({...copy,name:e.target.value})}/></label>
      <textarea aria-label="Text to keep" value={copy.text} rows={8} onChange={e=>review({...copy,text:e.target.value})}/>
      <small>{size.toLocaleString()} of 32,768 bytes · Text only</small>
      <button className="primary" disabled={!copy.name.trim()||!copy.text.trim()||size>32768}
        onClick={()=>send({kind:'saveDocument',project:work.id,name:/\.(md|txt)$/i.test(copy.name)?copy.name:copy.name+'.txt',text:copy.text})}>Save project copy</button>
      <button className="quiet" onClick={()=>review(undefined)}>Cancel</button>
    </>}
    {problem&&<p role="alert">{problem}</p>}
    {work.documents?.map(doc=>{
      const text=(selection?.id===doc.id&&selection.text||doc.text).replace(/\s+/gu,' ').trim()
      return <details key={doc.id}>
        <summary>{doc.name}</summary>
        <textarea readOnly aria-label={doc.name} value={doc.text} rows={7}
          onSelect={e=>pick({id:doc.id,text:doc.text.slice(e.currentTarget.selectionStart,e.currentTarget.selectionEnd)})}/>
        {insert&&(text.length<=room?<button className="mac-link" onClick={()=>insert(text)}>Insert in message <SymbolIcon name="right"/></button>:
          <small>Select a passage of up to {room} characters to insert in your message.</small>)}
        {daily&&insert&&doc.name.length+text.length+6<=room&&<button className="quiet"
          onClick={()=>insert('['+doc.name+'] “'+text+'”')}>Insert with source name</button>}
        <button className="quiet" onClick={()=>{
          if(confirm('Remove this project copy? Text you copied into messages stays in the conversation.'))
            send({kind:'forgetDocument',project:work.id,id:doc.id})
        }}>Remove document</button>
      </details>
    })}
  </section>
}
