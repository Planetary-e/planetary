import { createHash } from 'node:crypto'
import { profile,type Target } from '../../src/evolution-policy.ts'
import { bounded } from '../../src/evolver.ts'
import { requireThat } from '../../src/policy.ts'
import { examples,routingRules,checkRoute } from './target-routing.ts'
import { planningRules,planTraining,solution } from './target-planning.ts'
import start from '../../benchmarks/evolver-start-v2.json' with {type:'json'}

export function brief(target:Target){
  const scope=profile(target)
  const observations=target==='routing'
    ?examples.map(({objective,knowledge,expected},i)=>({objective,knowledge,expected,observed:checkRoute(start.routing.answers[i])}))
    :planTraining.map((plan,i)=>({plan,expected:solution(plan),observed:start.planning.answers[i]}))
  requireThat(observations.length===start[target].answers.length)
  return {scope,contract:target==='routing'?routingRules:planningRules,observations}
}

export function designJob(target:Target){
  const input=brief(target)
  const prompt='You are Evolver. Design one reusable instruction for the stated executor and job. Only this role can use it. Study the synthetic observations. Give a concise diagnosis grounded in measured errors. If there are no errors, say so and propose a testable precaution. Write a single-line instruction under 65 words to append to the existing prompt. Preserve all original choices, constraints, uncertainty and consent boundaries. No new tools or calls. No examples, code, identifiers, private reasoning or new permissions. '+JSON.stringify(input)
  const properties={diagnosis:{type:'string'},procedure:{type:'string'}}
  return {prompt,format:{type:'object',properties,required:Object.keys(properties),additionalProperties:false}}
}
export type Proposal={target:Target,model:string,effort:string,diagnosis:string,procedure:string}
export function fingerprint(value:unknown){
  return createHash('sha256').update(JSON.stringify(value)).digest('hex')
}
export function bind(target:Target,proposal:Proposal){
  const scope=profile(target)
  requireThat(proposal.target===target&&proposal.model===scope.designer.model&&proposal.effort===scope.designer.effort)
  const procedure=bounded(proposal.procedure,600)
  const diagnosis=bounded(proposal.diagnosis,900)
  return {scope,procedure,diagnosis,id:fingerprint([brief(target),procedure])}
}
