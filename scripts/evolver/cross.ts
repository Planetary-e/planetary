import { action, bounded, contract, job, readChoices, type Situation } from '../../src/evolver.ts'
import { requireThat } from '../../src/policy.ts'
import { experience } from './experience.ts'

export const development=experience.slice(0,12)
const ids=[...'abcdefghijkl']
export type Task={data:string,instructions:string,reviewBatch:true}|{data:string,instructions:string,inventReview:true}
export type Record106={model:string,effort:string,input:number,output:number,ms:number,value:string}
export function batch(rows:Situation[],procedure=''):Task{
  requireThat(rows.length===ids.length)
  const data=Object.fromEntries(rows.map((x,i)=>[ids[i],JSON.parse(job(x).data)]))
  return {reviewBatch:true,data:JSON.stringify(data),instructions:job(rows[0],procedure).instructions+
    ' Decide each independent record separately. Return one letter per corresponding key. No cross-record rules or assumptions.'}
}
export function invention(gemma:string,astra:string,previous?:string):Task{
  const left=readChoices(gemma,12),right=readChoices(astra,12)
  const data=JSON.stringify(development.map(({list,change,expected},i)=>({list,change,expected,one:left[i],two:right[i]})))
  const instructions=contract+' You are the procedure inventor. Two assistants made the recorded choices. Diagnose their mistakes privately. Invent a transferable decision procedure to append to the task for both assistants. Output one single-line instruction under 65 words. No examples, code, tools, new labels or task answers.'+
    (previous?' Invent a different approach from this first attempt. '+bounded(previous,750):'')
  return {inventReview:true,instructions,data}
}
export function parse(task:Task,answer:Record<string,unknown>){
  requireThat(Object.keys(answer).sort().join()===('reviewBatch' in task?ids.join():'procedure'))
  return 'reviewBatch' in task?ids.map(k=>action(answer[k])).join(''):bounded(answer.procedure,750)
}

// Live stages take only the stage name. The next stage always reads the
// reviewed, versioned record. A rerun cannot silently revise the inputs.
export async function runStage(
  stage:string,
  ask:(task:Task)=>Promise<Record106>,
  save:(data:Record106)=>void=record=>console.log(JSON.stringify(record))
){
  if(stage==='development'){
    save(await ask(batch(development)))
  }else if(stage==='invent'){
    const {gemma,astra}=(await import('../../benchmarks/cross-development-v1.json',{with:{type:'json'}})).default
    const first=await ask(invention(gemma.value,astra.value))
    save(first)
    const second=await ask(invention(gemma.value,astra.value,first.value))
    requireThat(first.value!==second.value)
    save(second)
  }else if(stage==='test'){
    const {schedule}=await import('./cross-plan.ts')
    for(const {block,arm,task,digest} of schedule()){
      const result={block,arm,digest,...await ask(task)}
      save(result)
    }
  }else throw new Error('Unknown stage')
}
