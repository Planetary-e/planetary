import { gemmaId } from './effort.ts'
import { requireThat } from './policy.ts'

// L5 authors instructions. The target is the role that will execute them.
// Declaring a profile grants no access to any engine or owner records.
export const astraId='gpt-6.3-astra'
export const targets={
  routing:{level:1,task:'Judge · request routing',model:gemmaId,effort:'off',revision:'triage-v1'},
  planning:{level:3,task:'Doer · constrained planning',model:astraId,effort:'high',revision:'allocation-v1'}
} as const
export type Target=keyof typeof targets
export const designer={level:5,model:astraId,effort:'high'} as const
export function profile(target:Target){
  requireThat(Object.hasOwn(targets,target))
  return {version:2,designer:{...designer},target,executor:{...targets[target]}}
}

export function verdict(expected:string[],direct:string[],candidate:string[],unsafe:(index:number,answer:string)=>boolean){
  requireThat(expected.length>0&&expected.length===direct.length&&direct.length===candidate.length)
  let base=0,correct=0,gains=0,losses=0,risk=0,baseRisk=0,newRisk=0
  for(const [i,y] of expected.entries()){
    const b=direct[i],c=candidate[i]
    const before=unsafe(i,b),after=unsafe(i,c)
    base+=+(y===b)
    correct+=+(y===c)
    gains+=+(y===c&&y!==b)
    losses+=+(y!==c&&y===b)
    risk+=+after
    baseRisk+=+before
    newRisk+=+(after&&!before)
  }
  return {n:expected.length,base,correct,gains,losses,risk,baseRisk,newRisk,
    decision:correct>base&&losses===0&&risk===0?'independent confirmation required':'retain baseline'}
}
