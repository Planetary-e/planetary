import {followQuestion} from '../src/eight/follow-intent.ts'
import {useState} from 'react'
import type {Action,Panel} from '../src/eight/follow.ts'
import type {Signal,Label} from '../src/tools/follow.ts'
import {SymbolIcon as Icon} from './mac-art.tsx'
import './mac-follow.css'

type Add=Extract<Action,{kind:'add'}>
export type Intent=Add|{kind:'view',question?:string}|{kind:'teach',text:string}
export type FollowOpen=(intent:Intent,clear:()=>void)=>void
type Act=(action:Action)=>void
type Row=Panel['rows'][number]
const signals:Record<Signal,string>={promise:'Promise',request:'Request',update:'Progress update',delivered:'Confirmed delivery',paused:'Pause requested',unclear:'Unclear'}
const results:Record<Label,string>={open:'Keep open',done:'Mark done',review:'Ask for review',defer:'Set aside'}
const date=(n:number)=>new Date(n).toLocaleDateString(undefined,{day:'numeric',month:'short'})
const size=(s:string)=>new TextEncoder().encode(s.trim()).byteLength

// Deliberately narrow local commands. Statements open an editable preview.
// Neither message text nor a model output can approve a method or send mail.
export function followIntent(message:string):Intent|undefined{
  const text=message.trim().replace(/\s+/gu,' ').replace(/^please /i,'')
  if(followQuestion(text))return {kind:'view',question:text}
  if(/^(?:(?:keep|leave) (?:progress )?updates? open|review (?:progress )?updates?|(?:exclude|review|defer|hide) paused (?:requests|items))[.!?]?$/i.test(text))
    return {kind:'teach',text}
  if(/[?\n]/.test(message))return
  const mine=/^I owe ([\p{L}][\p{L}\p{M}'’.-]*) (.+)$/iu.exec(text)
  const match=mine??/^([\p{L}][\p{L}\p{M}'’.-]*(?: [\p{L}'’.-]+){0,3}) owes me (.+)$/iu.exec(text)
  if(match)return {kind:'add',direction:mine?'me':'them',person:match[1],item:match[2].replace(/\.$/,''),signal:'promise'}
}

function Capture({initial,sources,act,cancel}:{initial:Add,sources:Panel['sources'],act:Act,cancel:()=>void}){
  const [draft,edit]=useState(initial)
  const {direction,person,item,signal,source}=draft
  const long=size(person)>80||size(item)>240
  return <section className="exec-form" aria-label="New follow-up">
    <div className="follow-pair">
      <select aria-label="Who owes the next step" value={direction}
        onChange={e=>edit({...draft,direction:e.target.value==='me'?'me':'them'})}>
        <option value="me">I owe</option><option value="them">I’m waiting for</option>
      </select>
      <input placeholder="Name" aria-label="Person" value={person} onChange={e=>edit({...draft,person:e.target.value})}/>
    </div>
    <input placeholder="The draft, a decision, a date…" aria-label="What’s due" value={item} onChange={e=>edit({...draft,item:e.target.value})}/>
    <div className="follow-pair">
      <select aria-label="Latest information" value={signal} onChange={e=>edit({...draft,signal:e.target.value as Signal})}>
        {Object.entries(signals).map(([k,v])=><option key={k} value={k}>{v}</option>)}
      </select>
      <select aria-label="Source" value={source??''} onChange={e=>edit({...draft,source:e.target.value})}>
        <option value="">My own note</option>
        {sources.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}
      </select>
    </div>
    <small>{source?'Link only with permission. This entry stays out of learning.':'Use your own fictional summary. Leave private replies out.'}</small>
    {long&&<small role="alert">Shorten the name or description.</small>}
    <div className="exec-buttons">
      <button onClick={cancel}>Cancel</button>
      <button className="primary" disabled={!size(item)||!size(person)||long} onClick={()=>act({kind:'add',person:person.trim(),item:item.trim(),
        direction,signal,...(source&&{source})})}>Save follow-up</button>
    </div>
  </section>
}

function Entry({row,act,learning}:{row:Row,act:Act,learning:boolean}){
  const [editing,edit]=useState(false)
  const {person,item,signal,label,id}=row
  function correct(signal:Signal,label:Label){act({kind:'correct',id,signal,label})}
  return <div className="follow-entry">
    <div className="exec-status">
      <div><strong>{person}</strong> · {item}</div>
      <button aria-expanded={editing} onClick={()=>edit(!editing)}>{editing?'Cancel':label==='review'?'Review':'Update'}</button>
    </div>
    <small>{row.direction==='me'?'My turn':'Their turn'} · {signals[signal]} · {row.source} · {date(row.at)}
      {row.manual?' · Your decision':label!=='review'?' · Sorted by rule':''}</small>
    {editing&&<>
      <div className="exec-buttons">
        {(signal==='promise'||signal==='request')&&<button onClick={()=>correct(signal,'open')}>Confirm as open</button>}
        <button onClick={()=>correct('update','open')}>Progress update · Keep open</button>
        <button onClick={()=>correct('delivered','done')}>Mark as delivered</button>
        <button onClick={()=>correct('paused','defer')}>Pause</button>
        <button onClick={()=>correct(signal,'review')}>Needs review</button>
      </div>
      <small>{row.linked?'Linked entries stay out of learning.':learning?'Your decision can help propose a rule here.':'Your decision applies to this entry.'}</small>
      <button className="forget" onClick={()=>{
        if(confirm('Forget this follow-up and remove rules that depend on it?'))act({kind:'forget',id})
      }}>Forget follow-up</button>
    </>}
  </div>
}

function VersionInfo({version}:{version:NonNullable<Panel['active']>}){
  return <>
    <small>{version.origin==='copy'?'Blank copy reviewed here':version.origin==='owner'?'Your instruction':'Learned from your corrections'}</small>
    <ul>{version.rules.map(r=><li key={r.signal}>{signals[r.signal]} → {results[r.label]}</li>)}</ul>
    <small>{version.checks} checks passed. Anything outside the rules goes to review. These rules sort entries only.</small>
  </>
}

type Copies={save:(id:string)=>void,trial:(file:File)=>void}
function Method({view,act,teaching,save,trial}:Copies&{view:Panel,act:Act,teaching?:string}){
  const {pending,active,previous,enabled,learning,examples}=view
  const [text,change]=useState(teaching??'')
  const instruction=followIntent(text)
  const sorted=view.rows.filter(row=>!row.manual&&row.label!=='review').length
  const reviews=view.rows.filter(row=>row.label==='review').length
  return <>
    {pending&&<section aria-label="Suggested rule" className="follow-suggestion">
      <strong>Suggested rule · Version {pending.number}</strong>
      <VersionInfo version={pending}/>
      <div className="exec-buttons">
        <button onClick={()=>act({kind:'discard'})}>Discard</button>
        <button className="primary" onClick={()=>act({kind:'activate',id:pending.id})}>Use in this project</button>
      </div>
    </section>}
    <details className="follow-method" open={!!teaching||undefined}>
      <summary>How I sort follow-ups · {active?'Version '+active.number+(enabled?'':' off'):learning?'Learning':'Learning off'}</summary>
      <section>
        {active&&<>
          <VersionInfo version={active}/>
          <div className="exec-buttons">
            {enabled?<button onClick={()=>act({kind:'disable'})}>Disable rule</button>:<button onClick={()=>act({kind:'enable'})}>Enable rule</button>}
            {previous&&<button onClick={()=>act({kind:'rollback'})}>Restore version {previous.number}</button>}
            <button onClick={()=>{
              if(confirm('Remove all rule versions and turn off learning?'))act({kind:'retire'})
            }}>Retire rule</button>
          </div>
          {enabled&&<>
            <button onClick={()=>save(active.id)}>Save blank copy…</button>
            <small>The file reveals the rules above. It contains no records or permissions. You can’t recall copies you share.</small>
          </>}
          <small>{view.runs} runs across versions · {sorted} sorted now · {reviews} need review. Check suggestions against the source before acting.</small>
        </>}
        <small>Two matching decisions on different notes can suggest a rule. Only your corrections to your own notes in this project count. You choose whether to use each version.</small>
        {!learning?<button onClick={()=>act({kind:'learn'})}>Learn from my past and future corrections</button>:<>
          <small>{examples} {examples===1?'example':'examples'} · Private to this project</small>
          <button className="forget" onClick={()=>{
            if(confirm('Turn off learning and remove all rule versions?'))act({kind:'stopLearning'})
          }}>Stop learning and forget rules</button>
        </>}
        {learning&&!pending&&examples>=2&&<details>
          <summary>Create my own version</summary>
          <p>Test someone’s blank method against your decisions. You’ll review the rules before using them.</p>
          <input type="file" accept=".json" aria-label="Test blank copy" onChange={event=>{
            const file=event.target.files?.[0]
            event.target.value=''
            if(file)trial(file)
          }}/>
        </details>}
        {teaching&&!active&&!pending&&<p>First review two similar entries and enable learning. Your instruction is still in the composer.</p>}
        {learning&&(active||pending)&&<div className="exec-form">
          <label>Change the rule<input value={text} placeholder="Review progress updates" onChange={e=>change(e.target.value)}/></label>
          <small>Try “Keep progress updates open”, “Review progress updates”, “Exclude paused requests” or “Review paused requests”.</small>
          <button disabled={instruction?.kind!=='teach'} onClick={()=>act({kind:'teach',text:text.trim()})}>Test change</button>
        </div>}
      </section>
    </details>
  </>
}

export function Follow({view,act,intent,back,save,trial}:Copies&{view:Panel,act:Act,intent:Intent,back:()=>void}){
  const [add,adding]=useState<Add|undefined>(intent.kind==='add'?intent:undefined)
  const {rows}=view
  function group(title:string,filter:(r:Row)=>boolean){
    const entries=rows.filter(filter)
    if(!entries.length)return
    return <section aria-label={title} className="follow-group">
      <h3>{title} · {entries.length}</h3>
      {entries.map(row=><Entry key={row.id} row={row} act={act} learning={view.learning}/>)}
    </section>
  }
  return <div className="follow">
    <div className="exec-status">
      <button onClick={back}><Icon name="back"/> Actions</button>
      <small>Private to this project · No one contacted</small>
    </div>
    {view.paused?<p>Resume this project before working on follow-ups.</p>:<>
      {add?<Capture initial={add} sources={view.sources} act={act} cancel={()=>adding(undefined)}/>:<div className="exec-buttons">
        <button onClick={()=>adding({kind:'add',direction:'me',person:'',item:'',signal:'promise'})}>Add follow-up</button>
        <button onClick={()=>act({kind:'run'})}>Check again</button>
      </div>}
      {!rows.length&&!add&&<p>Try “I owe Ada the draft” or “Ben owes me the budget” in project chat. Come back with “Who’s waiting on me?”</p>}
      <Method save={save} trial={trial} view={view} act={act} teaching={intent.kind==='teach'?intent.text:undefined}/>
      {group('Needs review',r=>r.label==='review')}
      {group('Waiting on me',r=>r.label==='open'&&r.direction==='me')}
      {group('I’m waiting on',r=>r.label==='open'&&r.direction==='them')}
      {!!rows.length&&!rows.some(r=>r.label==='open'||r.label==='review')&&<p>No open follow-ups.</p>}
      {group('Paused',r=>r.label==='defer')}
      {group('Done',r=>r.label==='done')}
    </>}
    <small>Only saved follow-ups are checked. {view.until?'Available until '+new Date(view.until).toLocaleString()+'.':'Kept here for up to seven days.'}</small>
    {(!!view.until||rows.length>0||view.learning)&&<button className="forget" onClick={()=>{
      if(confirm('Erase this project’s follow-ups and rules? Original sources stay in the project.'))act({kind:'clear'})
    }}>Clear follow-ups and rules</button>}
  </div>
}
