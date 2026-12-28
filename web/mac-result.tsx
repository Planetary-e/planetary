import {SymbolIcon} from './mac-art.tsx'
import {useState} from 'react'
import type {WorkReceipt} from '../src/eight/mac-roles.ts'
import {downloadBrief} from './objective.tsx'
import {NegotiationCheck} from './mac-negotiation.tsx'

// Render the same artifact live and after reopening the encrypted conversation.
// Plain text only. Model output never supplies links, commands or button actions.
export function WorkResult({text,work,children}:{text:string,work?:WorkReceipt,children?:React.ReactNode}){
  const [copy,setCopy]=useState('Copy')
  const specialists=work?.consultations?.length?<details className="brief"><summary>Specialists · {work.consultations.length}</summary>
    {work.consultations.map(c=><p key={c.id}>{c.role} · {c.goal}</p>)}</details>:null
  const check=<>
    {work?.negotiation&&<NegotiationCheck check={work.negotiation}/>}
    {work?.followHint&&<button className="quiet" onClick={()=>window.dispatchEvent(new Event('planetary-follow-review'))}>
      Review possible follow-ups</button>}
  </>
  const copyButton=<button aria-label={copy} title={copy} onClick={async()=>{
    try{await navigator.clipboard.writeText(text);setCopy('Copied')}
    catch{setCopy('Select the text to copy')}
  }}>{copy==='Select the text to copy'?copy:<SymbolIcon name={copy==='Copied'?'check':'copy'}/>}</button>
  if(work?.kind!=='draft')return <><p className="work-text">{text}</p>{check}{specialists}
    <div className="work-buttons">{copyButton}{children}</div></>
  const revisions=work.actions.filter(a=>a==='reviewed').length-1
  const actions=[work.actions.includes('searched')&&'Searched project notes',
    work.actions.includes('built')&&'Tested example',work.actions.includes('calculated')&&'Used calculator',revisions>0&&'Revised','Reviewed'].filter(Boolean)
  return <section className="work-result" aria-label="Project draft">
    <span className="work-status" title={actions.join(' · ')}>Draft</span>
    <p className="work-text">{text}</p>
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
