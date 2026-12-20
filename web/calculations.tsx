import { useState } from 'react'
import { calculations,formula,operations,type Operation } from '../src/tools/calculations.ts'
import type { Command,Response } from '../src/tools/library.ts'

export function Calculations({send,answer}:{
  send:(command:Command)=>void,answer:Response['calculation']
}){
  const [op,select]=useState<Operation>('A')
  const [inputs,edit]=useState<string[]>(()=>calculations.A.sample.map(String))
  const [dirty,setDirty]=useState(true)
  const spec=calculations[op]
  const current=!dirty&&answer?.operation===op&&inputs.every((v,i)=>v!==''&&Number(v)===answer.values[i])
  return <details>
    <summary>Everyday calculations</summary>
    <p>Try a fictional example or change the numbers. This runs once on this device. Nothing is saved or sent to a model.</p>
    <form onSubmit={e=>{
      e.preventDefault()
      setDirty(false)
      send({op:'calculate',operation:op,values:inputs.map(Number)})
    }}>
      <label>What do you need to calculate?
        <select value={op} onChange={e=>{
          const next=e.target.value as Operation
          select(next)
          edit(calculations[next].sample.map(String))
          setDirty(true)
        }}>
          {operations.map(k=><option key={k} value={k}>{calculations[k].name}</option>)}
        </select>
      </label>
      <p>{spec.note}</p>
      <div className="fo-fields">
        {spec.fields.map((field,i)=><label key={field}>{field}
          <input required type="number" step={1} min={(op==='B'&&i===0)||(op==='D'&&i===3)?1:0}
            max={op==='A'?1440:100000} value={inputs[i]} onChange={e=>{
              edit(inputs.map((x,j)=>j===i?e.target.value:x))
              setDirty(true)
            }}/>
        </label>)}
      </div>
      <button className="button button-primary">Calculate once</button>
    </form>
    {current&&<p role="status"><strong>{answer.result} {spec.unit}</strong> · checked locally</p>}
    <details>
      <summary>Where did this calculator come from?</summary>
      <p>Astra identified this recurring calculation in four invented examples. Planetary checked the formula on 128 other inputs and checks your answer independently each time. You choose the calculation.</p>
      <p>Formula in stack order. The inputs above are a, b, c and d. Each operator uses the previous two values. The division operator rounds up.</p>
      <code style={{overflowWrap:'anywhere'}}>{formula(op)}</code>
    </details>
  </details>
}
