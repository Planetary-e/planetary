import { createHash } from 'node:crypto'
import { requireThat } from '../../src/policy.ts'
import { gemmaId } from '../../src/effort.ts'
import { actions, cases, job, paired, qualify, readChoices, selectMethod, type Case } from '../../src/evolver.ts'
import { experience } from './experience.ts'
import { checkDesign, hint } from './design.ts'
import { transfer } from './transfer.ts'
import proposal from '../../benchmarks/evolver-propose-v1.json' with {type:'json'}
import blind from '../../benchmarks/evolver-blind-v1.json' with {type:'json'}
import start from '../../benchmarks/evolver-start-v1.json' with {type:'json'}

export type Run={model:string,effort:string,results:{choices:string,input:number,output:number,ms:number}[]}
export function validate(run:Run,n:number,width:number){
  requireThat(run.model===gemmaId&&run.effort==='off'&&run.results.length===width)
  return run.results.map(({choices,input,output,ms})=>{
    requireThat([input,output,ms].every(x=>Number.isSafeInteger(x)&&x>0)&&output<=192*n&&input<=16384*n)
    readChoices(choices,n)
    return choices
  })
}

export function experiment(design=proposal.content,bank=blind.content,independent=transfer){
  const {methods,probes}=checkDesign(design)
  const training=[...experience,...probes]
  const experiments=['',...methods.map(m=>m.procedure)]
  const fresh=cases(bank.cases,32)
  const first=cases(independent,24)
  for(const rows of [first,fresh]){
    for(const key of actions)requireThat(rows.filter(x=>x.expected===key).length===rows.length/4)
  }
  const held=[...first,...fresh]
  const all=[...training,...held]
  requireThat(new Set(all.map(x=>x.change)).size===all.length)
  const keys=(rows:Case[])=>rows.map(x=>x.expected)
  function freeze(fit:Run){
    const responses=validate(fit,20,3)
    const earlier=validate(start,16,1)[0]
    const train=responses.map(x=>x.slice(0,16))
    const winner=selectMethod(keys(experience),train)
    const scores=responses.map(x=>({
      fit:paired(keys(experience),readChoices(earlier,16),readChoices(x.slice(0,16),16)),
      diagnostics:paired(keys(probes),readChoices(responses[0].slice(16),4),readChoices(x.slice(16),4))
    }))
    return {winner,scores,arms:['',hint,methods[winner].procedure],replicated:earlier===train[0]}
  }
  function digest(fit:Run){
    const jobs=(rows:Case[],arms:string[])=>rows.map(row=>arms.map(p=>job(row,p)))
    return createHash('sha256').update(JSON.stringify([start,fit,keys(all),jobs(training,experiments),jobs(held,freeze(fit).arms)])).digest('hex')
  }
  function report(fit:Run,test:Run&{digest:string}){
    const {winner,scores,replicated}=freeze(fit)
    requireThat(test.digest===digest(fit))
    const answers=validate(test,56,3)
    const cohorts=[first,fresh].map((rows,i)=>{
      const from=i?first.length:0
      const [direct,hint,selected]=answers.map(s=>s.slice(from,from+rows.length))
      return {key:keys(rows),direct,hint,selected}
    })
    const {evidence,improved,safe,recommendation}=qualify(cohorts)
    const outcomes=held.map((x,i)=>({...x,direct:answers[0][i],hint:answers[1][i],selected:answers[2][i]}))
    const byAction=actions.map(expected=>{
      const rows=outcomes.filter(x=>x.expected===expected)
      return {expected,n:rows.length,direct:rows.filter(x=>x.direct===expected).length,
        hint:rows.filter(x=>x.hint===expected).length,selected:rows.filter(x=>x.selected===expected).length}
    })
    return {method:methods[winner].name,replicated,scores,evidence,byAction,improved,safe,
      recommendation:replicated?recommendation:'discard',outcomes}
  }
  return {training,experiments,held,freeze,digest,report}
}

export type Trial=ReturnType<typeof experiment>
export type Round={trial:Trial,fit:Run,test:Run&{digest:string}}
export function retired({trial,fit,test}:Round){
  const previous=trial.report(fit,test)
  requireThat(previous.recommendation==='discard'&&previous.replicated)
  return JSON.stringify({discarded:trial.freeze(fit).arms[2],results:previous.evidence,
    examples:previous.outcomes.filter(x=>x.direct!==x.expected||x.selected!==x.expected)
      .map(({list,change,expected,direct,selected})=>({list,change,expected,direct,selected}))})
}

// Only a replicated rejection can trigger one revision. Never send new
// test cases to the inventor. Reject exact repeats even between rounds.
export async function cycle<T extends Round>(run:(prior?:T)=>Promise<T>){
  const first=await run()
  const verdict=first.trial.report(first.fit,first.test)
  if(!verdict.replicated||verdict.recommendation!=='discard')return [first]
  const second=await run(first)
  const previous=new Set(first.trial.held.map(x=>x.change))
  requireThat(second.trial.held.every(x=>!previous.has(x.change)))
  second.trial.report(second.fit,second.test)
  return [first,second]
}
