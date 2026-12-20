import { requireThat } from '../../src/policy.ts'
import { startGemma } from '../../src/qwen.ts'
import { choices,collect,job } from './tasks.ts'
requireThat(process.argv.length===3)
if(process.argv[2]==='--send-synthetic-assignments'){
  await (await import('../evolver/frontier.ts')).assignmentStudy()
}else{
  const control=process.argv[2]==='--format-control'
  requireThat(control||process.argv[2]==='--synthetic-local')
  const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
  const signal=AbortSignal.timeout(600000)
  const engine=await startGemma(signal,usage,{effort:'high',loop:false})
  try{
    async function ask(task:object,tools:boolean){
      const before={...usage},started=performance.now()
      const answer=JSON.parse(await engine.choose(task,signal))
      return {ms:Math.round(performance.now()-started),input:usage.promptTokens-before.promptTokens,
        output:usage.completionTokens-before.completionTokens,answers:choices(answer,tools)}
    }
    if(control){
      for(let block=0;block<4;block++){
        const {data,instructions}=job(block,false)
        console.log(JSON.stringify({block,tools:false,...await ask({assignmentCheck:true,data,instructions},false)}))
      }
    }else await collect(ask)
  }finally{await engine.close()}
}
