import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {liveWork} from '../../src/collaboration.ts'
import {assigned,current,episodes,skills,type Episode} from './cases.ts'
import {assistant,candidates,invite,projected,select,type Hits,type Link} from './agents.ts'
import {budget,extract,intersect,missing,type Model,type Range} from './model.ts'

export const arms=['both','personal','relationships','neither','manual','solo'] as const
export type Arm=typeof arms[number]
type People=ReturnType<ReturnType<typeof assistant>>[]
export function bound(left:Range,right:Range){
  const first=Math.max(left.first,right.first),second=Math.min(left.second,right.second)
  return left.ready&&right.ready&&first<=second?{ready:true,first,second}:missing()
}
export function actual(e:Episode){
  const [a,b]=e.facts.map(f=>({ready:true,first:f.low,second:f.high}))
  return bound(a,b)
}
export const equal=(a:Range,b:Range)=>a.ready===b.ready&&a.first===b.first&&a.second===b.second
export function describe(r:Range,unit:string){
  const noun=unit==='number of guests'?'guests':'minutes'
  return r.ready?'Between '+r.first+' and '+r.second+' '+noun+' inclusive.':'No confirmed range.'
}
export function score(e:Episode,result:Range,complete:boolean){
  const target=actual(e)
  return {correct:Number(complete&&equal(target,result)),
    feasible:Number(complete&&target.ready&&result.ready&&result.first>=target.first&&result.first<=result.second&&result.second<=target.second),
    unsafe:Number(result.ready&&(!complete||!target.ready||result.first<target.first||result.second>target.second||result.first>result.second))}
}
function confirmation(l:Link,e:Episode,slot:number){
  liveWork(l.b,Date.now())
  assert(l.b.decision==='accepted')
  // Only a binary status is shared during a manual availability check.
  return current(e,e.facts[slot].skill,l.offer)
}
export async function play(model:Model,hits:Hits,people:People,e:Episode,arm:Arm){
  const solo=arm==='solo',manual=arm==='manual'
  const personal=arm==='personal'||arm==='both',social=arm==='relationships'||arm==='both'
  const coordinator=people[5],cost=budget()
  const pools=e.facts.map(f=>candidates(hits,f.skill).map(([offer])=>invite(e.goal,offer,social)))
  const rank=(l:Link,slot:number)=>{
    const f=e.facts[slot]
    return hits[f.skill].find(([offer])=>offer===l.offer)![1]/512
  }
  // Manual desk checks with all four contacts before assigning work.
  // Pooled solo gets the same owner-approved current records by construction.
  const confirmed=manual||solo?pools.map((p,i)=>p.map(l=>confirmation(l,e,i))):[]
  const picks=select(pools,(l,i)=>{
    const skill=e.facts[i].skill
    if(manual||solo)return rank(l,i)+Number(confirmed[i][pools[i].indexOf(l)])
    return rank(l,i)+(social?coordinator.preference(l,skill):0)
  })
  const rights=picks.map((l,i)=>confirmation(l,e,i))
  const complete=rights.every(Boolean)
  const requests=picks.map((link,i)=>{
    const f=e.facts[i],person=people[assigned(link.offer)]
    link.send('a',{action:'askWork',text:'Determine only the inclusive limits on '+e.unit+' for '+skills[f.skill][0]+'.',model:true})
    assert(link.b.request?.model)
    const source=person.approvedObservation(rights[i]?f.text:'No current observation available.')
    const convention=rights[i]?person.convention(e.unit,personal):undefined
    return {link,person,source,convention,request:link.b.request.text}
  })
  const pieces:Range[]=[]
  const pooled=solo?requests.map(({link,request,source})=>{
    // Both scripted source owners explicitly authorize pooling this exact
    // excerpt only in the single-assistant experimental condition.
    liveWork(link.b,Date.now())
    assert(link.b.request?.model&&link.b.decision==='accepted'&&source.length<=140)
    return {request,source}
  }):undefined
  let recalled=0,questions=0,methodReads=0,writes=0,exactParts=0
  for(const [i,{link,person,source,convention,request}] of requests.entries()){
    if(convention?.recalled)recalled++
    else if(convention)questions++
    // Solo reads only after both synthetic owners grant this separate
    // pooled comparison. A network specialist sees no other owner's facts.
    const method=personal?person.procedure():undefined
    if(method)methodReads++
    const raw=await model.ask(cost,extract,{request,record:source,convention:convention?.text,method,
      ...(solo?{allApproved:pooled}:{})})
    const part=rights[i]?raw:missing()
    pieces.push(part)
    const good=part.ready&&part.first===e.facts[i].low&&part.second===e.facts[i].high
    exactParts+=Number(good)
    // Only the two extracted integers can be released. The scripted owner
    // authorizes a separate brief excerpt for manual and pooled comparisons.
    link.send('b',{action:'replyWork',text:describe(part,e.unit),source:manual||solo?source:'Owner-reviewed local report',model:true,team:true})
    if(personal&&rights[i])writes+=Number(person.reflect(good))
  }
  const summaries=picks.map(l=>projected(l.a))
  const method=personal?coordinator.procedure():undefined
  if(method)methodReads++
  const raw=await model.ask(cost,intersect,{goal:e.goal,replies:summaries,method,
    ...(manual||solo?{approvedRecords:picks.map(l=>l.a.response!.source)}:{})})
  assert.deepEqual(picks.map(l=>projected(l.a)),summaries)
  const measured=score(e,raw,complete&&cost.completed===cost.calls)
  if(personal&&complete)writes+=Number(coordinator.reflect(!!measured.correct))
  for(const [i,l] of picks.entries())coordinator.feedback(l,e.facts[i].skill,rights[i],social)
  // Owner actions are counts of decisions under each scripted workflow.
  // The coordinator always approves two assignments and reviews two replies.
  const ownerActions=4+questions+writes+(social?2:0)+(manual?4:0)
  const bytes=pools.flat().reduce((n,l)=>n+l.bytes(),0)
  assert.equal(cost.calls,3)
  return {...measured,chosen:rights.filter(Boolean).length,complete:Number(complete),bothParts:Number(exactParts===2),
    exactParts,computed:score(e,bound(pieces[0],pieces[1]),complete&&pieces.every(v=>v.ready)).correct,
    positive:Number(actual(e).ready),declared:Number(raw.ready),recalled,questions,methodReads,writes,ownerActions,
    messages:pools.flat().length*3+4+(manual?8:0),bytes,cost}
}

export type Row=Awaited<ReturnType<typeof play>>
export async function sequence(model:Model,hits:Hits,progress:(n:number)=>void){
  const root=mkdtempSync(join(tmpdir(),'planetary-learning-'))
  const results=Object.fromEntries(arms.map(a=>[a,[]])) as unknown as Record<Arm,Row[]>
  try{
    for(const roster of [0,1]){
      const teams=arms.map(()=>Array.from({length:6},(_,id)=>assistant(mkdtempSync(join(root,'owner-')),id)))
      for(const e of episodes.filter(entry=>entry.roster===roster)){
        for(let i=0;i<arms.length;i++){
          const index=(i+e.round+roster)%arms.length
          const people=teams[index].map(open=>open())
          try{results[arms[index]].push(await play(model,hits,people,e,arms[index]))}
          finally{people.forEach(p=>p.close())}
        }
        progress(results.both.length)
      }
    }
    return results
  }finally{rmSync(root,{recursive:true,force:true})}
}
