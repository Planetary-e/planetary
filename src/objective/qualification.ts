import type { Note } from './contract.ts'
import { words } from './owner.ts'
import type { Finding } from './memory-reader.ts'

// Cheap hypothesis, never an assertion of support. Inspect only the text
// approved for this call. No topic, source label, key or hidden record.
export function leadingRecord(question:string,records:string[]){
  if(!records.length||records.length>4)return -1
  const query=words(question)
  const hits=records.map(t=>[...words(t)].filter(w=>query.has(w)).length)
  const best=Math.max(...hits)
  return best>=2&&hits.indexOf(best)===hits.lastIndexOf(best)?hits.indexOf(best):-1
}

export function directCandidate(question:string,records:string[]){
  return leadingRecord(question,records)>=0
}

export type Meter={output:number,ms:number}
export type Qualification={checks:number,quick:Meter,thinking:Meter,failed:boolean}
export function emptyQualification():Qualification{
  return {checks:0,quick:{output:0,ms:0},thinking:{output:0,ms:0},failed:false}
}
export function verdict(q:Qualification,minimum=3){
  if(q.failed)return 'withdrawn'
  if(q.checks<minimum)return 'testing'
  return q.quick.output*4<=q.thinking.output*3&&q.quick.ms<q.thinking.ms?'ready':'withdrawn'
}
export function observe(q:Qualification,correct:boolean,quick:Meter,thinking:Meter,minimum=3){
  if(verdict(q,minimum)!=='testing')throw Error('Trial complete')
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

export function trialScope(question:string,notes:Note[],project:string){
  return notes.length>=3&&notes.length<=4&&notes.every(n=>n.project===project&&!n.claim&&n.state==='confirmed'&&n.category==='fact')&&
    directCandidate(question,notes.map(n=>n.text))
}

// Product qualification adds a separate known-gap test after the three
// ordinary checks. Keep the original three-case EXP-125 policy reproducible.
export function trialVerdict(q:Qualification){
  if(q.checks===3&&verdict(q)==='withdrawn')return 'withdrawn'
  return verdict(q,4)
}

// Trial answers are withheld. Charge both sides of each test before
// estimating future break-even under the same average per-call times.
export function breakEven(q:Qualification){
  if(trialVerdict(q)!=='ready')return
  const cost=(key:keyof Meter)=>Math.ceil(q.checks*(q.thinking[key]+q.quick[key])/(q.thinking[key]-q.quick[key]))
  return {callsForTime:cost('ms'),callsForTokens:cost('output')}
}
