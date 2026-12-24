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
      catch{return warn('Copy the blank definition from the offline page, including both braces.')}
      if(columns.length!==width)return warn('This tool needs '+width+' columns in the original order.')
      act({kind:'import',blank,csv})
    }
  }
  return <details>
    <summary>{active?'Try new numbers':'Bring a tool from someone else'}</summary>
    <div className="sheet-entry">
      {active?<><small>Paste a complete table with these columns in order. This replaces the current result locally, without AI.</small>
        <code>{active.program.columns.join(',')}</code></>:<>
        <small>Copy the blank definition from their offline tool. Use your own sample rows with the same column order. Check the preview before you adopt it.</small>
        <label>Blank definition<textarea spellCheck={false} rows={2} value={blank} onChange={e=>{warn('');definition(e.target.value)}}/></label>
      </>}
      <label>{active?'New CSV':'Your CSV'}<textarea spellCheck={false} rows={4} value={csv}
        placeholder={active?.program.columns.join(',')??'units,price\n8,15\n9,14'} onChange={e=>{warn('');data(e.target.value)}}/></label>
      {error&&<small role="alert">{error}</small>}
      <button disabled={!active&&!blank.trim()||!csv.trim()} onClick={apply}>{active?'Calculate on this Mac':'Preview tool'}</button>
    </div>
  </details>
}

export function SheetPanel({view:{active,offer,previous},act}:Props){
  const card=offer??active
  if(!card)return <details className="project-sheet">
    <summary>Tools for your numbers</summary>
    <section>
      <small>Ask a question in chat and paste a numeric CSV at the end, starting with the column names. Your assistant can propose a reusable tool. Use fictional data only.</small>
      <Numbers act={act}/>
    </section>
  </details>
  return <section className="project-sheet" aria-label="Analysis tool">
    <div className="exec-status">
      <strong>{offer?'Review this tool':'Your analysis tool'}</strong>
      <small>{card.origin==='import'?'Imported':'Created by your agent'} · {offer?'Preview':card.runs+(card.runs===1?' run':' runs')}</small>
    </div>
    <Report card={card}/>
    {offer&&<>
      <small>Check the meaning of each calculation. {active?'Using this version keeps your current tool available for rollback. ':''}
        Available in this project until {new Date(offer.until).toLocaleString()}.</small>
      <div className="exec-buttons">
        <button onClick={()=>act({kind:'dismiss',id:offer.id})}>Dismiss tool</button>
        <button className="primary" onClick={()=>act({kind:'adopt',id:offer.id})}>Use this tool</button>
      </div>
    </>}
    {active&&<>
      {offer&&<details><summary>Current tool</summary><Report card={active}/></details>}
      <Numbers active={active} act={act}/>
      <details>
        <summary>Share a blank copy</summary>
        <div className="sheet-entry">
          <small>Download an offline page with the current formulas. It excludes names, labels and data. Its recipient can keep it and calculate with their own numbers. Nothing is sent.</small>
          <button onClick={()=>act({kind:'export',id:active.id})}>Download offline tool</button>
        </div>
      </details>
    </>}
    <details>
      <summary>Manage tool</summary>
      <div className="sheet-entry">
        {active&&<>
          <small>Current tool expires {new Date(active.until).toLocaleString()}.</small>
          {previous&&<details><summary>Previous version</summary><Report card={previous}/></details>}
          <button onClick={()=>act({kind:'undo',id:active.id})}>{previous?'Restore previous tool':'Disable tool'}</button>
        </>}
        <small>Forget all versions and previews in this project. Your conversation and downloaded copies remain.</small>
        <button className="sheet-forget" onClick={()=>act({kind:'forget',id:active?.id??card.id})}>Forget tool and results</button>
      </div>
    </details>
    {!offer&&<Numbers act={act}/>}
  </section>
}
