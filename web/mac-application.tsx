import {computer} from './desktop.ts'
import {screen,startInput,type Field} from '../src/tools/application.ts'
import type {Inputs} from '../src/tools/software.ts'
import type {Instance,SoftwareAction} from '../src/eight/software.ts'
import {ComputedResult} from './mac-records.tsx'

function Input({field:f}:{field:Field}){
  if(f.options)return <select name={f.key} required defaultValue=""><option value="" disabled>Choose…</option>
    {f.options.map(item=><option key={item}>{item}</option>)}</select>
  if(typeof f.example==='boolean')return <input type="checkbox" name={f.key}/>
  return <input name={f.key} required type={typeof f.example==='number'?'number':'text'}
    step={typeof f.example==='number'?'any':undefined} maxLength={500} placeholder={String(f.example)}/>
}

export function Application({active,act,daily}:{active:Instance,act:(a:SoftwareAction)=>void,daily?:boolean}){
  const {id,result}=active
  if(!result)return <button onClick={()=>act({kind:'run',id,input:startInput})}>Open app</button>
  const view=screen(result.state)
  return <>
    <strong>{view.title}</strong>
    <p role="status" className="tool-output">{result.text}</p>
    {result.state.planetaryView!==undefined&&<ComputedResult value={result.state.planetaryView}/>}
    <small>App controls · Changes stay inside this app. Never enter passwords or codes.</small>
    {view.actions.map(a=><form key={a.id+':'+active.runs} autoComplete="off" onSubmit={event=>{
      event.preventDefault()
      const data=new FormData(event.currentTarget)
      const values:Inputs={}
      for(const field of a.fields){
        const raw=data.get(field.key)
        values[field.key]=typeof field.example==='number'?Number(raw):typeof field.example==='boolean'?data.has(field.key):String(raw)
      }
      act({kind:'run',id,input:{action:a.id,values:JSON.stringify(values)}})
    }}>
      {a.fields.map(f=><label key={f.key}>{f.label}<Input field={f}/></label>)}
      <button type="submit">{a.label}</button>
    </form>)}
    {!daily&&!active.origin&&<details>
      <summary>Run separately on this {computer}</summary>
      <p>Start a blank copy in your browser. Review the code for private details first. Saved entries stay here.</p>
      <p>The copy continues after you quit or delete the original. Stop it in the browser. It expires in at most one hour and discards all entries. No AI or outside connections.</p>
      <button onClick={()=>act({kind:'launchApp',id,timed:false})}>Start blank copy</button>
      {view.timed&&<button onClick={()=>act({kind:'launchApp',id,timed:true})}>Start and update every minute</button>}
      <details>
        <summary>Use on another computer</summary>
        <p>Inspect every line first. This file contains unencrypted code, including any names or private details written into it. No saved entries or access rights. Exported copies cannot be recalled.</p>
        <pre>{active.program.code}</pre>
        <button onClick={()=>act({kind:'exportApp',id})}>Save code for independent review</button>
      </details>
    </details>}
  </>
}
