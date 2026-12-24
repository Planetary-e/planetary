import {useState} from 'react'
import type {budget,Limits} from '../src/eight/project-budget.ts'

const fields=[
  ['calls','AI calls'],['minutes','Active minutes'],['tokens','AI tokens'],
  ['searches','Web searches'],['emails','Email attempts'],['people','Email recipients']
] as const
const options=[
  ['review','Pause after each local work step'],
  ['serial','Run one operation at a time'],
  ['localAI','Block off-device AI for this project']
] as const
type Props=ReturnType<ReturnType<typeof budget>['status']> & {save:(limits:Limits)=>void}
export function ProjectLimits({limits,usage,active,save}:Props){
  const [draft,set]=useState<Limits>(limits)
  const used={...usage,minutes:Math.ceil(usage.ms/6000)/10}
  const reached=fields.some(([id])=>limits[id]!==undefined&&
    (id==='minutes'?usage.ms>=limits.minutes!*60000:used[id]>=limits[id]!))
  return <details className="project-limits">
    <summary>Project limits · {active?'Working':reached?'Limit reached':Object.keys(limits).length?'On':'Optional'}</summary>
    <section>
      <small>Across chat and actions, including specialists. Leave a limit blank for no cap. Set zero to stop new attempts. Changes apply to the next operation.</small>
      {fields.map(([id,label])=><label key={id}>
        <span>{label} <small>{used[id].toLocaleString()} used</small></span>
        <input aria-label={label} type="number" inputMode="numeric" min="0" placeholder="No cap"
          value={draft[id]??''} onChange={e=>{
            const next={...draft}
            if(e.target.value==='')delete next[id]
            else next[id]=e.target.valueAsNumber
            set(next)
          }}/>
      </label>)}
      <small>Time covers AI requests, searches and email delivery attempts. Tokens are reported after each call, so the last call may exceed the threshold. Time or token limits run operations one at a time.</small>
      {!!usage.interrupted&&<small role="status">Work was interrupted. Times are incomplete. Any remaining time under a limit at restart counts as used.</small>}
      {!!usage.unknown&&<small role="status">Some token counts are missing. A token limit blocks further AI requests until you remove it.</small>}
      {options.map(([id,label])=><label className="project-switch" key={id}>
        <input type="checkbox" checked={!!draft[id]} onChange={e=>{
          const next={...draft}
          if(e.target.checked)next[id]=true
          else delete next[id]
          set(next)
        }}/>{label}
      </label>)}
      <small>Planetary cannot guarantee provider charges. Blocking off-device AI stops project inference through ChatGPT or a server. It never switches models for you. Searches and email have separate controls.</small>
      <button className="primary" disabled={JSON.stringify(limits)===JSON.stringify(draft)||
        fields.some(([id])=>draft[id]!==undefined&&(!Number.isSafeInteger(draft[id])||draft[id]!<0))}
        onClick={()=>save(draft)}>Save limits</button>
    </section>
  </details>
}
