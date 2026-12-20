import { warning } from '../src/requirement.ts'
import { ReviewContext } from './goal-memory.tsx'
import { PrivateCheck } from './private-check.tsx'
import { useContext, useState } from 'react'
import type { Proposal } from '../src/proposal.ts'
import { Action, Card, Disclosure, type Perform } from './shared.tsx'

export function ProposalForm({perform,proposal,draft,canKeep}:{canKeep?:boolean,perform:Perform,proposal?:Proposal,draft?:[string,(v:string)=>void]}){
  const rule=useContext(ReviewContext)?.rule
  const own=useState('')
  const [goal,setGoal]=draft??own
  const [labels,setLabels]=useState(['',''])
  const [alternative,setAlternative]=useState('')
  const [result,notify]=useState(false)
  const [keep,allowCopy]=useState(false)
  const [picked,setPicked]=useState('')
  const choices=proposal?.labels??labels.map(s=>s.trim())
  const options=[...'ABCD'].filter(id=>picked.includes(id)).join('')
  const names=choices.filter(Boolean).map(s=>s.normalize('NFC').toLowerCase().replace(/\s+/gu,' '))
  const packed=JSON.stringify([goal.trim(),...choices].map(s=>s.normalize('NFC')))
  const problem=proposal?undefined:new Set(names).size!==names.length?'Give every alternative a different name.':
    new TextEncoder().encode(JSON.stringify(packed)).length>242?'Shorten the goal or alternatives to fit one private message.':undefined
  const ready=!!options && !problem && (proposal || (goal.trim() && choices.every(Boolean)))
  function edit(next:string[]){
    setLabels(next)
    setPicked('')
  }
  return <Card title={proposal?'Which alternatives do you support?':'What would you like to decide together?'}>
    {!proposal&&<>
      <label>Shared goal<input value={goal} maxLength={96} autoComplete="off"
        onChange={e=>{setGoal(e.target.value);setPicked('')}}/></label>
      <p>Write two to four short alternatives. Use fictional information you can show both people.</p>
      {labels.map((value,i)=><label key={i}>Alternative {'ABCD'[i]}
        <input value={value} autoComplete="off" maxLength={64}
          onChange={e=>edit(labels.map((s,k)=>k===i?e.target.value:s))}/></label>)}
      <div className="actions">
        {labels.length<4&&<Action secondary onClick={()=>edit([...labels,''])}>Add alternative</Action>}
        {labels.length>2&&<Action secondary onClick={()=>edit(labels.slice(0,-1))}>Remove last alternative</Action>}
      </div>
      {problem&&<p role="alert">{problem}</p>}
      <h3>Which would work for you?</h3>
    </>}
    {choices.map((name,i)=>{
      const id='ABCD'[i]
      const alert=rule&&!options.includes(id)&&warning(rule,name)
      return <div key={id}><label className="attest"><input type="checkbox" disabled={!name} checked={picked.includes(id)}
        onChange={e=>{allowCopy(false);setPicked(e.target.checked?picked+id:picked.replace(id,''))}}/>{id} · {name||'Enter a name above'}</label>
        {alert&&<p role="status">Possible conflict for {id} · {alert}</p>}
      </div>
    })}
    {proposal?<Disclosure title="To Alex only">
      <p>Send your selected letters and permission to return just the chosen letter. Sam will not see your list.</p>
    </Disclosure>:<Disclosure title="Your checks stay here">
      <p>Nothing leaves your node when you save. You’ll review the goal and options separately before sending them to Lee and Sam.</p>
    </Disclosure>}
    {proposal&&<label className="attest"><input type="checkbox" checked={result} onChange={e=>notify(e.target.checked)}/>
      Let Alex email Sam the chosen letter once if Sam asks. Your list stays private.</label>}
    {proposal&&canKeep&&<label className="attest"><input type="checkbox" checked={keep} onChange={e=>allowCopy(e.target.checked)}/>
      Let Alex keep only the chosen option offline in this project for up to 24 hours from confirmation, even after closure. No AI or export. Withdraw before confirmation. A saved copy cannot be recalled remotely.</label>}
    <PrivateCheck scope={JSON.stringify([goal,choices,options])}
      names={[...options].map(id=>choices['ABCD'.indexOf(id)])}>
      {checked=><div className="actions">
      <Action disabled={!ready||!checked} onClick={()=>perform(proposal?{action:'contribute',options,checked:true,...(keep&&canKeep&&{keep:true}),...(result&&{result:true})}:
        {action:'propose',goal:goal.trim(),labels:choices,options,checked:true})}>{proposal?'Send my choices':'Save privately'}</Action>
      {proposal&&<Action secondary disabled={!ready||!checked||keep} onClick={()=>perform({action:'allowRevision',options,checked:true,...(result&&{result:true})})}>Send choices and allow one revision</Action>}
      </div>}
    </PrivateCheck>
    {proposal&&<Action secondary onClick={()=>perform({action:'declineWork'})}>Decline task</Action>}
    {proposal&&<>
      <p>Allowing a revision lets Alex ask you once about a different alternative. You can still decline.</p>
      <h3>Suggest something else</h3>
      <label>New alternative<input value={alternative} maxLength={64} autoComplete="off" onChange={e=>setAlternative(e.target.value)}/></label>
      <p>Send just this name instead of the checked choices. Alex can ask you once for approval and share the name with Sam. You decide again before it goes to Sam.</p>
      <Action secondary disabled={!alternative.trim()} onClick={()=>perform({action:'suggestAlternative',label:alternative.trim()})}>Suggest alternative</Action>
    </>}
  </Card>
}

export function ChoiceList({proposal}:{proposal:Proposal}){
  return <Card title={proposal.goal}>
    <ol type="A">{proposal.labels.map(label=><li key={label}>{label}</li>)}</ol>
    <p>Only one alternative supported by everyone can be shared. A tie stays open.</p>
  </Card>
}
