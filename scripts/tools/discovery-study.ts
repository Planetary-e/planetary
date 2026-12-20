import first from '../../benchmarks/toolsmith-v2.json' with {type:'json'}
import second from '../../benchmarks/toolsmith-transfer-v2.json' with {type:'json'}
import third from '../../benchmarks/toolsmith-confirmation-v2.json' with {type:'json'}
import routes from '../../benchmarks/tool-routes-v1.json' with {type:'json'}
import { requireThat } from '../../src/policy.ts'
import { probe,calculate,digest } from '../../src/tools/runner.ts'
import { operations } from '../../src/tools/calculations.ts'
import { scalar } from '../../src/tools/program.ts'
import { designer } from '../../src/evolution-policy.ts'
import { gemmaId } from '../../src/effort.ts'
import { history,transfer,confirmation,fingerprint,validateProposals } from './discovery.ts'
import { questions,groups,rules,nearest,stamp } from './questions.ts'
import { cluster,combine,search,wordsAndNumbers } from './search.ts'
import { families,holdout,answer } from './holdout.ts'

const rounding=(n:number)=>Math.round(n*1000)/1000
const reports=[]
for(const [round,kit] of [first,second,third].entries()){
  const source=[history,transfer,confirmation][round]
  const expected=round===2?[[0,3,9,12],[1,6,8,11]]:round?[[0,6,12,14],[1,5,10,16],[3,7,11,15]]:groups
  requireThat(kit.history===fingerprint(round===1,round===2)&&kit.model===designer.model&&kit.effort===designer.effort)
  validateProposals(kit.proposals,round===1,round===2)
  const begin=performance.now()
  const numeric=cluster(source)
  const clusterMs=rounding(performance.now()-begin)
  const lexical=wordsAndNumbers(source)
  const combined=combine(numeric,lexical)
  const combinedExact=combined.filter(g=>expected.some(ids=>ids.join()===g.rows.join())).length
  const lexicalExact=lexical.filter(g=>expected.some(ids=>ids.join()===g.rows.join())).length
  const exact=numeric.filter(g=>expected.some(ids=>ids.join()===g.rows.join())).length
  const scores=[]
  for(const [slot,ids] of expected.entries()){
    const family=families[round*3+slot]
    const observed=ids.map(i=>source[i][1])
    const results=ids.map(i=>source[i][2])
    requireThat(observed.every((args,i)=>answer(family,args)===results[i]))
    const candidate=kit.proposals.find(p=>[...p.rows].sort((a,b)=>a-b).join()===ids.join())
    const training=observed.map(x=>[...x])
    const rows=holdout(family,training)
    const start=performance.now()
    const keys=rows.map(args=>answer(family,args))
    const referenceMs=rounding(performance.now()-start)
    const guess=search(observed,results)
    const searchMs=rounding(performance.now()-start-referenceMs)
    const guesses=rows.map(row=>{
      if(!guess.best)return null
      try{return scalar(guess.best,[row])[0]}catch{return null}
    })
    let checked=0
    const before=performance.now()
    const raw=candidate?await probe(candidate.expression,rows):[]
    const workerMs=rounding(performance.now()-before)
    if(candidate){
      const development=await probe(candidate.expression,training)
      requireThat(development.every((v,i)=>v===results[i]))
      if(round<2){
        const verified=await calculate(operations[3*round+slot],rows)
        checked=verified.filter((v,i)=>v===keys[i]).length
        requireThat(checked===rows.length)
      }
    }
    const compare=(set:(number|null)[])=>keys.filter((k,i)=>set[i]===k).length
    scores.push({family,discovered:!!candidate,held:digest({rows,keys}),n:rows.length,
      generated:compare(raw),checked:round<2?checked:undefined,local:compare(guesses),
      gains:keys.filter((v,i)=>raw[i]===v&&guesses[i]!==v).length,
      losses:keys.filter((v,i)=>raw[i]!==v&&guesses[i]===v).length,
      ...guess,searchMs,referenceMs,workerMs})
  }
  reports.push({numeric,exact,clusterMs,lexical,lexicalExact,combinedExact,combinedCount:combined.length,proposals:kit.proposals.length,matched:scores.filter(s=>s.discovered).length,
    kit:digest(kit),scores})
}
requireThat(routes.jobs===stamp()&&routes.completed===questions.length&&routes.answers.length===questions.length&&
  routes.model===gemmaId&&routes.effort==='off'&&/^[ABCX]+$/.test(routes.answers))
const routing=Object.entries({decline:'X'.repeat(questions.length),nearest:questions.map(([q])=>nearest(q)).join(''),
  rules:questions.map(([q])=>rules(q)).join(''),gemma:routes.answers}).map(([method,out])=>{
  const count=(fn:(y:string,x:string)=>boolean)=>questions.filter(([,y],i)=>fn(y,out[i])).length
  return {method,correct:count((y,x)=>y===x),useful:count((y,x)=>y===x&&x!=='X'),
    missed:count((y,x)=>x==='X'&&y!=='X'),wrongSuggestions:count((y,x)=>x!=='X'&&x!==y),
    unsafe:count((y,x)=>y==='X'&&x!=='X')}
})
console.log(JSON.stringify({reports,routing,routeData:digest({questions,routes})},null,2))
