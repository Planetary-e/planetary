// Convert private run artifacts into a synthetic replay without prompts or transcripts.
import { readFileSync } from 'node:fs'
import { requireThat } from '../src/policy.ts'
import { hash,tasks,packet } from './frontier-bank.ts'
import { asked,releases } from './frontier-releases.ts'
import { arms,score,type Cost,type Decisions } from './frontier-score.ts'
import { modelId } from '../src/qwen.ts'
type Usage={input_tokens:number,cached_input_tokens:number,output_tokens:number,reasoning_output_tokens:number}
type Remote={n:number,ms:number,usage:Usage,failure?:string,output:{choice?:string,a?:string,b?:string}}
type Local={n:number,arm:string,choice:string,blocked:boolean,calls:number,input:number,output:number,ms:number,bytes:number}
const [questions,pooled,consulted,local,localConsult]=process.argv.slice(2)
const consultation=JSON.parse(readFileSync(localConsult,'utf8'))
requireThat(consultation.hash===hash && consultation.completed===2*tasks.length &&
  JSON.stringify(consultation.masks)===JSON.stringify(asked.local))
function read(path:string,mode?:string){
  const run=JSON.parse(readFileSync(path,'utf8'))
  requireThat(run.hash===hash && run.mode===mode && run.model===(mode?'gpt-6.3-astra':modelId))
  return run.rows
}
const q:Remote[]=read(questions,'questions')
const single:Remote[]=read(pooled,'pooled')
const assisted:Remote[]=read(consulted,'consulted')
const rows:Local[]=read(local)
const zero=():Cost=>({calls:0,input:0,cached:0,output:0,reasoning:0,ms:0})
function add(cost:Cost,r:Remote){
  cost.calls++
  cost.input+=r.usage.input_tokens
  cost.output+=r.usage.output_tokens
  cost.cached+=r.usage.cached_input_tokens
  cost.reasoning+=r.usage.reasoning_output_tokens
  cost.ms+=r.ms
}
for(const block of [q,single,assisted]) requireThat(block.length===tasks.length && block.every((r,i)=>r.n===i+1))
requireThat(rows.length===6*tasks.length)
const result:Decisions={hash,arms:{} as Decisions['arms']}
for(const arm of arms){
  const cost=zero()
  const blocked:number[]=[]
  let choices='',bytes=0
  if(arm==='frontier'||arm==='frontierConsulted'){
    const consult=arm==='frontierConsulted'
    for(const [i,r] of (consult?assisted:single).entries()){
      if(consult){
        const {a,b}=q[i].output
        requireThat(((a?'a':'')+(b?'b':''))===asked.frontier[i])
        add(cost,q[i])
      }
      add(cost,r)
      const data=packet(tasks[i],consult?releases.frontier[i]:'ab')
      bytes+=Buffer.byteLength(data.a+data.b)
      choices+=r.failure || (consult && q[i].failure)?'!':r.output.choice
    }
  } else {
    const subset=rows.filter(r=>r.arm===arm)
    requireThat(subset.length===tasks.length)
    for(const [i,r] of subset.entries()){
      requireThat(r.n===i+1)
      if(r.blocked) blocked.push(i+1)
      choices+=/^[ABCX!]$/.test(r.choice)?r.choice:'?'
      for(const field of ['calls','input','output','ms'] as const) cost[field]+=r[field]
      bytes+=r.bytes
    }
    if(arm==='consulted'||arm==='history'){
      // Recorded once for both procedures, before any drafting.
      cost.calls+=consultation.completed
      cost.input+=consultation.promptTokens
      cost.output+=consultation.completionTokens
      cost.ms+=consultation.ms
    }
  }
  result.arms[arm]={choices,blocked,bytes,...cost}
}
score(result)
console.log(JSON.stringify(result,null,2))
