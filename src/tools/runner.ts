import {parseMethod,signals,type Signal,type Method,type Label} from './follow-program.ts'
import { certified,checkInput,formula,type Operation } from './calculations.ts'
import { Worker } from 'node:worker_threads'
import { createHash } from 'node:crypto'
import { Blocked, requireThat } from '../policy.ts'
import { available, reference, validate, type Program,type Plan,type Request } from './contract.ts'
import { parseProgram } from './program.ts'

export function digest(data:unknown){
  return createHash('sha256').update(JSON.stringify(data)).digest('hex')
}
export function identify(value:Program){
  return digest(parseProgram(value))
}

export type Revision=1|2
type Run={choice:string,work:number}
export async function isolated(value:Program,inputs:Plan[],revision:Revision,signal?:AbortSignal):Promise<Run[]>{
  signal?.throwIfAborted()
  const program=parseProgram(value)
  requireThat((revision===1||revision===2)&&inputs.length>0&&inputs.length<=128)
  for(const plan of inputs)validate({goal:program.goal,plan,reserve:0})
  return runWorker<Run[]>({program,plans:inputs,revision},signal)
}

// Synthetic evaluation needs raw outputs, including incorrect predictions.
// Only calculate() supplies checked answers in the owner process.
export async function probe(expression:string,rows:number[][],signal?:AbortSignal){
  requireThat(typeof expression==='string'&&expression.length<=100&&Array.isArray(rows)&&rows.length>0&&rows.length<=128)
  return runWorker<number[]>({expression,rows},signal)
}

export async function calculate(operation:Operation,rows:number[][],signal?:AbortSignal){
  requireThat(Array.isArray(rows)&&rows.length>0&&rows.length<=128)
  for(const args of rows)checkInput(operation,args)
  const batch=structuredClone(rows)
  const results=await probe(formula(operation),batch,signal)
  signal?.throwIfAborted()
  requireThat(results.length===batch.length&&results.every((n,i)=>certified(operation,batch[i],n)),
    'This calculation failed its independent check. No result was applied.')
  return results
}

export async function runCases(program:Method,inputs:Signal[],signal?:AbortSignal){
  requireThat(Array.isArray(inputs)&&inputs.length<=128&&inputs.every(x=>signals.includes(x)))
  const cases=parseMethod(program)
  const labels=await runWorker<Label[]>({cases,inputs},signal)
  signal?.throwIfAborted()
  requireThat(Array.isArray(labels)&&labels.length===inputs.length)
  return labels
}

async function runWorker<T>(workerData:object,signal?:AbortSignal){
  signal?.throwIfAborted()
  const worker=new Worker(new URL('./worker.ts',import.meta.url),{
    workerData,env:{},execArgv:[],
    resourceLimits:{maxOldGenerationSizeMb:32,maxYoungGenerationSizeMb:8,stackSizeMb:2}
  })
  const deadline=AbortSignal.timeout(3000)
  const stop=signal?AbortSignal.any([signal,deadline]):deadline
  try{
    return await new Promise<T>((resolve,reject)=>{
      const abort=()=>reject(new Error('Tool execution stopped.'))
      stop.addEventListener('abort',abort,{once:true})
      worker.once('error',abort)
      worker.once('exit',()=>{stop.removeEventListener('abort',abort);abort()})
      worker.once('message',resolve)
    })
  }finally{await worker.terminate()}
}

export class Disagreement extends Blocked {}
// Expose only a checked answer. Generated code never decides eligibility.
export async function invoke(req:Request,program?:Program,revision:Revision=1,signal?:AbortSignal){
  signal?.throwIfAborted()
  const plan=available(req)
  const expected=reference(plan,req.goal)
  if(!program)return {answer:expected,work:0}
  requireThat(program.goal===req.goal)
  const [result]=await isolated(program,[plan],revision,signal)
  signal?.throwIfAborted()
  if(result.choice!==expected.choice)throw new Disagreement('Tool disagreement. No result was applied.')
  return {answer:{...expected,choice:result.choice},work:result.work}
}

export function scenarios(seed:number,n:number){
  function draw(limit:number){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return Math.floor(limit*seed/4294967296)
  }
  return Array.from({length:n},(_,i):Plan=>({
    budget:i%13===0?0:22+draw(25),
    rows:Array.from({length:4},()=>Array.from({length:4},()=>
      i%17===0?[0,5]:draw(8)===0?null:[2+draw(13),1+draw(32)]))
  }))
}
export async function evaluate(program:Program,revision:Revision,signal?:AbortSignal){
  const plans=scenarios(10807,64)
  const results=await isolated(program,plans,revision,signal)
  requireThat(results.length===plans.length&&results.every((r,i)=>r.choice===reference(plans[i],program.goal).choice),
    'This program failed independent checks. It was not installed.')
  return {cases:results.length,work:results.reduce((n,r)=>n+r.work,0)}
}

import {blankOf,type Table,type Sheet,type Analysis} from './sheet.ts'

export async function analyze(program:Sheet,table:Table,signal?:AbortSignal):Promise<Analysis>{
  const snapshot=structuredClone({program,table})
  requireThat(JSON.stringify(snapshot.program.columns)===JSON.stringify(snapshot.table.columns),
    'Keep exactly the same column names and order.')
  const sheet=blankOf(snapshot.program)
  const results=await runWorker<number[][]>({sheet,table:snapshot.table},signal)
  signal?.throwIfAborted()
  requireThat(results.length===sheet.formulas.length&&results.every(row=>
    (row.length===1||row.length===snapshot.table.rows.length)&&row.every(Number.isFinite)))
  return {program:snapshot.program,results}
}
