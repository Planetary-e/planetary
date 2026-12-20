import { createHash } from 'node:crypto'
import { requireThat } from '../../src/policy.ts'
import { actions, cases } from '../../src/evolver.ts'
import { batch, development } from './cross.ts'
import { blocks } from './cross-cases.ts'
import methods from '../../benchmarks/cross-methods-v1.json' with {type:'json'}

// Fixed order of procedures within the rotation. Both executors receive
// exactly the same task. Neither sees the identity of the inventor.
export const procedures=['',methods.gemma[0].value,methods.astra[0].value,methods.gemma[1].value,methods.astra[1].value]
export function schedule(){
  requireThat(methods.gemma.length===2&&methods.astra.length===2)
  requireThat(blocks.length===4&&new Set(procedures).size===5)
  const rows=blocks.flatMap(b=>cases(b,12))
  requireThat(actions.every(y=>rows.filter(r=>r.expected===y).length===12))
  requireThat(new Set([...development,...rows].map(r=>r.change)).size===60)
  return blocks.flatMap((rows,block)=>procedures.map((_,position)=>{
    const arm=(position+block)%procedures.length
    const task=batch(rows,procedures[arm])
    const digest=createHash('sha256').update(JSON.stringify([task,rows.map(r=>r.expected)])).digest('hex')
    return {block,arm,task,digest}
  }))
}
