import {computer} from './desktop.ts'
import {planSteps,stepDraft} from '../src/eight/project-plan.ts'
import {WorkResult,stepReply,revealReply} from './mac-result.tsx'
import {useLayoutEffect,useMemo,useRef,useState} from 'react'
import type {Reply} from '../src/eight/assistant.ts'
import type {ObjectiveAction,ObjectiveView} from '../src/objective/contract.ts'
import {focus} from '../src/objective/selection.ts'
import {words} from '../src/objective/owner.ts'
import {SymbolIcon} from './mac-art.tsx'
import type {Panel} from './mac-panels.tsx'
import {focusToday} from './personal.tsx'
import {downloadBrief} from './objective.tsx'

type Work=NonNullable<ObjectiveView['current']>
type Props={
  chosen?:string,canStartStep?:boolean,canEditSteps?:boolean,daily?:boolean,activeTurn?:number,agent?:React.ReactNode,local?:boolean,activity?:string,work:Work,view:ObjectiveView,query:string,open:(p:Panel)=>void,
  result?:Reply['result'],dismiss:()=>void,edit:(text:string)=>void,
  act:(action:ObjectiveAction)=>void,request?:(text:string)=>void,provider?:string
}

export function onHold(w:Work){
  return !!(w.grounding?.blocked||w.plan.mode==='reconsider'||w.catchUp.conflicts.length)
}

// Search only the owner's current projection. These excerpts are neither
// model context nor verified evidence. Keep unconfirmed records labelled.
function ProjectMatches({work,notes,query}:{work:Work,notes:ObjectiveView['notes'],query:string}){
  const found=useMemo(()=>{
    const keys=words(query)
    const exact:string[]=query.match(/#\d+\b/g)??[]
    for(const word of ['what','where','which','when','does','was','were','have','find','about','show','from'])keys.delete(word)
    const hits:{source:string,excerpt:string,score:number}[]=[]
    function collect(source:string,text:string){
      let best=0,excerpt=''
      for(const line of text.split(/\r?\n/)){
        if(!line.trim())continue
        const refs:string[]=line.match(/#\d+\b/g)??[]
        if(exact.length&&!exact.some(ref=>refs.includes(ref)))continue
        let score=exact.length?1:0
        for(const word of words(line))if(keys.has(word))score++
        if(score<=best)continue
        best=score
        const at=line.search(/\S/)
        let first=at
        for(const m of line.matchAll(/#?\d+|[\p{L}\d]+/gu)){
          if(exact.length?exact.includes(m[0]):[...words(m[0])].some(w=>keys.has(w))){
            first=m.index
            break
          }
        }
        const start=Math.max(at,first-60)
        excerpt=(start>at?'…':'')+line.slice(start,start+280)+(line.length>start+280?'…':'')
      }
      if(best)hits.push({source,excerpt,score:best})
    }
    for(const n of notes)if(n.project===work.id&&!n.claim&&n.state!=='outdated'&&n.state!=='confirmed')
      collect(n.source+' · '+n.state,n.text)
    for(const doc of [...work.documents??[]].reverse())collect(doc.name+' · unverified',doc.text)
    return hits.sort((a,b)=>b.score-a.score).slice(0,4)
  },[work.id,work.documents,notes,query])
  return found.length?<section aria-label="Project matches">
    <small>Matching project excerpts · Check the original before relying on them</small>
    {found.map((hit,index)=><div className="thread-source" key={index}>
      <p style={{overflowWrap:'anywhere'}}><bdi>{hit.excerpt}</bdi></p><small>{hit.source}</small>
    </div>)}
  </section>:null
}

// Never turn a question, a suggested criterion or a quoted instruction into
// a decision. A click records only the text shown, in the current revision.
export function Conversation({chosen,canStartStep,canEditSteps,daily,activeTurn,agent,activity,local,work:w,view,query,open,result,dismiss,edit,act,request,provider}:Props){
  const scroll=useRef<HTMLDivElement>(null)
  const updates=view.notes.filter(n=>n.project===w.id&&n.at&&n.state!=='outdated').reverse()
  const held=onHold(w)
  const available=!held&&!w.closed
  const notes=w.pool.filter(n=>!n.claim&&(!n.project||n.project===w.id))
  // A single shared word or an indirect association may be useful during
  // review. Don't promote it to a direct answer to a multi-word request.
  const question=query||w.goal
  const terms=words(question)
  for(const auxiliary of ['is','are','was','were','does','did','has','had'])terms.delete(auxiliary)
  const overlaps=(text:string)=>[...words(text)].filter(term=>terms.has(term)).length
  const matches=focus(notes,question,'',false)
    .filter(n=>terms.size>0&&overlaps(n.text+' '+n.source+' '+(n.topic??''))>=Math.min(2,terms.size)).slice(0,2)
  const figures=w.calculations.flatMap(line=>{
    const source=matches.find(n=>line.startsWith(n.source+' · '))
    return source&&w.evidence.filter(n=>n.source===source.source).length===1?[line.slice(source.source.length+3)]:[]
  })
  const people=w.dependency.need==='outside'?w.contacts.filter(c=>
    overlaps(c.skill+' '+w.offers[c.id]?.role)>0).slice(0,2):[]
  const added=w.tasks.filter(t=>!w.plan.tasks.includes(t.text))
  const steps=view.goals.find(g=>g.id===w.id)?.steps
  const selected=steps?.find(s=>!s.done&&s.text===chosen)
  const next=selected??steps?.find(s=>!s.done)
  const saved=w.thread??[]
  const selectedReply=selected&&stepReply(saved,selected.text)
  function pin(at:number,answer:string){
    const pinned=w.planTurn===at
    const name=pinned?'View plan':'Use as plan'
    return available&&<button className="reply-action" title={name} aria-label={name}
      onClick={()=>pinned?open('plan'):act({kind:'pinPlan',project:w.id,at})}>
      <SymbolIcon name="plan"/>{pinned?'View plan':!!planSteps(answer).length&&'Save tasks'}
    </button>
  }
  const step=result?.text.trim().split('\n').at(-1)?.trim()
  const canKeep=(text:string)=>available&&text.length<=200&&!w.tasks.some(t=>t.text===text)
  const task=(item:Work['tasks'][number])=><label key={item.text} className="thread-task">
    <input type="checkbox" disabled={canEditSteps===false} checked={item.done} onChange={()=>act({kind:'task',at:w.tasks.indexOf(item),done:!item.done})}/>
    <span>{item.text}</span>
  </label>
  const afterReply=!query&&(!!selected||!agent||activeTurn===w.planTurn&&w.planTurn!==undefined)
  const checklist=steps&&steps.length>0&&<section aria-label="Project steps" className="daily-steps">
        <div className="row"><h3 className="grow">Tasks · {steps.filter(s=>s.done).length} of {steps.length} done</h3>

        </div>
        {steps.map((s,i)=>{
          const item=w.tasks.find(t=>t.text===s.text)
          const reply=stepReply(saved,s.text)
          return <div key={s.text} className="row task-line" aria-current={selected===s||undefined}>
            <span aria-hidden="true">{i+1}.</span><div className="grow">{available&&item?task(item):s.text}</div>
            {reply?<button type="button" className="suggest" onClick={()=>revealReply(reply.at)}>View draft</button>:
              available&&canEditSteps&&canStartStep&&s===next&&<button className="suggest" onClick={()=>edit(stepDraft(s.text))}>{selected?'Work on this':'Work on next step'}</button>}
            {available&&canEditSteps&&!w.plan.tasks.includes(s.text)&&<button type="button" className="quiet remove-step"
              onClick={()=>{if(confirm('Remove this step from the project?\n\n'+s.text))act({kind:'removeTask',project:w.id,text:s.text})}}>Remove</button>}
          </div>
        })}
      </section>
  const first=saved[0]
  const imageGoal=first?.message.match(/^\[[1-3] images?\] (.*)$/s)?.[1]===w.goal
  // Stay at the latest reply unless the owner scrolled up to read.
  const [reading,setReading]=useState(false)
  const atEnd=useRef(true)
  function latest(){
    const node=scroll.current!
    node.scrollTop=node.scrollHeight
    atEnd.current=true
    setReading(false)
  }
  useLayoutEffect(()=>{
    if(atEnd.current&&(saved.length||agent||query||result||updates.length||added.length))latest()
  },[w.id,activity,saved.length,updates.length,query,result?.at,added.length])
  useLayoutEffect(()=>{
    if(selectedReply&&revealReply(selectedReply.at))return
    if(selected)scroll.current?.querySelector('.task-line[aria-current]')?.scrollIntoView({block:'nearest'})
  },[selected?.text,selectedReply?.at])
  return <div ref={scroll} className="scroll" id="thread" onScroll={({currentTarget:node})=>{
    atEnd.current=node.scrollHeight-node.clientHeight-node.scrollTop<48
    setReading(!atEnd.current)
  }}>
    <div className="thread">
      <div className="bubble">{imageGoal&&first.at!==activeTurn?first.message:w.goal}</div>
      {w.confirmed&&w.criterion!==w.goal&&<p className="note-line">Your target · {w.criterion}</p>}
      {w.localDraft&&<div className="thread-source">
        <small>Saved draft · Unverified · Until {new Date(w.localDraft.until).toLocaleDateString()}</small>
        <p>{w.localDraft.text}</p>
        <button className="quiet" onClick={()=>act({kind:'forgetLocalDraft',project:w.id})}>Forget draft</button>
      </div>}
      {updates.map(n=><div key={n.id}>
        <div className="bubble">{n.text}</div>
        <div className="note-line"><small>{n.source} · {n.state} · Until {new Date(n.until).toLocaleDateString()}</small>
          <button className="quiet" onClick={()=>open('context')}>Review</button></div>
      </div>)}
      {saved.map((turn,i)=>turn.at===activeTurn?null:
        <div className="exchange" key={turn.at+'-'+i}>
          {(i>0||!imageGoal&&turn.message!==w.goal)&&<div className="bubble">{turn.message}</div>}
          <div className="answer"><div className="grow" id={'project-reply-'+turn.at} tabIndex={-1}>
            <WorkResult work={turn.work} text={turn.answer}>
              {!turn.paused&&!turn.work?.propose&&pin(turn.at,turn.answer)}<small>{turn.source==='chatgpt'?'ChatGPT':`On this ${computer}`}</small>
            </WorkResult>
          </div></div>
        </div>)}
      {!afterReply&&checklist}
      {query&&<div className="bubble">{query}</div>}
      {agent??(w.thread&&!w.closed&&!held&&!query&&!result?null:<div className="answer"  aria-live="polite"><div className="grow">
        {w.closed?<p>{w.closed.outcome}</p>:held?<><p>{w.verdict}</p>
          <button className="suggest" onClick={()=>open(w.catchUp.conflicts.length?'context':'plan')}>Review the hold</button></>:result?<>
          <p className="temporary">{result.text}</p>
          <p className="small">Temporary · {provider} · Check before using</p>
          {step&&canKeep(step)&&<button className="suggest" onClick={()=>act({kind:'addTask',text:step})}>Keep last line as a task</button>}
          <button className="reply-action" aria-label="Edit or give feedback" title="Edit or give feedback" onClick={()=>open('review')}><SymbolIcon name="note"/></button>
          <button className="quiet" onClick={dismiss}>Dismiss</button>
        </>:<>
          {!query&&figures.map((line,i)=><p className="calculation" key={i}>{line}</p>)}
          {daily&&query&&<ProjectMatches work={w} notes={view.notes} query={query}/>}
          {matches.length>0?<>{matches.map(n=><div className="thread-source" key={n.id}>
            <p>{n.text}</p><small>{n.source}</small>
          </div>)}</>:query&&daily?<small>No confirmed note matched. Searches are temporary.</small>:query?<p>I couldn’t match this to a confirmed note. This message is temporary.</p>:null}
          {!query&&people.length>0&&<p>Possible help · {people.map(p=>p.name+' ('+p.skill+')').join(', ')}.
            <button className="quiet" onClick={()=>open('people')}>Review offers</button></p>}
          {!query&&w.reason!=='criterion'&&w.reason!=='tasks'&&<p>{focusToday(w)}</p>}
          {!query&&updates.length>0&&<p className="small">Saved here as {updates[updates.length-1].state}. Review the source before relying on it.</p>}
          {!local&&!query&&!matches.length&&!people.length&&!added.length&&!updates.length&&!w.usage&&w.reason==='criterion'&&
            <p>I started a private brief. I couldn’t find a close match in your confirmed notes.</p>}
          {!query&&w.usage&&<p>{w.plan.strategy}</p>}
          {query&&<>
            {canKeep(query)&&<button className="suggest" onClick={()=>act({kind:'addTask',text:query})}>Add as task</button>}
            {query.length<=200&&<button className="suggest" onClick={()=>act({kind:'record',attached:true,text:query,topic:'project update',category:'observation',source:'Project conversation',days:7,replace:'',approved:true})}>Save private note · 7 days</button>}
            {query.length<=200&&!w.confirmed&&w.canChange&&<button className="suggest" onClick={()=>act({kind:'confirm',criterion:query})}>Use as target</button>}
            <button className="quiet" onClick={()=>edit(query)}>Edit</button>
            <button className="quiet" onClick={dismiss}>Dismiss</button>
          </>}
          {!query&&<>
            {added.filter(t=>!steps||!steps.some(s=>s.text===t.text)).map(task)}
            {request&&<button className="suggest" onClick={()=>request(w.goal)}>Review request with {provider}</button>}
            {w.canAskGuest&&<button className="suggest" onClick={()=>open('email')}>Ask a guest</button>}
            {w.dependency.need==='outside'&&!w.confirmed&&w.canChange&&w.goal.length<=200&&<button className="quiet" onClick={()=>act({kind:'confirm',criterion:w.goal})}>Confirm this goal</button>}
            {w.canFinish&&<button className="suggest" onClick={()=>open('outcome')}>Review outcome</button>}
          </>}
        </>}
        {!query&&!result&&<>
          {w.replies.map(r=><button key={r.id} className="suggest" onClick={()=>open('people')}>{r.name} · {r.status}</button>)}
          {w.answer&&<button className="suggest" onClick={()=>open('context')}>Review saved answer</button>}
          <details className="brief"><summary>Private working brief</summary>
            <pre>{w.report}</pre><small>Downloads are unencrypted. Later withdrawals cannot remove downloaded copies.</small>
            <button className="quiet" onClick={()=>downloadBrief(w.report)}>Download private report</button>
          </details>
        </>}
      </div></div>)}
      {afterReply&&checklist}
    </div>
    {reading&&<button className="jump" aria-label="Jump to latest" title="Jump to latest" onClick={latest}>
      <SymbolIcon name="up"/>
    </button>}
  </div>
}
