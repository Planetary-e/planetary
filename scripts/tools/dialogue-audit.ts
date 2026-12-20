import { requireThat } from '../../src/policy.ts'
import { checkFit,checked } from '../../src/tools/routing.ts'
import { type Operation } from '../../src/tools/calculations.ts'
import type { Route } from '../../src/tools/finder.ts'
import { labels } from './routing-design.ts'
import type { Scenario } from './dialogue-cases.ts'
import { interpretations,type Reading } from './dialogue-policy.ts'

// Exploratory control after reading the requests, before seeing predictions.
// The auditor has only the prior proposal and the opening request.
export function auditJobs(rows:Scenario[],openings:Route[]){
  requireThat(rows.length===openings.length)
  return rows.flatMap(({request},i)=>{
    const choice=openings[i]
    requireThat(labels.includes(choice))
    if(choice==='X'||choice.startsWith('ask'))return []
    const goal=choice as Operation
    return [{i,task:checkFit(request,goal)}]
  })
}
export function reviewed(rows:Scenario[],openings:Route[],answers:Reading[]){
  const tasks=auditJobs(rows,openings)
  requireThat(answers.length===tasks.length)
  const result=[...openings]
  for(const [j,{i}] of tasks.entries()){
    const reading=answers[j]
    requireThat(interpretations.includes(reading))
    result[i]=checked(openings[i] as Operation,reading)
  }
  return result
}
