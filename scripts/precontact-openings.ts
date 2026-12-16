import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { inspectNeed } from '../src/precontact.ts'
import { startQwen,modelId } from '../src/qwen.ts'
import { requests as team } from './team-bank.ts'
import { requests as fit } from './fit-bank.ts'

const fresh=process.argv.includes('--fresh')
const banks=fresh?['precontact']:['team','fit']
const requests=fresh?(await import('./precontact-bank.ts')).openings:[...team,...fit].map(([,s])=>s)
const hashes=banks.map(name=>createHash('sha256').update(readFileSync(new URL('./'+name+'-bank.ts',import.meta.url))).digest('hex'))
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const signal=AbortSignal.timeout(1800000)
const worker=await startQwen(signal,usage)
const results=[]
try{
  for(const wording of requests){
    results.push(await inspectNeed(worker,wording,signal))
    if(results.length%20===0)console.error('Checked',results.length)
  }
}finally{await worker.close()}
console.log(JSON.stringify({modelId,effort:'off',hashes,usage,results}))
