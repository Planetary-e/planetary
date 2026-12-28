import {useState} from 'react'
import type {Instance,SoftwareAction,SoftwareBook} from '../src/eight/software.ts'
import {blankProgram,composed} from '../src/eight/related.ts'
import {layout} from '../src/tools/record-view.ts'
type Props={active:Instance,book:SoftwareBook,act:(action:SoftwareAction)=>void}
export function RelatedTools({active,book,act}:Props){
  const {id,link}=active
  const candidates=[book,...book.others??[]].flatMap(s=>s.active&&s.active.id!==id&&!s.active.disabled&&
    !s.active.link&&s.active.program.runtime==='records-1'?[s.active]:[])
  const options=candidates.flatMap(tool=>layout(active.program).views.flatMap((v,first)=>{
    const fields=tool.program.fields
    if(v.show.length!==Object.keys(fields).length||!v.show.every(k=>fields[k]===active.program.fields[k]))return []
    return layout(tool.program).views.map((w,second)=>({
      label:v.title+' → '+tool.program.name+' · '+w.title,query:tool.id,first,second
    }))
  }))
  const query=candidates.find(c=>c.id===link?.query)
  const result=query&&link&&query.fingerprint===link.fingerprint?composed(active,query,link):undefined
  return <>
    {link?<section className="record-list">
      <strong>{result?query!.program.name+' · '+result.title:'Linked view unavailable'}</strong>
      {result?.rows.map((row,i)=><dl key={i} className="record-data">{Object.entries(row).map(([field,value])=>
        <div key={field}><dt>{field}</dt><dd>{String(value)}</dd></div>)}</dl>)}
      {result&&!result.rows.length&&<small>No matches</small>}
      <button onClick={()=>act({kind:'unlink',id})}>Unlink view</button>
    </section>:options.length>0&&<details>
      <summary>Combine with another view</summary>
      <small>Apply another tool’s filter to these entries. Both tools keep their data separate.</small>
      {options.map(({label,...choice},i)=><button key={i} onClick={()=>act({kind:'link',id,...choice})}>{label}</button>)}
    </details>}
    <CopyTool active={active} book={book} act={act}/>
  </>
}
export function CopyTool({active,book,act}:Props){
  const [target,select]=useState('')
  const {id}=active
  if(active.origin||!book.targets?.length)return null
  return <details>
      <summary>Use in another project</summary>
      <small>Review the labels, filters and rules below for private details. No entries or guest access will travel. The copy and its entries expire with this version, including if you delete it or roll back past this version.</small>
      <pre>{active.routine?.derived?active.routine.formula:JSON.stringify(JSON.parse(blankProgram(active.program).code),null,2)}</pre>
      <label>Send a blank copy for review
        <select value={target} onChange={e=>select(e.target.value)}>
          <option value="">Choose your project</option>
          {book.targets.map(p=><option key={p.id} value={p.id}>{p.goal}</option>)}
        </select>
      </label>
      <button disabled={!target} onClick={()=>act({kind:'reuse',id,target})}>Offer blank copy</button>
    </details>
}
