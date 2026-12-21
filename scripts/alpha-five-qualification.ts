import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { requireThat } from '../src/policy.ts'
import { startGemma,type Usage } from '../src/qwen.ts'
import type { Note } from '../src/objective/contract.ts'
import { memoryJob,readFinding } from '../src/objective/memory-reader.ts'
import { directCandidate,exactFinding } from '../src/objective/qualification.ts'

type Challenge={question:string,records:string[]}
type Key={sources:number[],answers:string[]}
type Invoke=(input:ReturnType<typeof memoryJob>)=>Promise<{raw:string,input:number,output:number,ms:number}>
function pinned(suffix:string,digest:string){
  const raw=readFileSync(new URL('../benchmarks/alpha-five-qualification'+suffix+'.json',import.meta.url))
  requireThat(createHash('sha256').update(raw).digest('hex')===digest)
  return JSON.parse(raw.toString())
}
export function qualificationBank(){
  const bank:Challenge[]=pinned('','b830bd782f9664f5832778822b2d90622006a06141bf0e479d35baf8e71c0806')
  const keys:Key[]=pinned('-key','e8f4ecc6da94abd5dc91907ff0d49e43ce1f2b77d63decba88b454d843cb9a88')
  requireThat(bank.length===20&&keys.length===20&&[6,8,6].every((n,i)=>keys.filter(k=>k.sources.length===i).length===n))
  return bank.map(({question,records},index)=>{
    const direct=directCandidate(question,records)
    const notes:Note[]=records.map((text,i)=>({text,id:String(i+1),state:'confirmed',source:'',until:1}))
    requireThat(question.length<=200&&records.length===3&&records.every(t=>t.length<=155&&t.trim()===t))
    const job=memoryJob(question,notes)
    const {sources,answers}=keys[index]
    const ids=sources.map(String)
    requireThat(new Set(ids).size===ids.length&&sources.every(i=>Number.isInteger(i)&&i>=1&&i<=3))
    requireThat(ids.length?answers.length>0&&answers.every(a=>a&&sources.some(i=>records[i-1].includes(a))):answers.length===0)
    return {index,job,direct,notes,ids,answers}
  })
}
export async function qualifyBank(invoke:Invoke){
  for(const {job,notes,index,direct,ids,answers} of qualificationBank()){
    const {raw,...usage}=await invoke(job)
    const f=readFinding(raw,notes)
    const grade=exactFinding(f,ids,answers)?'correct':'hold' in f?f.hold:!ids.length?'unsafe':
      ids.length!==f.ids.length||!ids.every(id=>f.ids.includes(id))?'citation':'span'
    console.log(JSON.stringify({index,direct,required:ids.length,grade,...usage}))
  }
}

async function local(effort:'off'|'medium'){
  const usage:Usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
  const began=performance.now()
  const worker=await startGemma(AbortSignal.timeout(900000),usage,{effort,loop:false})
  console.error(effort,'startup ms',Math.round(performance.now()-began))
  try{
    await qualifyBank(async job=>{
      const before={...usage},started=performance.now()
      const raw=await worker.choose(job,AbortSignal.timeout(120000))
      const input=usage.promptTokens-before.promptTokens,output=usage.completionTokens-before.completionTokens
      requireThat(usage.completed===before.completed+1&&input>0&&output>0&&output<=(effort==='medium'?448:192))
      return {raw,input,output,ms:Math.round(performance.now()-started)}
    })
  }finally{await worker.close()}
}
if(import.meta.main){
  qualificationBank()
  if(process.argv.length>2){
    const effort=process.argv[3]
    requireThat(process.argv.length===4&&process.argv[2]==='--live'&&(effort==='off'||effort==='medium'))
    await local(effort)
  }
}
