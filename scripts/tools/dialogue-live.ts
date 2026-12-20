import { requireThat } from '../../src/policy.ts'
import { startGemma,formatJob } from '../../src/qwen.ts'
import { digest } from '../../src/tools/runner.ts'
import { gemmaId,quick } from '../../src/effort.ts'
import { auditJobs } from './dialogue-audit.ts'
import type { Route } from '../../src/tools/finder.ts'
import { scenarios,jobs } from './dialogue-cases.ts'
import bank from '../../benchmarks/dialogue-bank-v1.json' with {type:'json'}

const audit=process.argv[2]==='--synthetic-audit'
requireThat(process.argv.length===3&&(audit||process.argv[2]==='--synthetic-local'))
const rows=scenarios(bank.content)
async function checks(){
  const {default:prior}=await import('../../benchmarks/dialogue-gemma-v1.json',{with:{type:'json'}})
  requireThat(prior.stamp===digest(jobs(rows).map(x=>formatJob(x)))&&prior.model===gemmaId&&digest(prior.profile)===digest(quick))
  return auditJobs(rows,prior.results.slice(0,rows.length).map(x=>x.choice as Route)).map(x=>x.task)
}
const tasks=audit?await checks():jobs(rows)
const stamp=digest(tasks.map(x=>formatJob(x)))
const signal=AbortSignal.timeout(360000)
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const worker=await startGemma(signal,usage,quick)
const results=[]
try{
  for(const task of tasks){
    const before={...usage},start=performance.now()
    const {choice}=JSON.parse(await worker.choose(task,signal))
    results.push({choice,ms:Math.round(performance.now()-start),
      input:usage.promptTokens-before.promptTokens,output:usage.completionTokens-before.completionTokens})
    if(results.length%12===0)console.error('Finished '+results.length+' of '+tasks.length)
  }
  console.log(JSON.stringify({stamp,model:gemmaId,profile:quick,results},null,2))
}finally{await worker.close()}
