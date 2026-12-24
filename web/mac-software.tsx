import type {SoftwareBook,SoftwareAction} from '../src/eight/software.ts'
import type {Inputs} from '../src/tools/software.ts'

export function SoftwarePanel({book,act}:{book:SoftwareBook,act:(action:SoftwareAction)=>void}){
  const {offer,active,previous}=book
  return <>
    {offer&&<section className="project-sheet" aria-label="Proposed tool">
      <small>New tool · Preview</small>
      <strong>{offer.program.name}</strong>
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
      <small>On this Mac · {active.runs} runs · Available until {new Date(active.until).toLocaleString()} at the latest</small>
      {active.result&&<><small>Tool output · Cannot approve actions</small><p role="status" className="tool-output">{active.result.text}</p></>}
      <form className="sheet-entry" onSubmit={event=>{
        event.preventDefault()
        const data=new FormData(event.currentTarget)
        const input:Inputs={}
        for(const [key,type] of Object.entries(active.program.fields)){
          const value=data.get(key)
          input[key]=type==='number'?Number(value):type==='boolean'?value==='on':String(value)
        }
        act({kind:'run',id:active.id,input})
      }}>
        {Object.entries(active.program.fields).map(([key,type])=><label key={key}>
          {key.replace(/_/g,' ').replace(/([a-z])([A-Z])/g,'$1 $2')}
          {type==='string'?<textarea name={key} rows={2} maxLength={8192}/>:type==='boolean'?
            <input name={key} type="checkbox"/>:<input name={key} type="number" step="any" required/>}
        </label>)}
        <button type="submit">Run and save locally</button>
      </form>
      <details>
        <summary>Saved data and code</summary>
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
