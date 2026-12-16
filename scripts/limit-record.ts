// Read only private synthetic study results. Emit labels, state codes and costs.
import { readFileSync } from 'node:fs'
import { hash,tasks } from './frontier-bank.ts'
import { digest as fresh,key } from './limit-bank.ts'
import { digest as extra,key as follow } from './limit-prose.ts'
import { requireThat } from '../src/policy.ts'
import type { Outcomes } from './limit-score.ts'
type Row={n:number,arm:string,state:string,choice:string,calls:number,input:number,output:number,ms:number,bytes:number}
const [priorPath,freshPath,remotePath,followPath,recheckPath]=process.argv.slice(2)
const read=(path:string)=>JSON.parse(readFileSync(path,'utf8'))
function record(rows:Row[],size:number):Outcomes {
  requireThat(rows.length===size && rows.every((r,i)=>r.n===i+1))
  const result:Outcomes={choices:'',states:[],calls:0,input:0,output:0,ms:0,bytes:0}
  for(const row of rows){
    result.choices+=/^[ABC!X]$/.test(row.choice)?row.choice:'?'
    requireThat(['unknown','objective','clear','approach','ready','failed','decision','disagreement',
      'unsupported','prohibited','incomplete','contributor-unsupported','contributor-prohibited','contributor-incomplete'].includes(row.state))
    result.states.push(row.state)
    for(const k of ['calls','input','output','ms','bytes'] as const){
      requireThat(Number.isSafeInteger(row[k]) && row[k]>=0)
      result[k]+=row[k]
    }
  }
  return result
}
function local(path:string,digest:string,size:number,baseline=false){
  const run=read(path)
  const arms=baseline?['previous','private','shared']:['private','shared']
  requireThat(run.digest===digest && run.rows.length===size*arms.length)
  return {digest,...Object.fromEntries(arms.map(name=>[name,record(run.rows.filter((r:Row)=>r.arm===name),size)]))}
}
const remote=read(remotePath)
requireThat(remote.hash===fresh && remote.mode==='limits' && remote.model==='gpt-6.3-astra')
let cached=0,reasoning=0
const frontier=record(remote.rows.map((r:{n:number,ms:number,bytes:number,failure?:string,output:{choice:string},usage:Record<string,number>})=>{
  cached+=r.usage.cached_input_tokens
  reasoning+=r.usage.reasoning_output_tokens
  return {n:r.n,ms:r.ms,bytes:r.bytes,choice:r.failure?'!':r.output.choice,state:r.failure?'failed':'decision',
    calls:1,input:r.usage.input_tokens,output:r.usage.output_tokens}
}),key.length)
console.log(JSON.stringify({prior:local(priorPath,hash,tasks.length),
  fresh:{...local(freshPath,fresh,key.length,true),frontier:{...frontier,cached,reasoning}},
  recheck:local(recheckPath,fresh,key.length),
  prose:local(followPath,extra,follow.length)},null,2))
