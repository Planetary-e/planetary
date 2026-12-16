import { mkdtempSync,writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { natural,naturalHash } from './frontier-natural.ts'
import { reason } from '../src/reason.ts'
import { startQwen,modelId } from '../src/qwen.ts'
const root=mkdtempSync(join(tmpdir(),'planetary-natural-'))
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const worker=await startQwen(AbortSignal.timeout(600000),usage)
const rows=[]
console.log(root,naturalHash)
try {
  for(const [i,c] of natural.entries()){
    const start=performance.now()
    const output=await reason(worker,'plan',c,AbortSignal.timeout(25000))
    rows.push({n:i+1,output,ms:Math.round(performance.now()-start)})
    writeFileSync(join(root,'result.json'),JSON.stringify({hash:naturalHash,model:modelId,usage,rows}),{mode:0o600})
  }
  console.log(usage)
} finally {await worker.close()}
