import { bounded, cases } from '../../src/evolver.ts'
import { requireThat } from '../../src/policy.ts'
import proposal from '../../benchmarks/evolver-propose-v1.json' with {type:'json'}

export function checkDesign(data:typeof proposal.content){
  const {methods,tool,diagnosis,hypothesis}=data
  requireThat(methods.length===2&&methods[0].procedure!==methods[1].procedure)
  for(const m of methods){
    bounded(m.name,100)
    bounded(m.prediction,500)
    bounded(m.procedure,1150)
  }
  for(const field of [diagnosis,hypothesis,tool.name,tool.inputs,tool.outputs,tool.restrictions,tool.test]){
    bounded(field,1150)
  }
  return {methods,tool,diagnosis,hypothesis,probes:cases(data.probes,4)}
}
export const hint='Compare what is mandatory before and after the update. Missing evidence is different from an unresolved rule. Count every change before answering.'
