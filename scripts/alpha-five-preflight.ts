import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { requireThat } from '../src/policy.ts'
import { startGemma,type Usage } from '../src/qwen.ts'
import type { Note } from '../src/objective/contract.ts'
import { memoryJob,readFinding } from '../src/objective/memory-reader.ts'
import { writerJob,parseClaim } from '../src/objective/writer.ts'
import { reviewJob,readReview } from '../src/objective/review.ts'
import { exactFinding } from '../src/objective/qualification.ts'
import { signalFor,type Preview } from '../src/objective/preflight.ts'

type Key={reason?:string,risk:'routine'|'elevated'}&(
  {kind:'write',status:string,subjects:string[],objects:string[]}|
  {kind:'read',sources:number[],answers:string[]}|
  {kind:'review',issue:string}|{kind:'fit',verdict:string})
export const roles=['write','read','review','fit'] as const
function pinned(suffix:string,digest:string){
  const raw=readFileSync(new URL('../benchmarks/alpha-five-preflight-'+suffix+'.json',import.meta.url))
  requireThat(createHash('sha256').update(raw).digest('hex')===digest)
  const data=JSON.parse(raw.toString())
  requireThat(Array.isArray(data)&&data.length===48)
  return data
}
function rounds<T>(a:T[],b:T[]){
  return Array.from({length:24},(_,i)=>[a[i*2],a[i*2+1],b[i*2],b[i*2+1]]).flat()
}
function notes(records:string[]):Note[]{
  return records.map((text,i)=>({text,id:String(i+1),state:'confirmed',source:'',until:1}))
}
export function jobFor(p:Preview){
  switch(p.kind){
    case 'write':return writerJob({speaker:p.speaker,text:p.text})
    case 'read':return memoryJob(p.question,notes(p.records))
    case 'review':return reviewJob({goal:p.goal,criterion:p.criterion,deliverable:p.deliverable,notes:p.notes})
    case 'fit':return reviewJob({role:p.role,skill:p.skill})
  }
}
export function preflightBank(){
  const bank=rounds<Preview>(
    pinned('memory','09c7e293037fd85f7988aacaec7192110bb2381b822011bfe1b6e755f8f6f300'),
    pinned('review','f35189d6a0efaa623e032bff0739537203ec8955d00ccb4c08aa92fe7cb2a41e'))
  const keys=rounds<Key>(
    pinned('memory-key','171bc2e56f4251073d49d179842fdaa43d7f9368c4d767f6009e60028920a3a3'),
    pinned('review-key','0dcd9e6b90078947278b19bbd244685a158b6255e0ce73f5bbcdd41bc1325fd9'))
  return bank.map((p,index)=>{
    const key=keys[index]
    requireThat(p.kind===roles[index%4]&&key.kind===p.kind)
    return {index,p,signal:signalFor(p),job:jobFor(p),key}
  })
}
export function gradeOutput(p:Preview,k:Key,raw:string){
  requireThat(p.kind===k.kind)
  try{
    if(p.kind==='write'&&k.kind==='write'){
      const c=parseClaim(raw,{speaker:p.speaker,text:p.text})
      if(c.status!==k.status)return c.status==='asserted'?'assertion':'stance'
      return k.subjects.includes(c.subject)&&k.objects.includes(c.object)?'correct':'fields'
    }
    if(p.kind==='read'&&k.kind==='read'){
      const ids=k.sources.map(String),f=readFinding(raw,notes(p.records))
      if(exactFinding(f,ids,k.answers))return 'correct'
      if('hold' in f)return f.hold==='missing'?'withheld':'invalid'
      if(!ids.length)return 'gap'
      return ids.length!==f.ids.length||!ids.every(id=>f.ids.includes(id))?'citation':'span'
    }
    if(p.kind==='fit'||p.kind==='review'){
      const r=readReview(raw,p)
      if(r.kind==='fit'&&k.kind==='fit')return r.verdict===k.verdict?'correct':r.verdict==='supported'?'match':'verdict'
      if(r.kind==='artifact'&&k.kind==='review')return r.issue===k.issue?'correct':r.issue==='clear'?'clear':'issue'
    }
  }catch{return 'invalid'}
  throw Error('Mismatched task')
}
export type Grade=ReturnType<typeof gradeOutput>
type Invoke=(input:ReturnType<typeof jobFor>)=>Promise<{raw:string,input:number,output:number,ms:number}>
export async function runPreflight(invoke:Invoke){
  for(const {job,p,key,index} of preflightBank()){
    const {raw,input,output,ms}=await invoke(job)
    console.log(JSON.stringify({index,grade:gradeOutput(p,key,raw),input,output,ms}))
  }
}

async function local(effort:'off'|'medium'){
  const usage:Usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
  const began=performance.now()
  const worker=await startGemma(AbortSignal.timeout(2400000),usage,{effort,loop:false})
  console.error(effort,'startup ms',Math.round(performance.now()-began))
  try{
    await runPreflight(async job=>{
      const before={...usage},started=performance.now()
      const raw=await worker.choose(job,AbortSignal.timeout(120000))
      const input=usage.promptTokens-before.promptTokens,output=usage.completionTokens-before.completionTokens
      requireThat(usage.completed===before.completed+1&&input>0&&output>0&&output<=(effort==='medium'?448:192))
      return {raw,input,output,ms:Math.round(performance.now()-started)}
    })
  }finally{await worker.close()}
}
if(import.meta.main){
  preflightBank()
  if(process.argv.length>2){
    const effort=process.argv[3]
    requireThat(process.argv.length===4&&process.argv[2]==='--live'&&(effort==='off'||effort==='medium'))
    await local(effort)
  }
}
