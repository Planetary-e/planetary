import { requireThat } from '../../src/policy.ts'
import { gemmaId, startGemma } from '../../src/qwen.ts'
import { parse, runStage } from './cross.ts'

const mode=process.argv[2],stage=process.argv[3]
requireThat(process.argv.length===4&&['development','invent','test'].includes(stage))
if(mode==='--send-synthetic-cross'){
  const {runFrontierCross}=await import('./frontier.ts')
  await runFrontierCross()
}else{
  requireThat(mode==='--synthetic-local')
  const signal=AbortSignal.timeout(900000)
  const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
  const engine=await startGemma(signal,usage,{effort:'high',loop:false})
  try{
    await runStage(stage,async task=>{
      const before={...usage},started=performance.now()
      const value=parse(task,JSON.parse(await engine.choose(task,signal)))
      return {model:gemmaId,effort:'high',input:usage.promptTokens-before.promptTokens,output:usage.completionTokens-before.completionTokens,
        ms:Math.round(performance.now()-started),value}
    })
  }finally{await engine.close()}
}
