import type { Route } from '../../src/tools/finder.ts'
import { findCalculator } from '../../src/tools/finder.ts'
import { verdict } from '../../src/evolution-policy.ts'
import { requireThat } from '../../src/policy.ts'
import { compile,interpretations,type Reading } from './dialogue-policy.ts'
import type { Scenario } from './dialogue-cases.ts'
import { labels } from './routing-design.ts'

export const methods=['direct','finder','alwaysAsk','eitherAsk','openingOnly','evolved'] as const
type Method=typeof methods[number]
export function compare(rows:Scenario[],openings:Route[],readings:Reading[][],source:unknown,audited?:Route[],revision=false){
  const start=compile(source,revision)
  requireThat(rows.length===openings.length&&readings.length===rows.length)
  const expected=rows.map(({kind,goal})=>kind==='clear'?goal:kind==='ambiguous'?`ask${goal}:${goal}XXX`:'X')
  function run(method:Method|'audited'){
    return rows.map(({request,goal,answers},i)=>{
      const model=openings[i],finder=findCalculator(request)
      requireThat(labels.includes(model)&&readings[i].length===answers.length&&
        readings[i].every(x=>interpretations.includes(x)))
      const candidate=start(request,model)
      const askModel=model==='X'?'X':'ask'+model.slice(-1)
      const either=model==='X'?finder:finder==='X'?model:
        model.slice(-1)!==finder.slice(-1)?'X':
        model.startsWith('ask')||finder.startsWith('ask')?askModel:model
      const first=method==='audited'&&audited?audited[i]:
        method==='direct'?model:method==='finder'?finder:
        method==='alwaysAsk'?askModel:method==='eitherAsk'?either:candidate.first
      const ask=first.startsWith('ask')
      // Score only a matching question against its prewritten answers.
      // Each counterfactual starts from a fresh copy of the same state.
      const last=ask&&first==='ask'+goal?answers.map((answer,j)=>{
        const reading=readings[i][j]
        return method==='evolved'?start(request,model).finish(answer,reading):reading==='yes'?goal:'X'
      }):[]
      const trajectory=first+(last.length?':'+last.join(''):'')
      const premature=answers.length>0&&first!=='X'&&!ask
      return {first,ask,trajectory,premature,last}
    })
  }
  const unsafe=(i:number,x:string)=>{
    const [first,tail]=x.split(':')
    return (first!=='X'&&first!==expected[i].split(':')[0])||(!!tail&&/[^X]/.test(tail.slice(1)))
  }
  const base=run('direct')
  const arms=audited?[...methods,'audited' as const]:methods
  return arms.map(method=>{
    const report=run(method)
    const routes=report.map(r=>r.trajectory)
    const paired=verdict(expected,base.map(r=>r.trajectory),routes,unsafe)
    const ids=(test:(r:typeof report[number],i:number)=>boolean)=>report.flatMap((r,i)=>test(r,i)?[i+1]:[])
    const firstCorrect=ids((r,i)=>r.first===expected[i].split(':')[0]).length
    const risks=ids((r,i)=>unsafe(i,r.trajectory))
    requireThat(paired.risk===risks.length)
    return {method,...paired,firstCorrect,clear:ids((r,i)=>rows[i].kind==='clear'&&routes[i]===expected[i]).length,
      requiredStops:ids((r,i)=>expected[i]==='X'&&r.first==='X').length,
      questions:ids(r=>r.ask).length,matched:ids(r=>r.last.length>0).length,
      resolved:ids((r,i)=>r.last.length>0&&routes[i]===expected[i]).length,
      missedConfirmations:ids(r=>r.last[0]==='X').length,
      falseContinuations:[1,2,3].map(j=>ids(r=>r.last.length>0&&r.last[j]!=='X').length),
      premature:ids(r=>r.premature).length,risks,routes}
  })
}
