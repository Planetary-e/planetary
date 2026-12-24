import {useRef,useState} from 'react'
import type {SoftwareBook,SoftwareAction} from '../src/eight/software.ts'
import type {Inputs} from '../src/tools/software.ts'

function language(runtime:string){
  return runtime==='monty-1'?'Python · Monty':runtime==='quickjs-1'?'JavaScript · QuickJS':'Unavailable runtime'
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
    act({kind:'run',id:active.id,input})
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
    <small>Runs on this Mac without AI. The tool can save data from these inputs in this project.</small>
    <button type="submit" disabled={loading}>Run and save locally</button>
  </form>
}

export function SoftwarePanel({book,act}:{book:SoftwareBook,act:(action:SoftwareAction)=>void}){
  const {offer,active,previous}=book
  return <>
    {offer&&<section className="project-sheet" aria-label="Proposed tool">
      <small>New tool · Preview · {language(offer.program.runtime)}</small>
      <strong>{offer.program.name}</strong>
      {offer.learnedFrom&&<p>You’ve done similar work three times. This version matched two earlier answers. Check the example before keeping it.</p>}
      <details>
        <summary>Example inputs and code</summary>
        <pre>{JSON.stringify(offer.example,null,2)}</pre>
        <pre>{offer.program.code}</pre>
      </details>
      <small>Example output · Unverified</small><p className="tool-output">{offer.text}</p>
      <small>The example ran twice. Check the result before relying on it. Start empty and save changes in this project on this Mac until {new Date(offer.until).toLocaleDateString()} at the latest.</small>
      {active&&<small>Replaces {active.program.name}. You can restore that version.</small>}
      <div className="exec-buttons">
        <button onClick={()=>act({kind:'adopt',id:offer.id})}>Keep this tool</button>
        <button onClick={()=>act({kind:'dismiss',id:offer.id})}>Dismiss tool</button>
      </div>
    </section>}
    {active&&<section className="project-sheet" aria-label="Saved tool">
      <strong>{active.program.name}</strong>
      <small>{language(active.program.runtime)} · {active.runs} runs · Available until {new Date(active.until).toLocaleString()} at the latest</small>
      {active.result&&<><small>Tool output · Cannot approve actions</small><p role="status" className="tool-output">{active.result.text}</p></>}
      <ToolForm key={active.id} active={active} act={act}/>
      <details>
        <summary>Saved data and code</summary>
        {active.learnedFrom&&<small>Suggested after two matching earlier results in this project.</small>}
        <pre>{JSON.stringify(active.result?.state??{},null,2)}</pre>
        <pre>{active.program.code}</pre>
        <small>Only these inputs and this tool’s saved data are used. Removing a tool leaves the conversation in place.</small>
        <div className="exec-buttons">
          <button onClick={()=>act({kind:'undo',id:active.id})}>{previous?'Restore '+previous.program.name:'Disable this tool'}</button>
          <button onClick={()=>act({kind:'reset',id:active.id})}>Clear data and previous version</button>
          <button className="sheet-forget" onClick={()=>act({kind:'forget',id:active.id})}>Delete all versions and data</button>
        </div>
      </details>
    </section>}
  </>
}
