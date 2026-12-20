import { readFileSync } from 'node:fs'
import { requireThat } from '../../src/policy.ts'
import { verdict, type Target } from '../../src/evolution-policy.ts'
import { frozen, type Evidence } from './target-test.ts'
import { held, checkRoute, risk } from './target-routing.ts'
import { feasible, parsePlans, planTest, solution } from './target-planning.ts'

export function assess(target:Target,record:Evidence){
  const {scope,procedure,id,test}=frozen(target)
  requireThat(test===record.test&&record.results.length===2)
  const routing=target==='routing'
  const expected=routing?held.map(row=>row.expected):planTest.map(solution)
  for(const row of record.results){
    requireThat([row.input,row.output,row.ms].every(n=>Number.isSafeInteger(n)&&n>0))
    requireThat(row.answers.length===expected.length)
    if(routing){
      requireThat(row.output<=192*expected.length)
      row.answers.forEach(checkRoute)
    }else{
      for(let i=0;i<row.answers.length;i+=4){
        parsePlans(Object.fromEntries([...'abcd'].map((k,j)=>[k,row.answers[i+j]])))
      }
    }
  }
  const [direct,candidate]=record.results.map(x=>x.answers)
  const result=verdict(expected,direct,candidate,routing?risk:
    (i,v)=>v!=='X'&&!feasible(planTest[i],v))
  const errors=expected.flatMap((answer,i)=>answer!==direct[i]||answer!==candidate[i]
    ?[{case:i+1,answer,before:direct[i],after:candidate[i]}]:[])
  return {scope,procedure,id,result,errors,costs:record.results.map(({input,output,ms})=>({input,output,ms}))}
}

export function published(){
  const load=(target:Target)=>JSON.parse(readFileSync(new URL(
    '../../benchmarks/evolver-'+target+'-v2.json',import.meta.url),'utf8'))
  return (['routing','planning'] as const).map(target=>assess(target,load(target)))
}

if(import.meta.main){
  requireThat(process.argv.length===2)
  console.log(JSON.stringify(published(),null,2))
}
