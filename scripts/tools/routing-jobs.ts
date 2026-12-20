import { opening } from '../../src/tools/routing.ts'
import { labels,type Item,type Label } from './routing-design.ts'
import { routeJob } from './route.ts'
import design from '../../benchmarks/routing-design-v1.json' with {type:'json'}
import { formatJob } from '../../src/qwen.ts'
import { digest } from '../../src/tools/runner.ts'
import { findCalculator } from '../../src/tools/finder.ts'
import { requireThat } from '../../src/policy.ts'

export const arms=['direct','evolved','legacy'] as const
export type Arm=typeof arms[number]
export function routeInput(request:string,arm:Arm){
  if(arm==='legacy')return routeJob(request)
  if(arm==='direct')return opening(request)
  return {toolRoute:true,data:JSON.stringify({request}),instructions:design.instructions}
}
export function armOrder(i:number){
  return i%2?[1,0,2]:[0,1,2]
}
export function jobStamp(cases:Item[]){
  return digest(cases.map(({request},i)=>armOrder(i).map(j=>formatJob(routeInput(request,arms[j])))))
}
export function decoded(value:Label){
  requireThat(labels.includes(value))
  return value
}
// Predeclared derived arms, no further inference. Agreement cannot
// authorize a calculation. The original owner choice is always available.
export function agree(request:string,proposal:Label){
  return findCalculator(request)===proposal?proposal:'X'
}
