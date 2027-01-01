import {useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import type {NodeSession} from './mac-agent.tsx'
import type {projectChange} from '../src/eight/project-change.ts'

type Review=NonNullable<Awaited<ReturnType<ReturnType<typeof projectChange>>>['draft']>
export function ChangeRequest({node,project,goal}:{node:NodeSession,project:string,goal:string}){
  const dialog=useRef<HTMLDialogElement>(null)
  const active=useRef<AbortController|undefined>(undefined)
  const file=goal.match(/\b(?:src|web|tests)\/[\w./-]+\.tsx?\b/)?.[0]
  const [path,choose]=useState(file??'')
  const [request,edit]=useState(file?goal.slice(0,1200):'')
  const [draft,review]=useState<Review>()
  const [number,opened]=useState<number>()
  const [error,warn]=useState('')
  const [busy,working]=useState(false)
  useEffect(()=>()=>active.current?.abort(),[])
  async function send(command:object,signal?:AbortSignal){
    return fetch('/api/project-change',{method:'POST',signal,
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+node.token},
      body:JSON.stringify({command,revision:node.revision,expires:node.expires??null})})
  }
  function discard(){
    if(!draft||number)return
    review(undefined)
    void send({op:'discard',project,ticket:draft.ticket,approved:true}).catch(()=>{})
  }
  async function submit(){
    if(active.current)return
    const handle=active.current=new AbortController()
    working(true);warn('')
    const command=draft?{op:'publish',project,ticket:draft.ticket,approved:true}:
      {op:'prepare',project,path:path.trim(),request:request.trim(),approved:true}
    try{
      const response=await send(command,handle.signal)
      const reply=await response.json()
      if(handle.signal.aborted)return
      if(!response.ok){warn(reply.error);review(undefined)}
      else if(draft)opened(reply.number)
      else review(reply.draft)
    }catch{
      if(!handle.signal.aborted){
        warn(draft?'Check GitHub for '+draft.branch+' before retrying.':'The preview was interrupted. Try again.')
        review(undefined)
      }
    }finally{
      if(active.current===handle){active.current=undefined;working(false)}
    }
  }
  return <>
    <button onClick={()=>dialog.current?.showModal()}>Pull request</button>
    {createPortal(<dialog className="mac-panel execution change-review" ref={dialog} aria-label="Planetary pull request"
      onCancel={e=>{if(busy&&draft)e.preventDefault()}} onClose={()=>{
        discard();active.current?.abort();active.current=undefined;working(false);review(undefined);warn('');opened(undefined)
      }}>
      <div className="mac-content">
        <div className="mac-heading"><h2>{number?'Pull request opened':draft?'Review your change':'Prepare a pull request'}</h2>
          <button disabled={busy&&!!draft} onClick={()=>dialog.current?.close()}>{busy?'Cancel':'Close'}</button>
        </div>
        <div className="ob ob-column">
          {number?<a href={'https://github.com/Planetary-e/planetary/pull/'+number}>View Planetary #{number} on GitHub</a>:<>
            <strong>Planetary-e/planetary · main · Public</strong>
            {draft?<>
              <strong>{draft.title}</strong>
              <small>{draft.path} · {draft.base.slice(0,10)}</small>
              <pre aria-label="Proposed diff">{draft.diff.split('\n').map((l,i)=>
                <span key={i} className={l.startsWith('+')?'added':l.startsWith('-')?'removed':''}>{l+'\n'}</span>)}</pre>
              <small>{draft.body}</small>
              <p>Publish as <strong>@{draft.login}</strong> on a new branch. GitHub checks may run. This won’t merge the change.</p>
              <small>{draft.branch}</small>
              <div className="exec-buttons">
                <button disabled={busy} onClick={discard}>Edit request</button>
                <button className="button button-primary" disabled={busy} onClick={submit}>{busy?'Publishing…':'Create public pull request'}</button>
              </div>
            </>:<>
              <label>File on main<input placeholder="web/example.tsx" value={path} maxLength={180} disabled={busy} onChange={e=>choose(e.target.value)}/></label>
              <small>One TypeScript file under 18 KB in src, web or tests.</small>
              <label>What should change?<input value={request} maxLength={1200} disabled={busy} onChange={e=>edit(e.target.value)}/></label>
              <small>Checks your GitHub CLI account and sends only this request and the public file to ChatGPT. Review the change before publishing.</small>
              <button className="button button-primary" disabled={busy||!request.trim()||!path.trim()} onClick={submit}>{busy?'Preparing…':'Prepare change'}</button>
            </>}
            {error&&<p role="alert">{error}</p>}
          </>}
        </div>
      </div>
    </dialog>,document.body)}
  </>
}
