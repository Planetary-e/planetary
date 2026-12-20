import { CalculatorAdvice,type AdvicePanel } from './calculator-advice.tsx'
import { useState } from 'react'
import { calculations,formula,operations,questions,type Operation } from '../src/tools/calculations.ts'
import type { Command,Response } from '../src/tools/library.ts'

const results:Record<Operation,string>={
  A:'Minutes when two schedules overlap',
  B:'Whole euros each person needs to contribute',
  C:'Total time for setup, two tasks and finishing',
  D:'Extra sheets for the remaining pages',
  E:'Seconds of audio after trimming and repeating',
  F:'Litres of rainwater that spill over'
}
const guidance:Record<Operation,{check:string,reason:string}>={
  A:{check:'Check the date on each schedule. Both intervals must start and end on the same calendar day.',
    reason:'This calculator cannot distinguish times on different days.'},
  B:{check:'Check that each person gets one identical item and agrees to split the full cost equally.',
    reason:'An equal share could overcharge someone if items or shares differ.'},
  C:{check:'Check that the two tasks start together and that the final step waits for both.',
    reason:'The longer task alone cannot tell you when staggered work ends.'},
  D:{check:'Check which printed pages are still usable. Count only those pages toward the total.',
    reason:'Subtracting unusable pages would leave you short of paper.'},
  E:{check:'Check whether the cuts apply to the original recording or to the finished loop.',
    reason:'Trimming the combined track can give a different length from trimming every play.'},
  F:{check:'Check the inlet, outlet and drain during collection. Only the collected rain should change the water level.',
    reason:'Other water entering or leaving the tank changes the overflow.'}
}
const secondary='button button-secondary'

// The guide can open a blank form. It never receives the dispatcher or the numbers.
function Guide({open,cancel,initial}:{initial?:Operation,open:(op:Operation)=>void,cancel:()=>void}){
  const [goal,choose]=useState<Operation|undefined>(initial)
  const [answer,respond]=useState<'no'|'unsure'>()
  return <>
    {!goal?<>
      <p>Which result would help? Choosing here stays on this device.</p>
      <div className="fo-fields">
        {operations.map(k=><button type="button" className={secondary} key={k}
          onClick={()=>choose(k)}>{results[k]}</button>)}
      </div>
    </>:<>
      <p><strong>{calculations[goal].name}</strong> · {calculations[goal].note}</p>
      {answer?<>
        <p role="status">{answer==='no'?guidance[goal].reason:guidance[goal].check}</p>
        <p>Your current numbers are unchanged.</p>
        <button type="button" className={secondary} onClick={()=>respond(undefined)}>Review my answer</button>
      </>:<>
        <p role="status">{questions[goal]}</p>
        <p>Opening a blank form replaces the numbers in your current form.</p>
        <button type="button" className="button button-primary" onClick={()=>open(goal)}>Yes, open blank form</button>
        <button type="button" className={secondary} onClick={()=>respond('no')}>No, stop here</button>
        <button type="button" className={secondary} onClick={()=>respond('unsure')}>I’m not sure</button>
      </>}
      <button type="button" className={secondary} onClick={()=>{choose(undefined);respond(undefined)}}>Choose another result</button>
    </>}
    <button type="button" className={secondary} onClick={cancel}>Cancel guide</button>
  </>
}

export function Calculations({send,answer,panel}:{
  panel:AdvicePanel
  send:(command:Command)=>void,answer:Response['calculation']
}){
  const [op,select]=useState<Operation>('A')
  const [inputs,edit]=useState<string[]>(()=>calculations.A.sample.map(String))
  const [dirty,setDirty]=useState(true)
  const [guiding,guide]=useState<boolean|Operation>(false)
  const [totalRain,setTotalRain]=useState(false)
  function show(next:Operation,example:boolean){
    select(next)
    setTotalRain(false)
    edit(calculations[next].sample.map(n=>example?String(n):''))
    setDirty(true)
    guide(false)
  }
  const spec=calculations[op]
  const current=!dirty&&answer?.operation===op&&inputs.every((v,i)=>v!==''&&Number(v)===answer.values[i])
  const ready=inputs.every(v=>v!=='')
  return <details onToggle={e=>{if(!e.currentTarget.open)guide(false)}}>
    <summary>Everyday calculations</summary>
    {guiding?<Guide initial={typeof guiding==='string'?guiding:undefined} open={next=>show(next,false)} cancel={()=>guide(false)}/>:<>
      <p>Try a fictional example or enter your numbers. Calculations run locally. The form never sends these numbers to a model.</p>
      <button type="button" className={secondary} onClick={()=>guide(true)}>Help me choose</button>
      <CalculatorAdvice panel={panel} review={guide}/>
      <form onSubmit={e=>{
        e.preventDefault()
        if(!ready)return
        setDirty(false)
        send({op:'calculate',operation:op,values:inputs.map(Number)})
      }}>
        <label>What do you need to calculate?
          <select value={op} onChange={e=>show(e.target.value as Operation,true)}>
            {operations.map(k=><option key={k} value={k}>{calculations[k].name}</option>)}
          </select>
        </label>
        <p>{spec.note}</p>
        {op==='F'&&<label>
          <input type="checkbox" checked={totalRain} onChange={e=>{
            const total=e.target.checked
            setTotalRain(total)
            edit(['',total?'1':'',...inputs.slice(2)])
            setDirty(true)
          }}/> I know the total litres collected
        </label>}
        {totalRain&&<p>Enter the catch directly. The formula uses total litres × 1 in place of area × litres per square metre.</p>}
        <div className="fo-fields">
          {spec.fields.map((field,i)=>totalRain&&i===1?null:<label key={field}>{totalRain&&i===0?'Total litres collected':field}
            <input required type="number" step={1} min={(op==='B'&&i===0)||(op==='D'&&i===3)?1:0}
              max={op==='A'?1440:100000} value={inputs[i]} onChange={e=>{
                edit(inputs.map((x,j)=>j===i?e.target.value:x))
                setDirty(true)
              }}/>
          </label>)}
        </div>
        <button disabled={!ready} className="button button-primary">Calculate once</button>
      </form>
      {current&&<p role="status"><strong>{answer.result} {spec.unit}</strong> · checked locally</p>}
      <details>
        <summary>Where did this calculator come from?</summary>
        <p>Astra identified this recurring calculation in four invented examples. Planetary checked the formula on 128 other inputs and checks your answer independently each time. You choose the calculation.</p>
        <p>Formula in stack order. The inputs above are a, b, c and d. Each operator uses the previous two values. The division operator rounds up.</p>
        <code style={{overflowWrap:'anywhere'}}>{formula(op)}</code>
      </details>
    </>}
  </details>
}
