import { mkdtempSync,writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { tasks,hash } from './frontier-bank.ts'
import { startQwen } from '../src/qwen.ts'
import { consultObservation } from '../src/consult.ts'
import { inputs } from '../src/collaboration.ts'
import { owner,screen,requested } from './study-owners.ts'
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const worker=await startQwen(AbortSignal.timeout(600000),usage)
let ms=0
const root=mkdtempSync(join(tmpdir(),'planetary-questions-'))
console.log(root,hash)
const masks:string[]=[]
try {
  for(const [i,c] of tasks.entries()){
    const pair=requested(c.objective,c.criterion,c.objective)
    const result=[]
    for(const role of ['a','b'] as const){
      const task=role==='a'?'plan':'contribute'
      const note=owner(role)(c[role])
      const read=()=>screen({...inputs(pair[role],role,task,Date.now()),knowledge:[note()]})
      const start=performance.now()
      const q=await consultObservation(worker,task,read,async()=>{},AbortSignal.timeout(25000))
      ms+=performance.now()-start
      result.push(screen(q?.question??''))
    }
    masks.push((result[0]?'a':'')+(result[1]?'b':''))
    console.log(JSON.stringify([i+1,...result]))
  }
  writeFileSync(join(root,'result.json'),JSON.stringify({hash,masks,ms:Math.round(ms),...usage}),{mode:0o600})
  console.log(JSON.stringify({ms:Math.round(ms),...usage}))
} finally { await worker.close() }
