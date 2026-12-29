import {useEffect,useState} from 'react'
import {SymbolIcon as Icon} from './mac-art.tsx'
import type {NodeSession} from './mac-agent.tsx'
import type {ToolEntry} from './mac-actions.tsx'
import './mac-library.css'

type Props={node:NodeSession,goals:{id:string,goal:string}[],open:(entry:ToolEntry)=>void,create:()=>void,opened?:string}

export function ToolLibrary({node,goals,open,create,opened}:Props){
  const [entries,set]=useState<ToolEntry[]>()
  const [failed,warn]=useState(false)
  const [query,search]=useState('')
  useEffect(()=>{
    let live=true
    const controller=new AbortController()
    async function refresh(){
      try{
        const response=await fetch('/api/tools',{headers:{authorization:'Bearer '+node.token,'x-planetary-revision':node.revision},
          credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(6000)])})
        if(!response.ok)throw Error()
        const tools=await response.json()
        if(live){set(tools);warn(false)}
      }catch{if(live){set(undefined);warn(true)}}
    }
    void refresh()
    const timer=setInterval(()=>{if(!document.hidden)void refresh()},5000)
    return ()=>{live=false;controller.abort();clearInterval(timer)}
  },[node.revision,node.token,opened])
  const project=(t:ToolEntry)=>goals.find(g=>g.id===t.project)?.goal
  const matches=entries?.filter(t=>project(t)&&(t.name+' '+project(t)).toLowerCase().includes(query.trim().toLowerCase()))
  function cards(review:boolean){
    const group=matches?.filter(t=>t.review===review)
    if(!group?.length)return null
    return <section>
      <h2>{review?'For your review':'Ready to use'}</h2>
      <div className="library-grid">{group.map(t=><button key={t.id} className="instrument" onClick={()=>open(t)}>
        <span className={'tile '+(t.learned?'tone0':t.kind==='sheet'?'tone2':'tone1')}><Icon name={t.learned?'sun':t.kind==='sheet'?'plan':'box'}/></span>
        <Icon name="right"/>
        <strong>{t.name}</strong>
        <span className="ell">{project(t)}</span>
        <small>{review?t.learned?'From repeated work':'New suggestion':t.disabled?'Paused':t.runs===0?'Ready for a first run':t.runs===1?'1 run':t.runs+' runs'} · {t.personal?'Personal app':
          <span style={{whiteSpace:'nowrap'}}>Until {new Date(t.until).toLocaleDateString(undefined,{month:'short',day:'numeric'})}</span>}</small>
      </button>)}</div>
    </section>
  }
  return <div className="scroll"><div className="wrap library">
    <div className="row"><h1>Tools &amp; apps</h1>
      <button className="end make-tool" onClick={create}><Icon name="plus"/>New tool</button></div>
    <p>Run your tools on this Mac. Each keeps its data in its own project.</p>
    {!!entries?.length&&<label className="library-search"><Icon name="search"/>
      <input type="search" aria-label="Find a tool or project" placeholder="Find a tool or project" value={query} onChange={e=>search(e.target.value)}/></label>}
    {failed?<p role="alert">Couldn’t load your tools. Refresh Planetary to try again.</p>:
      !entries?<p role="status">Loading tools…</p>:!entries.length?<section className="library-start">
        <span className="tile tone0"><Icon name="apps"/></span>
        <h2>Make a familiar task easier</h2>
        <p>Describe what you need in a project. When you repeat a calculation or work with similar data, Planetary can suggest a tool here. You decide what to keep.</p>
        <button className="quiet" onClick={create}>Describe a tool <Icon name="right"/></button>
      </section>:!matches?.length?<p>No tools match this search.</p>:<>{cards(true)}{cards(false)}</>}
  </div></div>
}
