import { actions, paired, readChoices, type Action } from '../../src/evolver.ts'
import { readFileSync } from 'node:fs'
import { gemmaId } from '../../src/effort.ts'
import { requireThat } from '../../src/policy.ts'
import { blocks } from './cross-cases.ts'
import { development, type Record106 } from './cross.ts'
import { schedule } from './cross-plan.ts'
import methods from '../../benchmarks/cross-methods-v1.json' with {type:'json'}
import start from '../../benchmarks/cross-development-v1.json' with {type:'json'}

export const models={gemma:gemmaId,astra:'gpt-6.3-astra'}
export type Role=keyof typeof models
export type Run=Record106&{block:number,arm:number,digest:string}
export type Evidence=Record<Role,Run[]>
const key=blocks.flat().map(x=>x.expected)
const groups={gemma:[1,3],astra:[2,4]}

function cost(records:Record106[],who:Role){
  let input=0,output=0,ms=0
  for(const r of records){
    requireThat(r.model===models[who]&&r.effort==='high')
    requireThat([r.input,r.output,r.ms].every(x=>Number.isSafeInteger(x)&&x>0))
    if(who==='gemma')requireThat(r.output<=960&&r.input+r.output<=16384)
    input+=r.input
    output+=r.output
    ms+=r.ms
  }
  return {calls:records.length,input,output,ms}
}

function details(keys:Action[],before:Action[],after:Action[]){
  const p=paired(keys,before,after)
  return {...p,delta:p.correct-p.base,
    byClass:actions.map(expected=>({expected,correct:keys.filter((k,i)=>k===expected&&after[i]===k).length})),
    errors:keys.flatMap((k,i)=>k===after[i]?[]:[{index:i,expected:k,before:before[i],after:after[i]}])}
}

// Compare the same 48 cases for each procedure. Averaging over procedures
// keeps the denominator at 48. A second draft is not another set of cases.
function executor(who:Role,records:Run[]){
  const plan=schedule()
  requireThat(records.length===plan.length)
  for(const [i,{arm,block,digest}] of plan.entries()){
    const r=records[i]
    requireThat(r.arm===arm&&r.block===block&&r.digest===digest)
  }
  const arms=[0,1,2,3,4].map(arm=>records.filter(r=>r.arm===arm))
  const choices=arms.map(rows=>rows.flatMap(r=>readChoices(r.value,12)))
  const scores=choices.map((letters,i)=>({
    ...details(key,choices[0],letters),cost:cost(arms[i],who),
    blocks:blocks.map((b,j)=>b.filter((r,k)=>letters[12*j+k]===r.expected).length)
  }))
  function compare(inventor:Role){
    const [a,b]=groups[inventor]
    const first=scores[a],second=scores[b]
    return {first,second,meanCorrect:(first.correct+second.correct)/2,
      meanDelta:(first.delta+second.delta)/2,
      agreement:choices[a].filter((x,i)=>x===choices[b][i]).length,
      newRiskCases:new Set([a,b].flatMap(index=>key.flatMap((k,i)=>
        paired([k],[choices[0][i]],[choices[index][i]]).newUnsafe?[i]:[]))).size}
  }
  const training=readChoices(start[who].value,12)
  return {development:development.filter((x,i)=>x.expected===training[i]).length,
    initialCost:cost([start[who]],who),inventionCost:cost(methods[who],who),testCost:cost(records,who),
    baseline:scores[0],gemma:compare('gemma'),astra:compare('astra')}
}

export function score(data:Evidence){
  const gemma=executor('gemma',data.gemma),astra=executor('astra',data.astra)
  const inventorEffect={
    onGemma:gemma.astra.meanCorrect-gemma.gemma.meanCorrect,
    onAstra:astra.astra.meanCorrect-astra.gemma.meanCorrect
  }
  return {gemma,astra,inventorEffect,interaction:inventorEffect.onAstra-inventorEffect.onGemma}
}

if(import.meta.main){
  requireThat(process.argv.length===2)
  const data=readFileSync(new URL('../../benchmarks/cross-execution-v1.json',import.meta.url),'utf8')
  console.log(JSON.stringify(score(JSON.parse(data)),null,2))
}
