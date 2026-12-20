import { digest } from '../../src/tools/runner.ts'
import { requireThat } from '../../src/policy.ts'
import { gemmaId,quick } from '../../src/effort.ts'
import { designer } from '../../src/evolution-policy.ts'
import { formatJob } from '../../src/qwen.ts'
import { type Route } from '../../src/tools/finder.ts'
import { scenarios,jobs } from './dialogue-cases.ts'
import { interpretations,type Reading } from './dialogue-policy.ts'
import { auditJobs,reviewed } from './dialogue-audit.ts'
import { compare } from './dialogue-score.ts'
import { procedureJob,dialogueJob,replies } from './dialogue-design.ts'
import procedure from '../../benchmarks/dialogue-procedure-v1.json' with {type:'json'}
import bank from '../../benchmarks/dialogue-bank-v1.json' with {type:'json'}
import checks from '../../benchmarks/dialogue-audit-v1.json' with {type:'json'}
import recorded from '../../benchmarks/dialogue-gemma-v1.json' with {type:'json'}

const positive=(x:number)=>Number.isSafeInteger(x)&&x>0
export function replay(run=recorded,audit=checks){
  for(const item of [procedure,bank])requireThat(item.model===designer.model&&item.effort===designer.effort&&
    [item.input,item.output,item.ms].every(positive))
  requireThat(procedure.job===digest(procedureJob())&&bank.job===digest(dialogueJob()))
  return score(bank,run,audit)
}

export function score(input:typeof bank,run:typeof recorded,audit:typeof checks,revision?:unknown){
  const rows=scenarios(input.content)
  const tasks=jobs(rows)
  requireThat(run.model===gemmaId&&digest(run.profile)===digest(quick)&&
    run.stamp===digest(tasks.map(x=>formatJob(x)))&&run.results.length===tasks.length)
  for(const item of run.results)requireThat([item.ms,item.input,item.output].every(positive))
  const openings=run.results.slice(0,rows.length)
  const answers=run.results.slice(rows.length)
  let offset=0
  const readings=rows.map(({answers:variants})=>variants.map(()=>answers[offset++].choice as Reading))
  const first=openings.map(r=>r.choice as Route)
  const auditTasks=auditJobs(rows,first)
  requireThat(audit.model===gemmaId&&digest(audit.profile)===digest(quick)&&
    audit.stamp===digest(auditTasks.map(x=>formatJob(x.task))))
  for(const item of audit.results)requireThat([item.ms,item.input,item.output].every(positive))
  const checked=reviewed(rows,first,audit.results.map(x=>x.choice as Reading))
  const methods=compare(rows,first,readings,procedure.content,checked)
  const usage=(list:typeof openings)=>list.reduce((sum,r)=>({
    calls:sum.calls+1,input:sum.input+r.input,output:sum.output+r.output,ms:sum.ms+r.ms
  }),{calls:0,input:0,output:0,ms:0})
  const replyChecks=replies.map((kind,j)=>{
    const observed=readings.filter(x=>x.length).map(x=>x[j])
    return {kind,correct:observed.filter(x=>x===interpretations[j]).length,
      continued:observed.filter(x=>x==='yes').length,total:observed.length}
  })
  const compared=revision?compare(rows,checked,readings,revision,undefined,true)
    .filter(x=>['direct','alwaysAsk','openingOnly','evolved'].includes(x.method)):undefined
  return {evidence:digest({procedure,bank:input,run,audit,revision}),usage:{openings:usage(openings),answers:usage(answers),audit:usage(audit.results)},
    replyChecks,methods,...(compared?{compared}:{})}
}
if(import.meta.main)console.log(JSON.stringify(replay(),null,2))
