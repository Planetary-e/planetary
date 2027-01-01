import {Listen} from './mac-media.tsx'
import {SymbolIcon} from './mac-art.tsx'
import {useState} from 'react'
import {stepDraft} from '../src/eight/project-plan.ts'
import type {ProjectTurn,WorkReceipt} from '../src/eight/mac-roles.ts'
import {downloadBrief} from './objective.tsx'
import {NegotiationCheck} from './mac-negotiation.tsx'

// These are navigation hints into the currently visible project. A match
// never completes a task or grants a capability. Do not retain a second copy.
function reviewed(turn:ProjectTurn){
  return !turn.paused&&!turn.work?.propose&&turn.work?.planSaved===undefined&&
    turn.work?.actions.includes('reviewed')&&!!turn.answer.trim()
}

export function stepReply(thread:ProjectTurn[]|undefined,step:string){
  const message=stepDraft(step)
  return thread?.findLast(turn=>turn.message===message&&reviewed(turn))
}

export function revealReply(at:number,row?:number){
  const reply=document.getElementById('project-reply-'+at)
  const node=row===undefined?reply:reply?.querySelector<HTMLElement>('[data-section="'+row+'"]')
  if(!node)return false
  node.focus({preventScroll:true})
  node.scrollIntoView({block:'start'})
  return true
}

function SectionCopy({title,value}:{title:string,value:string}){
  const [status,setStatus]=useState('')
  return <button type="button" className="copy-section" aria-label={'Copy section: '+title} title="Copy section"
    onClick={async()=>{
      try{await navigator.clipboard.writeText(value);setStatus('Copied')}
      catch{setStatus('Select the section to copy')}
    }} onBlur={()=>setStatus('')}>
    <SymbolIcon name={status==='Copied'?'check':'copy'}/><span role="status">{status}</span>
  </button>
}

// Render a deliberately small set of text styles. No generated HTML, URLs,
// images, actions or form fields. Copy, export and adoption use the original.
function emphasis(line:string){
  return line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part,i)=>i%2===0?part:
    part.startsWith('`')?<code key={i}>{part.slice(1,-1)}</code>:<strong key={i}>{part.slice(2,-2)}</strong>)
}

// Navigation and copy use the same boundaries as the rendered reply.
// A heading in a code example must never become a navigation target.
function outline(rows:string[]){
  const fences=new Map<number,number>()
  const headings=new Map<number,{name:string,depth:number,end:number,copyable:boolean}>()
  for(let i=0;i<rows.length;i++){
    const fence=/^ {0,3}(`{3,}|~{3,})/.exec(rows[i])?.[1]
    if(fence){
      const start=i
      while(++i<rows.length&&!(rows[i].trim().startsWith(fence)&&/^(`+|~+)$/.test(rows[i].trim()))){}
      fences.set(start,i)
      continue
    }
    const title=/^(#{1,6}) +(.+)$/.exec(rows[i])
    if(title)headings.set(i,{name:title[2],depth:title[1].length,end:rows.length,copyable:false})
  }
  const ends=new Map<number,number>()
  for(const [start,h] of [...headings].reverse()){
    for(let i=1;i<=h.depth;i++)h.end=Math.min(h.end,ends.get(i)??rows.length)
    ends.set(h.depth,start)
    h.copyable=headings.size>1&&/^\d+[.)]\s/.test(h.name)&&h.end>start+1
  }
  return {headings,fences}
}

export function projectDrafts(thread:ProjectTurn[]=[]){
  return thread.filter(t=>reviewed(t)&&(t.work?.kind==='draft'||t.message.startsWith(stepDraft(''))||
    /^# +\S/.test(t.answer.trimStart()))).reverse().map(t=>{
    const rows=t.answer.split(/\r?\n/)
    const {headings}=outline(rows)
    const first=rows.findIndex(r=>r.trim())
    const label=(headings.get(first)?.name??rows[first]).replaceAll('**','').trim()
    const sections=[...headings].filter(([,h])=>h.copyable).map(([row,h])=>({row,name:h.name}))
    return {at:t.at,title:label.length>90?label.slice(0,89)+'…':label,sections}
  })
}

export function ReplyText({text}:{text:string}){
  if(!/^(?:#{1,6} |[-*] | {0,3}(?:`{3}|~{3}))|\*\*[^*\n]+\*\*/m.test(text))return <p className="work-text">{text}</p>
  const rows=text.split(/\r?\n/)
  const blocks:React.ReactNode[]=[]
  const {headings,fences}=outline(rows)
  for(let i=0;i<rows.length;i++){
    const row=rows[i]
    if(!row.trim())continue
    const end=fences.get(i)
    if(end!==undefined){
      blocks.push(<pre key={i}><code>{rows.slice(end===rows.length?i:i+1,end).join('\n')}</code></pre>)
      i=end
      continue
    }
    const h=headings.get(i)
    if(h){
      blocks.push(<div className="section-title" key={i}>
        <div role="heading" aria-level={Math.min(6,h.depth+2)} tabIndex={-1} data-section={i}>{emphasis(h.name)}</div>
        {h.copyable&&<SectionCopy title={h.name} value={rows.slice(i,h.end).join('\n').trimEnd()}/>}
      </div>)
      continue
    }
    if(/^[-*] /.test(row)){
      const start=i,items=[]
      while(i<rows.length&&/^[-*] /.test(rows[i])){
        // A checklist in a draft has no connection to real project tasks.
        const item=rows[i].slice(2).replace(/^\[([ xX])\] /,(_,mark)=>mark===' '?'☐ ':'☑ ')
        items.push(<li key={i} className={/^[☐☑]/.test(item)?'criterion':undefined}>{emphasis(item)}</li>)
        i+=1
      }
      i-=1
      blocks.push(<ul key={start}>{items}</ul>)
      continue
    }
    blocks.push(<div key={i} className={i&&!rows[i-1].trim()?'paragraph':undefined}>{emphasis(row)}</div>)
  }
  return <div className="work-text reply-body">{blocks}</div>
}

export function WorkResult({text,work,children}:{text:string,work?:WorkReceipt,children?:React.ReactNode}){
  const [copy,setCopy]=useState('Copy')
  const specialists=work?.consultations?.length?<details className="brief"><summary>Specialists · {work.consultations.length}</summary>
    {work.consultations.map(c=><p key={c.id}>{c.role} · {c.goal}</p>)}</details>:null
  const found=work?.research
  const check=<>
    {found&&<div className="search-receipt">
      <small>{found.catalog} · {{skipped:'Skipped',failed:'Search failed',empty:'No results',partial:'Some results unavailable',found:'Public sources'}[found.status]}</small>
      {!!found.sources.length&&<details><summary>Sources ({found.sources.length})</summary>
        {found.sources.map(s=><p key={s.url}><strong>{s.title}</strong><br/>{s.summary}<br/><small>{s.url}</small></p>)}</details>}
    </div>}
    {work?.planSaved!==undefined&&<p role="status" className="small">{work.planSaved?
      'Saved to plan · '+work.planSaved+(work.planSaved===1?' task':' tasks'):'No steps saved. Check the numbered list and space in your plan.'}</p>}
    {work?.negotiation&&<NegotiationCheck check={work.negotiation}/>}
    {work?.followHint&&<button className="quiet" onClick={()=>window.dispatchEvent(new Event('planetary-follow-review'))}>
      Review possible follow-ups</button>}
  </>
  const copyButton=<><button aria-label={copy} title={copy} onClick={async()=>{
    try{await navigator.clipboard.writeText(text);setCopy('Copied')}
    catch{setCopy('Select the text to copy')}
  }}>{copy==='Select the text to copy'?copy:<SymbolIcon name={copy==='Copied'?'check':'copy'}/>}</button><Listen text={text}/></>
  const body=<ReplyText text={text}/>
  const listOnly=work?.planSaved&&work.planSaved===text.split(/\r?\n/).filter(line=>line.trim()).length
  const reply=listOnly?<details className="saved-list"><summary>Show original reply</summary>{body}</details>:body
  if(work?.kind!=='draft')return <>{reply}{check}{specialists}
    <div className="work-buttons">{copyButton}{children}</div></>
  const revisions=work.actions.filter(a=>a==='reviewed').length-1
  const actions=[work.actions.includes('searched')&&'Searched project notes',
    work.actions.includes('built')&&'Tested example',work.actions.includes('calculated')&&'Used calculator',revisions>0&&'Revised','Reviewed'].filter(Boolean)
  return <section className="work-result" aria-label="Project draft">
    <span className="work-status" title={actions.join(' · ')}>Draft</span>
    {reply}
    {check}
    {specialists}
    {work.next&&<div className="next-action"><strong>Next step</strong> {work.next}</div>}
    <div className="work-buttons">
      {work.propose&&<button onClick={()=>window.dispatchEvent(new CustomEvent('planetary-proposal',{detail:{kind:work.propose,value:text}}))}>
        {{research:'Review search',outreach:'Review email',schedule:'Schedule work'}[work.propose]}</button>}
      {copyButton}
      <button aria-label="Save as text…" title="Save an unencrypted text file outside Planetary" onClick={()=>downloadBrief(text)}><SymbolIcon name="download"/></button>
      {children}
    </div>
  </section>
}
