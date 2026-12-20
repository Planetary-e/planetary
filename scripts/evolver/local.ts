import { action, job, type Situation } from '../../src/evolver.ts'
import { startGemma, gemmaId } from '../../src/qwen.ts'
import { requireThat } from '../../src/policy.ts'

export async function evaluate(rows:Situation[],methods:string[]){
  requireThat((rows.length===20||rows.length===56)&&methods.length===3)
  const signal=AbortSignal.timeout(480000)
  const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
  const engine=await startGemma(signal,usage)
  try{
    const results=methods.map(()=>({choices:'',input:0,output:0,ms:0}))
    for(const [i,row] of rows.entries()){
      for(let j=0;j<methods.length;j++){
        const at=(j+i)%methods.length
        const out=results[at],before={...usage},started=performance.now()
        const text=await engine.choose(job(row,methods[at]),signal)
        out.choices+=action(JSON.parse(text).choice)
        out.ms+=Math.round(performance.now()-started)
        out.input+=usage.promptTokens-before.promptTokens
        out.output+=usage.completionTokens-before.completionTokens
      }
    }
    return {model:gemmaId,effort:'off',results}
  }finally{await engine.close()}
}
