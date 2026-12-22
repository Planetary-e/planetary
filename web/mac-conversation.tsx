import {useEffect,useRef} from 'react'
import type {Reply} from '../src/eight/assistant.ts'
import type {ObjectiveAction,ObjectiveView} from '../src/objective/contract.ts'
import {focus} from '../src/objective/selection.ts'
import {words} from '../src/objective/owner.ts'
import {Mark,SymbolIcon} from './mac-art.tsx'
import type {Panel} from './mac-panels.tsx'
import {focusToday} from './personal.tsx'
import {downloadBrief} from './objective.tsx'

type Work=NonNullable<ObjectiveView['current']>
type Props={
  pending?:string,activeTurn?:number,agent?:React.ReactNode,local?:boolean,activity?:string,work:Work,view:ObjectiveView,query:string,open:(p:Panel)=>void,
  result?:Reply['result'],dismiss:()=>void,edit:(text:string)=>void,
  act:(action:ObjectiveAction)=>void,request?:(text:string)=>void,provider?:string
}

export function onHold(w:Work){
  return !!(w.grounding?.blocked||w.plan.mode==='reconsider'||w.catchUp.conflicts.length)
}

// Never turn a question, a suggested criterion or a quoted instruction into
// a decision. A click records only the text shown, in the current revision.
export function Conversation({activeTurn,pending,agent,activity,local,work:w,view,query,open,result,dismiss,edit,act,request,provider}:Props){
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
  const saved=w.thread??[]
  const latest=saved.at(-1)
  const persisted=!!result&&latest?.at===result.at
  function pin(at:number){
    const pinned=w.planTurn===at
    const name=pinned?'View plan':'Use as plan'
    return available&&<button className="reply-action" title={name} aria-label={name}
      onClick={()=>pinned?open('plan'):act({kind:'pinPlan',project:w.id,at})}>
      <SymbolIcon name="plan"/>{pinned&&'View plan'}
    </button>
  }
  const step=result?.text.trim().split('\n').at(-1)?.trim()
  const canKeep=(text:string)=>available&&text.length<=200&&!w.tasks.some(t=>t.text===text)
  const task=(item:Work['tasks'][number])=><label key={item.text} className="thread-task">
    <input type="checkbox" checked={item.done} onChange={()=>act({kind:'task',at:w.tasks.indexOf(item),done:!item.done})}/>
    <span>{item.text}</span>
  </label>
  useEffect(()=>{
    const node=scroll.current!
    node.scrollTop=pending||saved.length||agent||query||result||updates.length||added.length?node.scrollHeight:0
  },[w.id,activity,pending,saved.length,updates.length,query,result?.at,added.length])
  return <div ref={scroll} className="scroll" id="thread">
    <div className="thread">
      <div className="bubble">{w.goal}</div>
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
      {saved.map((turn,i)=>turn.source==='local'&&turn.at===activeTurn||persisted&&turn===latest?null:
        <div className="exchange" key={turn.at+'-'+i}>
          {(i>0||turn.message!==w.goal)&&<div className="bubble">{turn.message}</div>}
          <div className="answer"><Mark/><div className="grow">
            <p>{turn.answer}</p>
            <small>{turn.source==='chatgpt'?'ChatGPT':'On this Mac'}</small>{pin(turn.at)}
          </div></div>
        </div>)}
      {persisted&&(saved.length>1||latest!.message!==w.goal)&&<div className="bubble">{latest!.message}</div>}
      {pending&&!persisted&&(saved.length>0||pending!==w.goal)&&<div className="bubble">{pending}</div>}
      {query&&<div className="bubble">{query}</div>}
      {agent??(w.thread&&!w.closed&&!held&&!query&&(!result||pending)?null:<div className="answer"  aria-live="polite"><Mark/><div className="grow">
        {w.closed?<p>{w.closed.outcome}</p>:held?<><p>{w.verdict}</p>
          <button className="suggest" onClick={()=>open(w.catchUp.conflicts.length?'context':'plan')}>Review the hold</button></>:result?<>
          <p className={persisted?undefined:'temporary'}>{result.text}</p>
          {persisted?<><small>ChatGPT</small>{pin(result.at)}</>:<p className="small">Temporary · {provider} · Check before using</p>}
          {!persisted&&step&&canKeep(step)&&<button className="suggest" onClick={()=>act({kind:'addTask',text:step})}>Keep last line as a task</button>}
          <button className="reply-action" aria-label="Edit or give feedback" title="Edit or give feedback" onClick={()=>open('review')}><SymbolIcon name="note"/></button>
          {!persisted&&<button className="quiet" onClick={dismiss}>Dismiss</button>}
        </>:<>
          {!query&&figures.map((line,i)=><p className="calculation" key={i}>{line}</p>)}
          {matches.length>0?<>{matches.map(n=><div className="thread-source" key={n.id}>
            <p>{n.text}</p><small>{n.source}</small>
          </div>)}</>:query?<p>I couldn’t match this to a confirmed note. This message is temporary.</p>:null}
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
            {added.map(task)}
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
    </div>
  </div>
}
