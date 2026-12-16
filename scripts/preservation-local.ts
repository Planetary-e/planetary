import { mkdtempSync,writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { bank,criterion,hash,batches } from './preservation-bank.ts'
import { startQwen } from '../src/qwen.ts'
import { reason } from '../src/reason.ts'
import { inputs,text } from '../src/collaboration.ts'
import { owner,requested,screen } from './study-owners.ts'
const root=mkdtempSync('/private/tmp/planetary-preservation-')
console.log(root,hash)
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const model=await startQwen(AbortSignal.timeout(3600000),usage)
const rows=[]
try{
  for(const n of batches.flat()){
    const t=bank[n],pair=requested(t.goal,criterion), right=owner('b')(t.b)
    const start=performance.now()
    const c={...inputs(pair.b,'b','contribute',Date.now()),knowledge:[right()]}
    const suggestion=screen(await reason(model,'contribute',screen(c),AbortSignal.timeout(90000)))
    rows.push({n,proposal:text(suggestion.proposal),ms:Math.round(performance.now()-start)})
    writeFileSync(join(root,'local.json'),JSON.stringify({hash,usage,rows}),{mode:0o600})
    if(rows.length%6===0)console.log(rows.length,usage.completed)
  }
}finally{await model.close()}
