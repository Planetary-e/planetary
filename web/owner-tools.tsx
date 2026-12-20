import type { AdvicePanel } from './calculator-advice.tsx'
import { Calculations } from './calculations.tsx'
import { useState } from 'react'
import { describe,goals,type Goal,type Cell,type Plan } from '../src/tools/contract.ts'
import type { Command,Response } from '../src/tools/library.ts'

const secondary='button button-secondary'
const activities=['Welcome','Robotics','Repair','Design']
const sample:Plan={budget:100,rows:[
  [[25,40],[15,20],null,[18,12]],[[15,11],[35,22],[22,31],[40,28]],
  [[20,25],null,[10,26],[25,10]],[[25,12],[30,35],[35,18],[15,8]]
]}

export function OwnerTools({data,now,send,save,panel}:{
  panel:AdvicePanel
  data:Response,now:number,send:(operation:Command)=>void,save:(name:string,value:string)=>void
}){
  const [goal,choose]=useState<Goal>('reach')
  const [plan,change]=useState<Plan>(sample)
  const [reserve,setReserve]=useState(10)
  const [installed,select]=useState(false)
  const [ai,delegate]=useState(false)
  const [problem,warn]=useState('')
  const {preview,library:{slots,pending,learning}}=data
  const lesson=learning&&now<learning.until?learning:undefined
  const item=slots[goal]
  const request={goal,plan,reserve}
  const engine=installed&&item?.active?'installed':'builtin'
  const result=preview&&JSON.stringify(preview.request)===JSON.stringify(request)?preview:undefined
  function cell(i:number,j:number,value:Cell){
    const next=structuredClone(plan)
    next.rows[i][j]=value
    change(next)
  }
  return <section className="card">
    <h2>My tools</h2>
    {panel.personal&&!panel.personal.stopped&&panel.personal.since<=now&&now<panel.personal.until&&<div>
      <p>Private learning is on for calculator advice. Review it under Everyday calculations → Ask Gemma which calculator fits.</p>
      <button type="button" className={secondary} onClick={()=>panel.submit({kind:'stopPersonalAdvice'})}>Turn off calculator learning</button>
    </div>}
    <Calculations panel={panel} send={send} answer={data.calculation}/>
    <p>Assign four volunteer teams to simultaneous activities. Compare total attendance with a plan that protects the smallest group.</p>
    <details>
      <summary>Plan a workshop</summary>
      <small>Fictional practice. This calculator uses its own spending limit. One team per activity. Nothing is booked, sent or added to your project. Reload to reset the numbers.</small>
      <form onSubmit={e=>{e.preventDefault();send({op:'run',request,engine,judge:ai?'gemma':'owner',recipe:false})}}>
        <label>What matters most?
          <select value={goal} onChange={e=>{choose(e.target.value as Goal);select(false)}}>
            {goals.map(g=><option key={g} value={g}>{describe(g)}</option>)}
          </select>
        </label>
        <div className="fo-fields">
          <label>Workshop spending limit (€)<input type="number" required min={0} max={100000} value={plan.budget} onChange={e=>change({...plan,budget:+e.target.value})}/></label>
          <label>Keep aside (€)<input type="number" required min={0} max={plan.budget} value={reserve} onChange={e=>setReserve(+e.target.value)}/></label>
        </div>
        <details><summary>Edit availability and estimates</summary>
          {activities.map((name,i)=><details key={name}><summary>{name}</summary>
            {plan.rows[i].map((v,j)=>{
              const team='Team '+'ABCD'[j]
              return <div key={j} className="fo-row">
                <label><input type="checkbox" checked={!!v} onChange={e=>cell(i,j,e.target.checked?[0,0]:null)}/>{team} available</label>
                {v&&<div className="fo-fields">{['Cost (€)','People'].map((title,k)=>
                  <label key={k}>{title}<input type="number" aria-label={name+' '+team+' '+title}
                    min={0} max={100000} required value={v[k]} onChange={e=>cell(i,j,k?[v[0],+e.target.value]:[+e.target.value,v[1]])}/></label>)}</div>}
              </div>
            })}
          </details>)}
        </details>
        {item?.active&&<label><input type="checkbox" checked={installed} onChange={e=>select(e.target.checked)}/>Use installed tool v{item.revision} with independent verification</label>}
        <label><input type="checkbox" checked={ai} onChange={e=>delegate(e.target.checked)}/>Ask Gemma to choose the calculator</label>
        <small>{ai?'One offline call with only your chosen objective. A disagreement stops the calculation.':'No AI needed. Lower cost breaks ties, then alphabetical team order.'}</small>
        <button className="button button-primary">Calculate assignments</button>
      </form>
      {item?.failed&&<p role="alert">This calculator disagreed with the independent check and has been disabled. No result was used. You can remove it or run the built-in calculator separately.</p>}
      {result&&<div role="status" className="fo-row">
        {result.answer.choice==='X'?<p>No complete assignment fits.</p>:<>
          <strong>{result.answer.people} places · €{result.answer.cost} total</strong>
          <p>Smallest group · {result.answer.minimum} people</p>
          <ul>{[...result.answer.choice].map((c,i)=><li key={i}>{activities[i]} · Team {c}</li>)}</ul>
        </>}
        <small>Last calculation · {result.engine}</small>
      </div>}
      {lesson?<div>
        {lesson.recipe?<><p>Saved routine · keep €{lesson.recipe.reserve} aside, then {describe(lesson.recipe.goal).toLowerCase()}. Verified on {lesson.recipe.checks} fictional plans.</p>
          <button className={secondary} disabled={lesson.recipe.reserve>plan.budget} onClick={()=>{
            const saved=lesson.recipe!
            setReserve(saved.reserve);choose(saved.goal);select(false);delegate(false)
            send({op:'run',engine:'builtin',judge:'owner',recipe:true,request:{goal:saved.goal,plan,reserve:saved.reserve}})
          }}>Run my routine once</button></>:<p>Looking for a repeated reserve and goal across three different workshop plans.</p>}
        <small>Routine learning expires {new Date(lesson.until).toLocaleString()}</small>
        <button className={secondary} onClick={()=>send({op:'forget'})}>Forget routine and stop learning</button>
      </div>:<details><summary>Learn a private routine</summary>
        <p>For 24 hours, remember a positive reserve, objective and fingerprints of up to two sets of estimates on this device. Repeat these choices on three different feasible plans to create a shortcut. Nothing runs automatically.</p>
        <button className={secondary} onClick={()=>send({op:'learn'})}>Learn for 24 hours</button>
      </details>}
    </details>
    <details>
      <summary>Manage and exchange calculators</summary>
      <p>Inspect a program designed by Astra on fictional examples, or open a file from someone you trust. Installation is always separate.</p>
      {goals.map(g=>{
        const tool=slots[g]
        const name=g==='reach'?'Total attendance':'Smallest group'
        if(!tool)return <button key={g} className={secondary} onClick={()=>send({op:'inspect',goal:g})}>Inspect · {name}</button>
        const action=(op:'optimize'|'restore'|'retire'|'share'|'remove')=>send({op,goal:g,id:tool.id})
        return <details key={g}><summary>{name} · {tool.active?'v'+tool.revision:'Retired'}</summary>
          <p>{tool.source==='import'?'Imported · author unverified':'Astra · synthetic study'} · {tool.checks} checks passed</p>
          <small style={{overflowWrap:"anywhere"}}>{tool.id}</small>
          <code style={{overflowWrap:"anywhere"}}>{JSON.stringify(tool.program)}</code>
          {tool.active&&tool.revision===1&&<button className={secondary} onClick={()=>action('optimize')}>Test and use fewer operations</button>}
          {tool.revision===2&&<p>Interpreter operations · {tool.work} → {tool.optimized}. No speed guarantee.</p>}
          {tool.failed&&<p>Failed a live check. Remove this version before inspecting a replacement.</p>}
          {!tool.failed&&(!tool.active||tool.revision===2)&&<button className={secondary} onClick={()=>action('restore')}>Restore version 1</button>}
          {tool.active&&<>
            <button className={secondary} onClick={()=>action('retire')}>Retire calculator</button>
            <p>Prepare a copy of the formula only. Your numbers, routine, permissions and usage stay here. Others control copies they receive.</p>
            <button className={secondary} onClick={()=>action('share')}>Prepare a copy</button>
            {data.file&&JSON.parse(data.file).id===tool.id&&<button className={secondary} onClick={()=>save('planetary-'+g+'.json',data.file!)}>Download calculator</button>}
          </>}
          <button className={secondary} onClick={()=>action('remove')}>Remove calculator</button>
        </details>
      })}
      <label>Inspect a calculator file<input type="file" accept=".json" onChange={async e=>{
        const f=e.target.files?.[0];e.target.value=''
        if(!f)return
        if(f.size>1536){warn('File too large.');return}
        try{const file=await f.text();warn('');send({op:'import',file})}catch{warn('Unreadable file.')}
      }}/></label>
      {problem&&<p role="alert">{problem}</p>}
      {pending&&<div className="fo-row"><strong>{describe(pending.program.goal)}</strong>
        <p>{pending.source==='import'?'Author unverified. Confirm the fingerprint separately.':'Generated by Astra.'} {pending.checks} local checks passed. Each use is checked again.</p>
        <small style={{overflowWrap:"anywhere"}}>{pending.id}</small>
        <code style={{overflowWrap:"anywhere"}}>{JSON.stringify(pending.program)}</code>
        <small>Installation stores the calculator privately until removed. It cannot run without a request.</small>
        {!slots[pending.program.goal]&&<button className={secondary} onClick={()=>send({op:'install',id:pending.id})}>Install privately</button>}
        <button className={secondary} onClick={()=>send({op:'discard',id:pending.id})}>Discard proposal</button>
      </div>}
    </details>
  </section>
}
