import designs from '../../benchmarks/evolver-design-v2.json' with {type:'json'}
import { requireThat } from '../../src/policy.ts'
import type { Target } from '../../src/evolution-policy.ts'
import { bind, fingerprint, type Proposal } from './target-design.ts'
import { held } from './target-routing.ts'
import { planTest } from './target-planning.ts'

export function frozen(target:Target,records=designs){
  const found=records.filter(r=>r.target===target)
  requireThat(found.length===1)
  const record=found[0]
  const candidate=bind(target,record as Proposal)
  requireThat(candidate.id===record.id)
  return {...candidate,test:fingerprint([candidate.id,target==='routing'?held:planTest])}
}
export type Result={input:number,output:number,ms:number,answers:string[]}
export type Evidence={test:string,results:Result[]}
export function empty():Result{
  return {input:0,output:0,ms:0,answers:[]}
}
