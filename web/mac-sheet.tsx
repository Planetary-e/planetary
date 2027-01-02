import {computer} from './desktop.ts'
import {ReceiveTable} from './mac-guardian.tsx'
import {useState} from 'react'
import type {SheetAction,SheetView} from '../src/eight/sheets.ts'
import {parseBlank,parseCSV} from '../src/tools/sheet.ts'
import {explain} from './blank-sheet.ts'
import './mac-sheet.css'

type Card=NonNullable<SheetView['active']>
type Props={view:SheetView,act:(action:SheetAction)=>void}

const number=new Intl.NumberFormat(undefined,{maximumSignificantDigits:8})
function Trend({values}:{values:number[]}){
  const lo=Math.min(...values),hi=Math.max(...values)
  const points=values.map((n,i)=>[3+114*i/(values.length-1),lo===hi?17:31-28*(n-lo)/(hi-lo)])
  return <svg viewBox="0 0 120 34" width="120" height="34" aria-hidden="true">
    <polyline points={points.map(p=>p.join(',')).join(' ')} fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="2"/>
    <circle cx="117" cy={points.at(-1)![1]} r="3" fill="currentColor"/>
  </svg>
}

function Report({card}:{card:Card}){
  const {results,program}=card
  const changed=card.initialRows!==card.rows
  return <>
    <small>{card.rows} rows, in the order supplied. {changed&&
      <>This tool was created with {card.initialRows} rows. Check periods and units. Original labels are under the formulas.</>}</small>
    <dl className="sheet-values">
      {results.map((values,i)=><div key={i}>
        <dt>{changed?explain(program.formulas[i],program.columns):program.labels[i]}</dt>
        <dd>{values.length>1&&<Trend values={values}/>}
          <span>{values.length>1&&<small>Latest </small>}{number.format(values.at(-1)!)}</span>
        </dd>
      </div>)}
    </dl>
    <details>
      <summary>Inspect formulas and values</summary>
      <small>Input columns in order · {program.columns.join(', ')}</small>
      <ol>{results.map((values,i)=><li key={i}>
        <strong>{i+1}. {program.labels[i]}</strong>
        <div>{explain(program.formulas[i],program.columns)}</div>
        <code>{program.formulas[i]}</code>
        <small>{values.join(' · ')}</small>
      </li>)}</ol>
    </details>
  </>
}

function Numbers({act,active}:Pick<Props,'act'>&{active?:Card}){
  const [blank,definition]=useState(''),[csv,data]=useState(''),[error,warn]=useState('')
  function apply(){
    let columns:string[]
    try{columns=parseCSV(csv).columns}
    catch{return warn('Use 2–12 distinct column names without spaces and 2–120 numeric rows. Separate values with commas and use at most four decimal places.')}
    if(active){
      if(columns.join(',')!==active.program.columns.join(','))return warn('Match the column names and order shown above.')
      act({kind:'run',id:active.id,csv})
    }else{
      let width:number
      try{width=parseBlank(blank).width}
      catch{return warn('Use a blank formula definition, including both braces.')}
      if(columns.length!==width)return warn('This tool needs '+width+' columns in the original order.')
      act({kind:'import',blank,csv})
    }
  }
  return <details>
    <summary>{active?'Try new numbers':'Enter unsigned formulas'}</summary>
    <div className="sheet-entry">
      {active?<><small>Paste a complete table with these columns in order. This replaces the current result locally, without AI.</small>
        <code>{active.program.columns.join(',')}</code></>:<>
        <small>Use only formulas you can check yourself. No sender verification. Never open an unfamiliar HTML attachment.</small>
        <label>Blank definition<textarea spellCheck={false} rows={2} value={blank} onChange={e=>{warn('');definition(e.target.value)}}/></label>
      </>}
      <label>{active?'New CSV':'Your CSV'}<textarea spellCheck={false} rows={4} value={csv}
        placeholder={active?.program.columns.join(',')??'units,price\n8,15\n9,14'} onChange={e=>{warn('');data(e.target.value)}}/></label>
      {error&&<small role="alert">{error}</small>}
      <button disabled={!active&&!blank.trim()||!csv.trim()} onClick={apply}>{active?`Calculate on this ${computer}`:'Preview tool'}</button>
    </div>
  </details>
}

export function SheetPanel({view:{active,offer,previous,publisher,signedUntil,blockedUntil},act}:Props){
  const card=offer??active
  const protections=<>
    {signedUntil&&<small>Signed imports only until {new Date(signedUntil).toLocaleString()}. This {computer} keeps signing codes and edition numbers to stop replays, even after forgetting the tool.</small>}
    {blockedUntil&&<small>Blocked formula fingerprints stay here until {new Date(blockedUntil).toLocaleString()} at the latest, even after forgetting the tool.</small>}
  </>
  if(!card)return <details className="project-sheet">
    <summary>Tools for your numbers</summary>
    <section>
      <small>Ask a question in chat and paste a numeric CSV at the end, starting with the column names. Your assistant can propose a reusable tool. Use fictional data only.</small>
      {protections}
      {previous&&<details><summary>Review previous tool</summary>
        <Report card={previous}/>
        <button onClick={()=>act({kind:'restore',id:previous.id})}>Restore previous tool</button>
        <button onClick={()=>act({kind:'forget',id:previous.id})}>Forget tool and results</button>
      </details>}
      <ReceiveTable act={act}/>
      {!signedUntil&&<Numbers act={act}/>}
    </section>
  </details>
  return <section className="project-sheet" aria-label="Analysis tool">
    <div className="exec-status">
      <strong>{offer?'Review this tool':'Your analysis tool'}</strong>
      <small>{card.seal?'Signed · edition '+card.seal.edition:card.origin==='import'?'Unsigned':'Created by your agent'} · {offer?'Preview':card.runs+(card.runs===1?' run':' runs')}</small>
    </div>
    {card.seal&&<>
      <small>Signing code matched. Your sample passed. Only numeric calculations on this {computer}. Check the formulas before relying on them.</small>
      <details><summary>Source and version</summary><code>{card.seal.pin}</code>
        <p>Formula fingerprint</p><code>{card.seal.hash}</code>
        <p>Expires by {new Date(card.until).toLocaleString()}</p>
      </details>
    </>}
    {card.restored?<section>
      <p>Recovered formulas · Paused. Test a known example before you decide whether to use this tool. Earlier results stay out.</p>
      <code>{card.program.columns.join(',')}</code>
      <ol>{card.program.formulas.map((formula,i)=><li key={i}>{card.program.labels[i]} · {explain(formula,card.program.columns)}</li>)}</ol>
      <ReceiveTable act={act} recovered={card.id}/>
    </section>:<Report card={card}/>}
    {offer&&<>
      <small>Check the meaning of each calculation. {active?'Using this version keeps your current tool available for rollback. ':''}
        Available in this project until {new Date(offer.until).toLocaleString()}.</small>
      <div className="exec-buttons">
        <button onClick={()=>act({kind:'dismiss',id:offer.id})}>Dismiss tool</button>
        {!offer.restored&&<button className="primary" onClick={()=>act({kind:'adopt',id:offer.id})}>Use this tool</button>}
      </div>
    </>}
    {active&&!offer&&<>
      <Numbers active={active} act={act}/>
      {!active.seal&&<details>
        <summary>Share a blank copy</summary>
        <div className="sheet-entry">
          {active.origin==='agent'&&<>
            <small>A signed file includes only formulas, input width, key and release information. It can reveal your method and link releases from this project. Downloaded copies cannot be recalled.</small>
            <button onClick={()=>act({kind:'publish',id:active.id})}>Download signed table</button>
          </>}
          <small>Download an offline page with the current formulas. It excludes names, labels and data. Its recipient can keep it and calculate with their own numbers. Nothing is sent.</small>
          <button onClick={()=>act({kind:'export',id:active.id})}>Download offline tool</button>
        </div>
      </details>}
      {publisher&&active.origin==='agent'&&<div className="sheet-entry">
        <small>Send this signing code separately over a trusted channel.</small><code>{publisher}</code>
      </div>}
    </>}
    {card.origin==='import'&&<details>
      <summary>Block this formula</summary>
      <small>Remove this calculation and prevent the same formula from returning here for seven days. The local block records its fingerprint.</small>
      <button onClick={()=>act({kind:'block',id:card.id})}>Block for seven days</button>
    </details>}
    <details>
      <summary>Manage tool</summary>
      <div className="sheet-entry">
        {protections}
        {active&&!offer&&<>
          <small>Current tool expires {new Date(active.until).toLocaleString()}.</small>
          {previous&&<details><summary>Previous version</summary><Report card={previous}/></details>}
          <button onClick={()=>act({kind:'undo',id:active.id})}>{previous?'Restore previous tool':'Disable tool'}</button>
        </>}
        <small>Forget all versions and previews in this project. Your conversation and downloaded copies remain.</small>
        <button className="sheet-forget" onClick={()=>act({kind:'forget',id:active?.id??card.id})}>Forget tool and results</button>
      </div>
    </details>
    {!offer&&<ReceiveTable act={act}/>}
    {!offer&&!signedUntil&&!active?.seal&&<Numbers act={act}/>}
  </section>
}
