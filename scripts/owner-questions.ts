import { reviewedLessons } from './owner-lessons.ts'
import { createHash } from 'node:crypto'
import { consultObservation, consultOwner } from '../src/consult.ts'
import { startQwen } from '../src/qwen.ts'
import { inputs } from '../src/collaboration.ts'
import { transfer } from './owner-transfer.ts'
import { cases } from './owner-bank.ts'
import { owner, requested, screen } from './study-owners.ts'
const digest=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const bank=process.argv.includes('--transfer') ? transfer : cases
console.log(digest(bank))
const history=process.argv.includes('--lesson') ? {a:reviewedLessons('a'),b:reviewedLessons('b')} : undefined
const worker=await startQwen(AbortSignal.timeout(600000),usage)
try {
  for(const [i,c] of bank.entries()) {
    const pair=requested(c.goal,c.criterion,c.request)
    for(const role of ['a','b'] as const) {
      if(process.argv.includes('--contributor') && role==='a') continue
      const task=role==='a'?'plan':'contribute'
      const note=owner(role)(c[role])
      const read=()=>screen({...inputs(pair[role],role,task,Date.now()),knowledge:[note()],...history?.[role].use(!!pair[role].mutual)})
      const check=process.argv.includes('--notes')?consultObservation:consultOwner
      const q=await check(worker,task,read,async()=>{},AbortSignal.timeout(25000))
      console.log(JSON.stringify([i+1,role,screen(q)]))
    }
  }
  console.log(usage)
} finally { await worker.close(); history?.a.close(); history?.b.close() }
