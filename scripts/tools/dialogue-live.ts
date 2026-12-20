import { requireThat } from '../../src/policy.ts'
import { startGemma,formatJob } from '../../src/qwen.ts'
import { digest } from '../../src/tools/runner.ts'
import { gemmaId,quick } from '../../src/effort.ts'
import { auditJobs } from './dialogue-audit.ts'
import type { Route } from '../../src/tools/finder.ts'
import { scenarios,jobs } from './dialogue-cases.ts'
import { fresh,confirmationJob } from './dialogue-revision.ts'
import bank from '../../benchmarks/dialogue-bank-v1.json' with {type:'json'}
import recorded from '../../benchmarks/dialogue-gemma-v1.json' with {type:'json'}

const mode=process.argv[2]
requireThat(process.argv.length===3&&['--synthetic-audit','--synthetic-local','--synthetic-confirmation'].includes(mode))
async function confirmation(){
  const {default:second}=await import('../../benchmarks/dialogue-bank-v2.json',{with:{type:'json'}})
  requireThat(second.job===digest(confirmationJob()))
  return fresh(second.content)
}
const rows=mode==='--synthetic-confirmation'?await confirmation():scenarios(bank.content)
const signal=AbortSignal.timeout(360000)
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const worker=await startGemma(signal,usage,quick)
async function execute(tasks:unknown[]){
  const stamp=digest(tasks.map(x=>formatJob(x)))
  const results=[]
  for(const task of tasks){
    const before={...usage},start=performance.now()
    const {choice}=JSON.parse(await worker.choose(task,signal))
    results.push({choice,ms:Math.round(performance.now()-start),
      input:usage.promptTokens-before.promptTokens,output:usage.completionTokens-before.completionTokens})
    if(results.length%12===0)console.error('Finished '+results.length+' of '+tasks.length)
  }
  return {stamp,model:gemmaId,profile:quick,results}
}
try{
  const run=mode==='--synthetic-audit'?recorded:await execute(jobs(rows))
  requireThat(run.stamp===digest(jobs(rows).map(x=>formatJob(x)))&&run.model===gemmaId&&digest(run.profile)===digest(quick))
  const checks=mode==='--synthetic-local'?undefined:await execute(
    auditJobs(rows,run.results.slice(0,rows.length).map(x=>x.choice as Route)).map(x=>x.task))
  console.log(JSON.stringify(mode==='--synthetic-confirmation'?{run,checks}:checks??run,null,2))
}finally{await worker.close()}
