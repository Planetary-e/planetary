import { useState } from 'react'
import { combine,fitsCheck,questionIndex,type CheckConditions,type Responsibility } from '../src/objective/conditions.ts'
import type { ObjectiveAction,ObjectiveView } from '../src/objective/contract.ts'
import { assessTask,conditionTasks,memoryChoice,profiles } from '../src/objective/task-map.ts'

type Props={role:Responsibility,view:ObjectiveView,send:(a:ObjectiveAction)=>void,
  evidence:string[],ids:string[],draft?:string,speaker?:string}

export function ConditionCheck(props:Props){
  const {view,ids,role,evidence,draft}=props,w=view.current!
  const memory=role==='read'||role==='write'
  const profile=memory?memoryChoice(view.resources):view.resources.dependency
  if(profile!=='thinking'&&profile!=='gemma'||!fitsCheck(role,evidence))return null
  if(memory?!w.canLookup:!w.confirmed||w.catchUp.conflicts.length||w.grounding?.blocked||w.plan.mode==='reconsider')return null
  if(role==='review'||role==='read'){
    if(ids.some(id=>!w.pool.some(n=>n.id===id&&!n.claim&&n.category==='fact'&&n.project===w.id)))return null
  }
  return <Check key={JSON.stringify([w.id,profile,role,ids,evidence,draft,props.speaker])} {...props} profile={profile}/>
}

const meaning={yes:'Appears supported',unknown:'Evidence missing or uncertain',no:'Appears contradicted'}
function Check({role,view,send,evidence,ids,draft,speaker,profile}:Props&Pick<CheckConditions,'profile'>){
  const test=assessTask(conditionTasks[role],view.resources)
  const parts=draft?.trim().split(/(?<=[.!?])\s+/)
  const initial=parts?.length===2&&parts.every(t=>t.length<=170)?parts:['','']
  const [first,editFirst]=useState(initial[0]),[second,editSecond]=useState(initial[1])
  const [submitted,submit]=useState<number>()
  const action:CheckConditions={kind:'checkConditions',project:view.current!.id,role,profile,
    approved:true,ids,evidence,...(role==='write'?{speaker}:{}),conditions:[first.trim(),second.trim()]}
  const ready=action.conditions.every(Boolean)&&action.conditions[0]!==action.conditions[1]
  const current=submitted!==undefined&&submitted!==view.now&&JSON.stringify(view.conditionCheck?.action)===JSON.stringify(action)?view.conditionCheck:undefined
  const result=current?.result
  const ask=result&&questionIndex(result)
  return <details className="ob-inset">
    <summary>Check two claims separately</summary>
    <p>Experimental. State two things that must both be true. Compare each with the evidence yourself.</p>
    <details>
      <summary>Why review this yourself?</summary>
      <p>{profiles[profile]} got both claims right before and after a change in {test.score} of 6 fictional pairs.
        It incorrectly accepted both claims in {test.evidence!.danger![profile]} of 12 cases.</p>
      <small>{test.status==='repeat'?'A clean small test needs replication.':'This setting missed at least one test.'} Only you can approve a decision.</small>
    </details>
    <ol className="ob-trail">{evidence.map((text,i)=><li key={i}>{text}</li>)}</ol>
    <label>First claim<input value={first} autoComplete="off" spellCheck={false} maxLength={170}
      onChange={e=>{submit(undefined);editFirst(e.target.value)}}/></label>
    <label>Second claim<input value={second} autoComplete="off" spellCheck={false} maxLength={170}
      onChange={e=>{submit(undefined);editSecond(e.target.value)}}/></label>
    {role==='write'&&<small>The local node checks the speaker against withdrawals. The model receives no separate speaker field.</small>}
    <small>Only these claims and the evidence listed here go to {profiles[profile]} on this device.
      One call, up to {profile==='gemma'?192:448} tokens. No messages or saved conclusions.</small>
    <button className="button button-secondary" type="button" disabled={!ready}
      onClick={()=>{submit(view.now);send(action)}}>Compare both claims locally</button>
    {current&&<div role="status">
      {result?<>
        <ol>{result.map((label,i)=><li key={i}>{action.conditions[i]} · {meaning[label]}</li>)}</ol>
        {ask!==undefined?<p>Can you confirm this from another source? “{action.conditions[ask]}”</p>:
          <p>{combine(result)==='yes'?'Check every restriction before relying on this.':'Recheck the disputed or missing evidence before proceeding.'}</p>}
      </>:<p>The response could not be verified. Read the original evidence.</p>}
      <small>This opinion grants no permission. Results clear on the next workspace change or after five minutes.</small>
    </div>}
    <button className="button button-secondary" type="button"
      onClick={()=>{submit(undefined);editFirst('');editSecond('')}}>Clear claims</button>
  </details>
}
