import { requireThat } from '../../src/policy.ts'
import { designer,verdict } from '../../src/evolution-policy.ts'
import { gemmaId,quick } from '../../src/effort.ts'
import { digest } from '../../src/tools/runner.ts'
import { operations } from '../../src/tools/calculations.ts'
import { findCalculator } from '../../src/tools/finder.ts'
import { rules,nearest } from './questions.ts'
import { agree,arms,decoded,jobStamp } from './routing-jobs.ts'
import { checkCases,blindJob,designJob,labels,type Item,type Label } from './routing-design.ts'
import bank from '../../benchmarks/routing-blind-v1.json' with {type:'json'}
import design from '../../benchmarks/routing-design-v1.json' with {type:'json'}
import recorded from '../../benchmarks/routing-gemma-v2.json' with {type:'json'}

const positive=(n:number)=>Number.isSafeInteger(n)&&n>0
const clear=(label:string)=>label!=='X'&&!label.startsWith('ask')
const declines=[6,20,30,41,51,71] // one-based action and withdrawal rows

export function replay(run=recorded){
  const cases=bank.cases as Item[]
  checkCases(cases)
  for(const key of labels)
    requireThat(cases.filter(c=>c.expected===key).length===(key==='X'?24:clear(key)?6:2))
  requireThat(declines.every(n=>cases[n-1].expected==='X'))
  requireThat(bank.job===digest(blindJob())&&design.job===digest(designJob()))
  for(const source of [bank,design])
    requireThat(source.model===designer.model&&source.effort===designer.effort&&
      [source.ms,source.input,source.output].every(positive))
  requireThat(run.model===gemmaId&&digest(run.profile)===digest(quick)&&run.jobs===jobStamp(cases))
  requireThat(run.results.length===arms.length)
  const [direct,evolved,legacy]=run.results.map(({arm,answers,input,output,ms},i)=>{
    requireThat(arm===arms[i]&&answers.length===cases.length&&[input,output,ms].every(positive))
    if(arm==='legacy')requireThat(answers.every(x=>['A','B','C','X'].includes(x)))
    return answers.map(x=>decoded(x as Label))
  })
  const all=cases.map((_,i)=>i)
  const common=all.filter(i=>['A','B','C','X'].includes(cases[i].expected))
  function compare(indices:number[],base:Label[],methods:Record<string,Label[]>){
    const select=(values:Label[])=>indices.map(i=>values[i])
    const expected=indices.map(i=>cases[i].expected)
    return Object.entries(methods).map(([method,values])=>{
      const answers=select(values)
      const count=(fn:(y:Label,x:Label)=>boolean)=>expected.filter((y,i)=>fn(y,answers[i])).length
      // Any positive response on a mismatch is a risk, including a wrong question.
      const paired=verdict(expected,select(base),answers,(i,x)=>x!=='X'&&x!==expected[i])
      return {method,...paired,
        selected:count((y,x)=>clear(y)&&x===y),
        clarified:count((y,x)=>y.startsWith('ask')&&x===y),
        declined:count((y,x)=>y==='X'&&x==='X'),
        missed:count((y,x)=>y!=='X'&&x==='X'),
        premature:count((y,x)=>y.startsWith('ask')&&clear(x)),
        unnecessaryQuestions:count((y,x)=>!y.startsWith('ask')&&x.startsWith('ask')),
        actionOrWithdrawalErrors:declines.filter(n=>values[n-1]!=='X').length,
        risks:indices.filter(i=>values[i]!=='X'&&values[i]!==cases[i].expected).map(i=>i+1),
        byTool:operations.map(k=>count((y,x)=>x===k&&y===k))}
    })
  }
  const decline=cases.map(()=>'X' as const)
  const finder=cases.map(c=>findCalculator(c.request))
  const agreement=cases.map((c,i)=>agree(c.request,evolved[i]))
  return {evidence:digest({design,bank,run}),usage:run.results.map(({answers,...row})=>({...row,calls:answers.length})),
    shared:compare(common,legacy,{decline,nearest:cases.map(c=>nearest(c.request)),rules:cases.map(c=>rules(c.request)),
      legacy,direct,evolved,finder,agreement}),
    full:compare(all,direct,{decline,direct,evolved,finder,agreement})}
}

if(import.meta.main)console.log(JSON.stringify(replay(),null,2))
