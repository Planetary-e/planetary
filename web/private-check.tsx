import { ReviewContext } from './goal-memory.tsx'
import { clarifyNeed, warning, type Requirement } from '../src/requirement.ts'
import { useContext, useState, type ReactNode } from 'react'
import { compareNeed, type Rule } from '../src/feasibility.ts'

// Mount once per proposal or follow-up. Only the ability to submit crosses
// this boundary. No form serialization, local storage or model instructions.
type Props={names:string[],scope?:string,fromMail?:boolean,children:(ready:boolean)=>ReactNode}
export function PrivateCheck(props:Props){
  const memory=useContext(ReviewContext)
  return <Review key={memory?.version} {...props} rule={memory?.rule}/>
}
function Review({names,scope,children,rule,fromMail}:Props&{rule?:Requirement}){
  const [mode,choose]=useState<Rule|'manual'>(rule?.mode??'manual')
  const [need,describe]=useState(rule?.name??'')
  const [limit,setLimit]=useState(rule?.bound??'')
  const [facts,setFacts]=useState<string[]>([])
  const [checked,confirm]=useState(false)
  const numeric=mode==='min'||mode==='max'
  function reset(){
    confirm(false)
    setFacts([])
  }
  // Editing or reselecting a menu keeps the rule but invalidates its facts.
  const [previous,remember]=useState(scope)
  if(previous!==scope){
    remember(scope)
    reset()
  }
  const results=names.map((_,i)=>mode==='manual'?'fits':
    !need.trim()?'unknown':compareNeed(mode,facts[i]??'',limit))
  const ready=names.length>0&&results.every(r=>r==='fits')
  return <>
    {names.length>0&&<div>
      <h3>Check privately</h3>
      <p>Use what you know about each choice. If you’re unsure, leave it out or decline. Keep your reasons here.</p>
      {rule?<p><strong>{clarifyNeed(rule)}</strong> Verify each option yourself. Stop using the note above to switch to manual review.</p>:
      <label>How will you check?
        <select value={mode} onChange={e=>{reset();choose(e.target.value as typeof mode);describe('');setLimit('')}}>
          <option value="manual">Review on my own</option>
          <option value="need">I need something</option>
          <option value="avoid">I must avoid something</option>
          <option value="min">I have a minimum</option>
          <option value="max">I have a maximum</option>
        </select>
      </label>}
      {mode!=='manual'&&<>
        <p>Observations stay in this tab until you leave the step.</p>
        {!rule&&<>
        <label>Private requirement<input value={need} maxLength={96} autoComplete="off" spellCheck={false}
          placeholder={numeric?'e.g. total cost in euros':'e.g. step-free entry'}
          onChange={e=>{reset();describe(e.target.value)}}/></label>
        {numeric&&<><p>Use whole numbers in the same unit, up to seven digits.</p>
          <label>My limit<input inputMode="numeric" autoComplete="off" value={limit}
            onChange={e=>{reset();setLimit(e.target.value)}}/></label></>}
        </>}
        {names.map((name,i)=>{
          const value=facts[i]??''
          const alert=rule&&!fromMail?warning(rule,name):undefined
          const change=(v:string)=>{
            confirm(false)
            const next=[...facts]
            next[i]=v
            setFacts(next)
          }
          return <div key={i}>
            {alert&&<p role="status"><strong>Possible conflict</strong> · {alert} Check the facts before deciding.</p>}
            <label>Verified for {name}
              {numeric?<input inputMode="numeric" autoComplete="off" value={value} onChange={e=>change(e.target.value)}/>:
                <select value={value} onChange={e=>change(e.target.value)}>
                  <option value="">I don’t know</option>
                  <option value="present">Present</option>
                  <option value="absent">Absent</option>
                </select>}
            </label>
            <p role="status">{results[i]==='fits'?'Meets this requirement.':results[i]==='conflict'?
              'Conflicts with your requirement. Leave it out or decline.':'Unverified. Check the requirement and the evidence.'}</p>
          </div>
        })}
      </>}
      <label className="attest"><input type="checkbox" checked={checked} disabled={!ready}
        onChange={e=>confirm(e.target.checked)}/>I checked that every selected option works for me.</label>
    </div>}
    {children(ready&&checked)}
  </>
}
