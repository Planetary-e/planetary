import { words } from './owner.ts'
import type { Finding } from './memory-reader.ts'

// Cheap hypothesis, never an assertion of support. Inspect only the text
// approved for this call. No topic, source label, key or hidden record.
export function directCandidate(question:string,records:string[]){
  if(!records.length||records.length>4)return false
  const query=words(question)
  const hits=records.map(t=>[...words(t)].filter(w=>query.has(w)).length).sort((a,b)=>b-a)
  return hits[0]>=2&&hits[0]>(hits[1]??0)
}

export type Meter={output:number,ms:number}
export type Qualification={checks:number,quick:Meter,thinking:Meter,failed:boolean}
export function emptyQualification():Qualification{
  return {checks:0,quick:{output:0,ms:0},thinking:{output:0,ms:0},failed:false}
}
export function verdict(q:Qualification){
  if(q.failed)return 'withdrawn'
  if(q.checks<3)return 'testing'
  return q.quick.output*4<=q.thinking.output*3&&q.quick.ms<q.thinking.ms?'ready':'withdrawn'
}
export function observe(q:Qualification,correct:boolean,quick:Meter,thinking:Meter){
  if(verdict(q)!=='testing')throw Error('Trial complete')
  q.checks++
  q.failed=!correct
  for(const key of ['ms','output'] as const){
    if(![quick[key],thinking[key]].every(n=>Number.isSafeInteger(n)&&n>0))throw Error('Incomplete usage')
    q.quick[key]+=quick[key]
    q.thinking[key]+=thinking[key]
  }
}

export function exactFinding(f:Finding,ids:string[],answers:string[]){
  if(!ids.length)return 'hold' in f&&f.hold==='missing'
  return 'answer' in f&&f.ids.length===ids.length&&ids.every(id=>f.ids.includes(id))&&answers.includes(f.answer)
}
