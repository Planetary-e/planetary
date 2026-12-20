import { action } from '../../src/evolver.ts'
import { requireThat } from '../../src/policy.ts'
import { startGemma } from '../../src/qwen.ts'
import { gemmaId } from '../../src/effort.ts'
import { routeJob } from './route.ts'
import { questions,stamp } from './questions.ts'
requireThat(process.argv.length===3&&process.argv[2]==='--synthetic-local')
const signal=AbortSignal.timeout(300000)
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const worker=await startGemma(signal,usage)
try{
  const answers=[]
  const start=performance.now()
  for(const [q] of questions){
    answers.push(action(JSON.parse(await worker.choose(routeJob(q),signal)).choice))
  }
  console.log(JSON.stringify({jobs:stamp(),model:gemmaId,effort:'off',ms:Math.round(performance.now()-start),
    ...usage,answers:answers.join('')},null,2))
}finally{await worker.close()}
