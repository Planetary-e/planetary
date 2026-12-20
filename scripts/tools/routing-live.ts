import { requireThat } from '../../src/policy.ts'
import { startGemma } from '../../src/qwen.ts'
import { gemmaId,quick } from '../../src/effort.ts'
import { armOrder,arms,decoded,jobStamp,routeInput } from './routing-jobs.ts'
import { checkCases,type Item } from './routing-design.ts'
import bank from '../../benchmarks/routing-blind-v1.json' with {type:'json'}

requireThat(process.argv.length===3&&process.argv[2]==='--synthetic-local')
const cases=bank.cases as Item[]
checkCases(cases)
const jobs=jobStamp(cases)
const signal=AbortSignal.timeout(600000)
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const worker=await startGemma(signal,usage,quick)
const results=arms.map(arm=>({arm,ms:0,input:0,output:0,answers:[] as string[]}))
try{
  for(const [i,{request}] of cases.entries()){
    for(const j of armOrder(i)){
      const mode=arms[j],row=results[j]
      const before={...usage},start=performance.now()
      const answer=JSON.parse(await worker.choose(routeInput(request,mode),signal))
      row.ms+=Math.round(performance.now()-start)
      row.input+=usage.promptTokens-before.promptTokens
      row.output+=usage.completionTokens-before.completionTokens
      row.answers.push(decoded(answer.choice))
    }
    if(i%12===11)console.error('Finished '+(i+1)+' of '+cases.length)
  }
  console.log(JSON.stringify({jobs,model:gemmaId,profile:quick,results},null,2))
}finally{await worker.close()}
