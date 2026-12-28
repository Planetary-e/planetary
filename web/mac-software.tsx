import {useRef,useState} from 'react'
import {blankPurpose,layout,sameFields} from '../src/tools/record-view.ts'
import {RelatedTools} from './mac-related.tsx'
import {Records,RecordPreview,type Guest} from './mac-records.tsx'
import type {SoftwareBook,SoftwareAction} from '../src/eight/software.ts'
import type {Inputs} from '../src/tools/software.ts'

function language(runtime:string){
  return runtime==='records-1'?'Interactive view':runtime==='monty-1'?'Python · Monty':runtime==='quickjs-1'?'JavaScript · QuickJS':'Unavailable runtime'
}

function ToolForm({active,act}:{active:NonNullable<SoftwareBook['active']>,act:(action:SoftwareAction)=>void}){
  const [notice,setNotice]=useState('')
  const [loading,setLoading]=useState(false)
  const form=useRef<HTMLFormElement>(null)
  async function load(key:string,file:File){
    setLoading(true)
    setNotice('')
    try{
      if(file.size>8192||!/[.](csv|txt)$/i.test(file.name))throw Error()
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
      const field=form.current?.elements.namedItem(key)
      if(!text.trim()||text.includes('\u0000')||!(field instanceof HTMLTextAreaElement))throw Error()
      field.value=text
      field.focus()
    }catch{setNotice('Choose a nonempty UTF-8 CSV or text file up to 8 KB. Your inputs are unchanged.')}
    finally{setLoading(false)}
  }
  return <form ref={form} className="sheet-entry" onSubmit={event=>{
    event.preventDefault()
    if(loading)return
    const data=new FormData(event.currentTarget)
    const input:Inputs={}
    for(const [key,type] of Object.entries(active.program.fields)){
      const value=data.get(key)
      input[key]=type==='number'?Number(value):type==='boolean'?value==='on':String(value)
    }
    if(new TextEncoder().encode(JSON.stringify(input)).length>8192){
      setNotice('Reduce the combined inputs to 8 KB, including field names and line breaks.')
      return
    }
    setNotice('')
    act({kind:active.restored?'replay':'run',id:active.id,input})
  }}>
    {Object.entries(active.program.fields).map(([key,type])=>{
      const label=key.replace(/_/g,' ').replace(/([a-z])([A-Z])/g,'$1 $2')
      return <div key={key}>
        <label>{label}
          {type==='string'?<textarea name={key} rows={3} maxLength={8192} disabled={loading}/>:type==='boolean'?
            <input name={key} type="checkbox"/>:<input name={key} type="number" step="any" required/>}
        </label>
        {type==='string'&&<label className="tool-file">Load CSV or text
          <input type="file" aria-label={'Load file for '+label} accept=".csv,.txt" disabled={loading} onChange={event=>{
            const file=event.target.files?.[0]
            event.target.value=''
            if(file)void load(key,file)
          }}/>
        </label>}
      </div>
    })}
    {notice&&<small role="alert">{notice}</small>}
    {active.restored?<><small>Check an example twice on this Mac. The test discards changes to your saved data.</small>
      <button type="submit" disabled={loading}>Test without saving</button></>:<>
    <small>Runs on this Mac without AI. The tool can save data from these inputs in this project.</small>
    <button type="submit" disabled={loading}>Run and save locally</button></>}
  </form>
}

type Props={daily?:boolean,book:SoftwareBook,act:(action:SoftwareAction)=>void,guest?:Guest,selected?:string,draft?:(value:string)=>void}

const keyOf=(name:string)=>name.normalize('NFKC').trim().toLowerCase()
export function SoftwarePanel({daily,book,act,guest,selected,draft}:Props){
  const {offer}=book
  const tools=[book,...book.others??[]]
  const previous=offer&&tools.find(t=>t.active&&keyOf(t.active.program.name)===keyOf(offer.program.name))?.active
  const recordsUpdate=offer&&previous&&(offer.program.runtime==='records-1'||previous.program.runtime==='records-1')
  const blocked=recordsUpdate&&(previous.disabled?'Resume this tool before updating it.':
    !sameFields(previous.program,offer.program)?'These fields have changed. Ask to keep the original fields or use another name for a separate tool.':undefined)
  return <>
    {offer&&(!selected||selected===offer.id)&&<section className="project-sheet" aria-label="Proposed tool">
      <small>{previous?'Update':'New tool'} · Preview · {language(offer.program.runtime)}</small>
      <strong>{offer.program.name}</strong>
      {offer.origin&&<small>Blank copy from another project. Its entries expire if the original is removed or rolled back past this version.</small>}
      {offer.repairOf&&<p>An entry marked inactive still appeared. Check who enters and leaves the view before changing its rule.</p>}
      {offer.learnedFrom&&<p>{offer.program.runtime==='records-1'?
        layout(offer.program).purpose===blankPurpose?'Suggested from this conversation. Check the fields and try an example before relying on it.':
        'This filter matched three answers in this conversation. Check the rule before keeping it. No entries are copied.':
        'You’ve done similar work three times. This version matched two earlier answers. Check the example before keeping it.'}</p>}
      {offer.program.runtime==='records-1'&&<RecordPreview offer={offer} previous={blocked?undefined:previous}/>}
      <details>
        <summary>Example inputs and code</summary>
        <pre>{JSON.stringify(offer.example,null,2)}</pre>
        <pre>{offer.program.code}</pre>
      </details>
      <small>Example output · Unverified</small><p className="tool-output">{offer.text}</p>
      {daily&&offer.year?<small>The example ran twice. Keep for a year, or choose the short trial below. Removing the project or source message removes this tool and its entries.</small>:<small>The example ran twice. Check the result before relying on it. This project keeps data on this Mac until {new Date(offer.until).toLocaleString()} at the latest.</small>}
      {blocked&&<strong role="alert">{blocked}</strong>}
      {previous&&!blocked&&<small>Updates {previous.program.name}. {offer.program.runtime==='records-1'?'Keep the same fields to carry your entries forward.':'The new version starts with empty data.'} You can restore the previous version.</small>}
      {previous&&!previous.origin&&previous.program.runtime==='records-1'&&
        <strong>Existing copies in other projects keep their own layout and entries.</strong>}
      <div className="exec-buttons">
        {daily&&offer.year&&<button disabled={!!blocked} onClick={()=>act({kind:'keepYear',id:offer.id})}>Keep for one year</button>}
        <button disabled={!!blocked} onClick={()=>act({kind:'adopt',id:offer.id})}>{daily&&offer.year?'Try until '+new Date(offer.until).toLocaleDateString():'Keep this tool'}</button>
        <button onClick={()=>act({kind:'dismiss',id:offer.id})}>Dismiss tool</button>
      </div>
    </section>}
    {tools.map(({active,previous})=>active&&(!selected||selected===active.id)&&
      <section key={active.id} className="project-sheet" aria-label="Saved tool">
        {!selected&&<strong>{active.program.name}</strong>}
        {active.disabled?<div className="exec-status"><strong>Paused</strong>
          {active.restored&&active.program.runtime!=='records-1'?<div>
            <ToolForm key={active.id} active={active} act={act}/>
            {book.replay?.id===active.id&&<>
              <p className="tool-output">{book.replay.text}</p>
              <small>Matching results do not prove correctness. Check the answer before approving.</small>
              <button onClick={()=>act({kind:'toggle',id:active.id})}>Approve tested tool</button>
            </>}
          </div>:<button onClick={()=>act({kind:'toggle',id:active.id})}>{active.restored?'Review definition below, then approve this tool':'Resume tool'}</button>}</div>:
          active.program.runtime==='records-1'?
            <>
              <Records daily={daily} chat={book.chat} active={active} act={act} guest={guest} draft={draft}/>
              {!guest&&<RelatedTools active={active} book={book} act={act}/>}
            </>:
            <>
              {active.result&&<><small>Tool output · Cannot approve actions</small><p role="status" className="tool-output">{active.result.text}</p></>}
              <ToolForm key={active.id} active={active} act={act}/>
            </>}
        {active.origin&&<small>Copy · Removing or replacing the original also removes this copy and its entries.</small>}
        <small>{language(active.program.runtime)} · {active.runs} {active.runs===1?'run':'runs'} · Available until {new Date(active.until).toLocaleString()} at the latest</small>
        <details>
          <summary>Saved data and code</summary>
          <small>Version {active.edition??1}{active.ms!==undefined&&' · '+Math.ceil(active.ms)+' ms total processing time'}</small>
          {active.learnedFrom&&active.program.runtime!=='records-1'&&<small>Suggested after two matching earlier results in this project.</small>}
          <pre>{JSON.stringify(active.result?.state??{},null,2)}</pre>
          <pre>{active.program.code}</pre>
          <small>Only these inputs and this tool’s saved data are used. Removing a tool leaves the conversation in place.</small>
          {!active.origin&&active.program.runtime==='records-1'&&
            <strong>Deleting or replacing this tool also deletes its blank copies in other projects and their saved entries.</strong>}
          <div className="exec-buttons">
            {!active.disabled&&<button onClick={()=>act({kind:'toggle',id:active.id})}>Pause tool</button>}
            {previous&&!active.origin&&active.program.runtime==='records-1'&&<small>Restoring removes copies made from this version, including their entries.</small>}
            {previous&&<button onClick={()=>{if(!daily||confirm('Restore the earlier version? Copies made from this version can lose their records.'))act({kind:'undo',id:active.id})}}>Restore {previous.program.name}</button>}
            <button onClick={()=>{if(!daily||confirm('Remove this tool’s saved data and previous version?'))act({kind:'reset',id:active.id})}}>Clear data and previous version</button>
            <button className="sheet-forget" onClick={()=>{if(!daily||confirm('Delete all versions and records? This can remove dependent copies and their entries in other projects.'))act({kind:'forget',id:active.id})}}>Delete all versions and data</button>
          </div>
        </details>
      </section>)}
  </>
}
