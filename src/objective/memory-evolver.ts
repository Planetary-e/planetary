import { leadingRecord,type Qualification } from './qualification.ts'
import { assessTask,screeningFor } from './task-map.ts'
import type { Assignment } from './engines.ts'
import { topicGap } from './memory-context.ts'
import type { Finding } from './memory-reader.ts'
import { createHmac,randomBytes,randomUUID } from 'node:crypto'
import { hour,requireThat } from '../policy.ts'
import type { Note } from './contract.ts'
import { lookupNotes,signals,type Weights } from './selection.ts'
import { words } from './owner.ts'

export type MemoryStudyView={
  version:string,until:number,weights:Weights,phase:'learning'|'testing'|'ready'|'active'|'withdrawn',
  pilot?:{engine:string,stats:Qualification,baselineHits:number}
  context?:{minimum:number,engine:string,lastCheck?:{before:boolean,after:boolean}}
  trained:number,checks:number,wins:number,monitored:number
}
export type MemoryStudy=MemoryStudyView&{since:number,last:number,key:string,tags:string[],dependencies:string[]}

// Recommend a diagnostic only. The two training examples, approval gates
// and private project scores are never evidence of general model ability.
export function nextMemoryCheck(s:MemoryStudy,a:Assignment){
  if(s.pilot){
    const gap=assessTask('plainGap',{...a,memory:'gemma'})
    return 'Quick correctly asked for clarification in '+gap.score+' of '+gap.evidence!.total+
      ' fictional cases with insufficient evidence. Check for conflicts even when a record matches the question.'
  }
  if(!s.context)return 'Check the first result on a new question. Ranking alone cannot validate an answer.'
  if(s.phase==='withdrawn'){
    if(s.context.lastCheck?.before&&!s.context.lastCheck.after)
      return 'The original answer passed. Check whether a topic changed which evidence was shown.'
    return 'Inspect the original records and the answer separately before starting another trial.'
  }
  const single=assessTask('single',a)
  if(single.status==='manual')return 'Review the records yourself.'
  if(single.status==='unknown')return 'Test a one-record question first. This setting lacks a matched reference.'
  if(single.status==='misses'){
    const screen=single.selected==='thinking'&&screeningFor('contextRead')?.find(
      row=>row.model==='gemma'&&row.effort==='medium')
    return 'Check the copied words and the citation separately. This setting missed some one-record questions.'+
      (screen&&screen.critical>0?' In a separate three-record test, the citations differed from the expected sources. Check which sources are needed to identify the right person or group.':'')
  }
  return 'Check whether a topic helps on a new record. A single correct citation cannot establish a link between two records.'
}

export function describeStudy(s:MemoryStudy):MemoryStudyView{
  const {version,until,weights,phase,trained,checks,wins,monitored}=s
  return {version,until,weights,phase,trained,checks,wins,monitored,...(s.pilot?{pilot:structuredClone(s.pilot)}:{}),...(s.context?{context:structuredClone(s.context)}:{})}
}
export function liveStudy(s:MemoryStudy,now:number){
  return s.since<=s.last&&s.last<=now&&now<s.until&&s.until<=s.since+7*24*hour
}
export function startStudy(now:number):MemoryStudy{
  return {version:randomUUID(),since:now,last:now,until:now+7*24*hour,phase:'learning',
    weights:[0,0,0,0],trained:0,checks:0,wins:0,monitored:0,
    key:randomBytes(32).toString('hex'),tags:[],dependencies:[]}
}

function registerExample(s:MemoryStudy,notes:Note[],question:string,wanted:Note,now:number,gap=false){
  const query=[...words(question)].sort()
  requireThat(query.length,'Include a distinctive word in your question.')
  if(s.phase!=='active'){
    const hash=(x:string)=>createHmac('sha256',s.key).update(x).digest('hex')
    const tags=[hash(JSON.stringify(query)),...(gap?[]:[hash(wanted.text)])]
    requireThat(!tags.some(t=>s.tags.includes(t)),'Use a new question and a different target record.')
    requireThat(s.tags.length<48,'This trial is full. Clear it to start again.')
    s.tags.push(...tags)
  }
  s.last=now
  s.until=Math.min(s.until,...notes.map(n=>Math.min(n.until,n.validUntil??n.until)))
  s.dependencies=[...new Set([...s.dependencies,...notes.map(n=>n.id)])]
}

// Learn only ordering. No model, original query, copied words, authority,
// outside contacts or cross-project examples. Freeze before testing.
export function teach(s:MemoryStudy,pool:Note[],project:string,question:string,target:string,now:number){
  const notes=pool.filter(n=>n.project===project)
  const wanted=notes.find(n=>n.id===target)
  const first=lookupNotes(notes,question,project,false)[0]
  requireThat(!s.context&&!s.pilot&&liveStudy(s,now)&&wanted&&s.phase!=='withdrawn'&&s.phase!=='ready')
  registerExample(s,notes,question,wanted,now)
  if(s.phase==='learning'){
    requireThat(first&&first!==wanted,'The original search already puts that record first.')
    const before=signals(first,question),after=signals(wanted,question)
    requireThat(after.some((v,i)=>v>before[i]),'These signals cannot distinguish your choice.')
    for(let i=0;i<after.length;i++)s.weights[i]+=Math.max(0,after[i]-before[i])
    if(++s.trained===2)s.phase='testing'
    return
  }
  const candidate=lookupNotes(notes,question,project,false,s.weights)[0]
  if(s.phase==='active'){
    s.monitored++
    if(candidate!==wanted)s.phase='withdrawn'
    return
  }
  s.checks++
  if(candidate!==wanted)s.phase='withdrawn'
  else if(first!==wanted&&++s.wins>=2)s.phase='ready'
}

// A second trial shares the lifecycle of the original order experiment.
// The two methods never run together. Only the threshold is fitted.
export function prepareContextCheck(s:MemoryStudy,pool:Note[],project:string,question:string,target:string,now:number){
  requireThat(s.context&&liveStudy(s,now)&&(s.phase==='learning'||s.phase==='testing'))
  const notes=pool.filter(n=>n.project===project)
  const wanted=notes.find(n=>n.id===target&&n.state==='confirmed'&&!n.claim)
  requireThat(wanted,'Choose an eligible project note.')
  const gap=topicGap(wanted,question)
  if(s.phase==='learning')requireThat(gap>0,'Choose a note whose topic adds a word from your question.')
  registerExample(s,notes,question,wanted,now)
  if(s.phase==='learning'){
    s.context.minimum=Math.min(s.context.minimum||3,gap)
    if(++s.trained===2)s.phase='testing'
    return
  }
  return wanted
}

export function scoreContext(s:MemoryStudy,original:Finding,candidate:Finding,id:string,answer:string){
  requireThat(s.context&&s.phase==='testing')
  const correct=(f:Finding)=>'answer' in f&&f.ids.length===1&&f.ids[0]===id&&f.answer===answer
  const before=correct(original),after=correct(candidate)
  s.checks++
  if(!after)s.phase='withdrawn'
  else if(!before&&++s.wins>=2)s.phase='ready'
  s.context.lastCheck={before,after}
}

// A trial never stores a raw challenge or owner answer. The keyed tags
// reject training questions on reuse and duplicate leads in the first three checks.
export function registerReaderExample(s:MemoryStudy,notes:Note[],question:string,now:number){
  requireThat(s.pilot&&liveStudy(s,now)&&(s.phase==='testing'||s.phase==='active'))
  const query=words(question)
  const lead=notes[leadingRecord(question,notes.map(n=>n.text))]
  requireThat(lead)
  if(s.phase==='testing')registerExample(s,notes,question,lead,now,s.pilot.stats.checks===3)
  else{
    const tag=createHmac('sha256',s.key).update(JSON.stringify([...query].sort())).digest('hex')
    requireThat(!s.tags.includes(tag),'Try a different question from the trial.')
    registerExample(s,notes,question,lead,now)
  }
}
