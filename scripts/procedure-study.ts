// EXP-102. No external calls. Development examples stay out of scoring.
import { readFileSync } from 'node:fs'
import { guide } from '../src/guidance.ts'
import { current, edit, portfolio, type Portfolio } from '../src/first-owner.ts'
import { design, ends, fixed, original, parseProcedure, order, topic, topics, type Example, type Procedure } from '../src/procedure.ts'
import { proposal } from '../src/evolution.ts'
import { rehearsal } from '../src/procedure-rehearsal.ts'
import { hour, requireThat } from '../src/policy.ts'

const raw=JSON.parse(readFileSync(new URL('../benchmarks/procedure-frontier-v1.json',import.meta.url),'utf8'))
const [cold,taught,reflected]=raw.rows.map((v:{plan:unknown})=>parseProcedure(v.plan)) as Procedure[]
requireThat(JSON.stringify(taught)===JSON.stringify(proposal))
const start=1820000000000
const reverse=fixed('last','last')
const words={permission:'Permit',people:'Team',resources:'Equipment',timing:'Schedule',other:'Drawing'}

// Each synthetic owner has a separate workspace. Use the same editing API
// as the browser. Outside and urgency are properties of the current offer.
export function review(p:Portfolio,x:Example,n:number){
  const i=x.urgent?1:0,slot=x.outside?(i===1?2:1):0
  const now=start+n
  // New independent fictional quote. Reset only the fixture offer, preserving
  // the protected trial and routing all evidence through the real edit.
  const source=portfolio(start).projects[i].offers[slot]
  p=edit(p,i,{kind:'quote',slot,name:'New offer '+n,base:60,fee:10,hours:2,reach:50,source:'Review'},now)
  if(x.outside)Object.assign(p.projects[i].offers[slot],{needs:source.needs,stale:x.stale})
  return edit(p,i,{kind:'addEvidence',slot,approved:true,items:x.topics.map((t,j)=>({
    claim:words[t]+' '+n+' '+j,state:x.answers[j]==='unseen'?'unknown' as const:x.answers[j]}))},now)
}

export function train(rows:Example[],auto=true){
  let p=edit(portfolio(start),0,{kind:'startEvolution',tour:false,approved:true,auto},start)
  for(const [i,x] of rows.entries())p=review(p,x,i)
  requireThat(JSON.stringify(p.evolution!.history.map(x=>[x.topics,x.answers,x.outside,x.urgent]))===
    JSON.stringify(rows.map(x=>[x.topics,x.answers,x.outside,x.urgent])))
  return p
}

// Independent scoring from the hidden answer key. No learner feedback from
// the transfer bank, including during the changed and returning conditions.
function grade(plan:Procedure,x:Example){
  const [a,b]=order(plan,x)
  requireThat(a!==b&&x.answers[a]&&x.answers[b])
  const first=x.answers[a]==='no'
  return {hit:first||x.answers[b]==='no',answers:first?1:2}
}

export function bank(seed=102){
  const draw=(n:number)=>Math.floor(((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)*n)
  function shuffle<T>(values:readonly T[]){
    const copy=[...values]
    for(let i=copy.length-1;i>0;i--){
      const j=draw(i+1)
      ;[copy[i],copy[j]]=[copy[j],copy[i]]
    }
    return copy
  }
  return Array.from({length:48},(_,owner)=>{
    const risks=shuffle(topics)
    function sample(n:number,drift=false):Example{
      const outside=n%2===0,urgent=n%4<2
      const context=owner%3===0?outside:owner%3===1?urgent:true
      const branch=context!==drift?0:2
      const checks=shuffle(topics)
      const blocked=risks[branch+Math.floor(n/4)%2]
      return {outside,urgent,stale:outside&&n%4===0,topics:checks,
        answers:checks.map(t=>t===blocked?'no':'yes')}
    }
    const make=(count:number,offset:number,drift=false)=>Array.from({length:count},(_,i)=>sample(i+offset,drift))
    const fit=make(8,0),later=[sample(8),sample(9),sample(14),sample(15)]
    const transfer=make(8,16),changed=make(8,24,true),returning=make(8,32)
    const mixed=make(8,40).map((x,i)=>{
      if(i%4===0)x.answers.fill('yes')
      if(i%4===1)x.answers[draw(5)]='no'
      if(i%4===2)x.answers=shuffle(x.answers)
      return x
    })
    return {fit,later,transfer,changed,returning,mixed}
  })
}
function measure(groups:ReturnType<typeof bank>){
  let accepted=0
  const totals:Record<string,Record<string,{resolved:number,answers:number,gains:number,losses:number}>>={}
  for(const g of groups){
    const p=train([...g.fit,...g.later])
    const candidate=p.evolution!.generations[0]
    const passed=candidate.status==='active'
    if(passed)accepted++
    const recent=g.later.at(-1)!
    const remember=recent.topics[recent.answers.indexOf('no')]
    const plans={original,ends,reverse,recent:fixed(remember,'first'),uniform:candidate.simple,
      cold,taught,reflected,local:design(g.fit).plan,withSeed:candidate.plan,governed:passed?candidate.plan:original}
    for(const period of ['transfer','changed','returning','mixed'] as const){
      const bucket=totals[period]??={}
      let last=false
      for(const x of g[period]){
        const before=grade(original,x)
        for(const [name,plan] of Object.entries({...plans,switch:last?reverse:original})){
          const r=grade(plan,x)
          const b=bucket[name]??={resolved:0,answers:0,gains:0,losses:0}
          b.resolved+=+r.hit
          b.answers+=r.answers
          if(r.hit&&!before.hit)b.gains++
          if(!r.hit&&before.hit)b.losses++
          if(name==='switch'&&!r.hit)last=!last
        }
      }
    }
  }
  return {profiles:groups.length,accepted,perPeriod:groups.length*8,totals}
}
function matched(groups:ReturnType<typeof bank>){
  const trials=JSON.parse(readFileSync(new URL('../benchmarks/procedure-matched-v1.json',import.meta.url),'utf8'))
  return groups.slice(0,3).map((g,i)=>{
    const frontier=parseProcedure(trials.rows[i].plan)
    const local=design(g.fit).plan
    const score=(plan:Procedure)=>[g.transfer,g.changed,g.mixed].map(set=>set.filter(x=>grade(plan,x).hit).length)
    return {frontier:score(frontier),local:score(local)}
  })
}

// The learner sees full reviews only AFTER the attempted decision. This
// isolates withdrawal, replacement and returning conditions from fixed replay.
function monitor(groups:ReturnType<typeof bank>){
  let withdrawn=0,replaced=0,secondWithdrawals=0
  const windows=Array.from({length:5},()=>({active:0,settled:0,first:0,ends:0,frozen:0}))
  for(const g of groups){
    let p=train([...g.fit,...g.later])
    const first=p.evolution!.generations[0]
    const frozen=first.status==='active'?first.plan:original
    const drift=g.changed.concat(g.changed.map(x=>({...x,topics:x.topics.slice().reverse(),answers:x.answers.slice().reverse()})))
    for(const [i,x] of drift.concat(g.returning.slice(0,4)).entries()){
      const lab=p.evolution!,generation=lab.generations.at(-1)!
      const active=!lab.stopped&&generation.status==='active'
      const w=windows[Math.floor(i/4)]
      w.active+=+active
      w.settled+=+grade(active?generation.plan:original,x).hit
      w.first+=+grade(original,x).hit
      w.ends+=+grade(ends,x).hit
      w.frozen+=+grade(frozen,x).hit
      p=review(p,x,12+i)
    }
    const [a,b]=p.evolution!.generations
    if(a.status==='reverted')withdrawn++
    if(b?.status==='active'||b?.status==='reverted')replaced++
    if(b?.status==='reverted')secondWithdrawals++
  }
  return {withdrawn,replaced,secondWithdrawals,windows}
}

const domains=[
  ['Workshop','Permit approved','Host confirmed','Room booked','Date agreed','Agenda ready'],
  ['Software release','License approved','Maintainer confirmed','Tools available','Delivery scheduled','Build verified'],
  ['Collective purchase','Consent given','Volunteer confirmed','Budget allocated','Deadline agreed','Warranty included']
]
// Natural words are projected by the actual owner process. The answer
// key and intended topics remain in the synthetic evaluator.
function language(groups:ReturnType<typeof bank>){
  return domains.map(([domain,...terms])=>{
    let resolved=0,first=0,endsCount=0,answers=0,applied=0
    for(const g of groups){
      const initial=train([...g.fit,...g.later])
      for(const x of g.transfer){
        // Isolated evaluation from the same frozen owner, no carryover.
        const i=x.urgent?1:0,slot=x.outside?(i===1?2:1):0,now=start+15
        let p=edit(initial,i,{kind:'quote',slot,name:domain,base:60,fee:10,hours:2,reach:50,source:'Local review'},now)
        if(x.outside)Object.assign(p.projects[i].offers[slot],{needs:'Contributor check',stale:x.stale})
        p=edit(p,i,{kind:'addEvidence',slot,approved:true,items:x.topics.map(t=>({
          claim:terms[topics.indexOf(t)],state:'unknown' as const}))},now)
        first+=+grade(original,x).hit
        endsCount+=+grade(ends,x).hit
        for(let n=0;n<2;n++){
          const v=current(p,i,now),config=guide(p,i,v,now),q=config.question
          requireThat(q&&v.ask?.i===slot)
          if(!n&&config.evolved)applied++
          const state=x.answers[q.item]
          requireThat(state!=='unseen')
          p=edit(p,i,{kind:'answerEvidence',slot,...q,state,approved:true},now)
          answers++
          if(state==='no'){resolved++;break}
        }
        requireThat(!p.projects[i].decision&&current(p,i,now).best?.i!==slot)
      }
    }
    return {domain,attempts:groups.length*8,resolved,first,ends:endsCount,answers,applied}
  })
}
// Same twelve reviews as the complete-label arm. Reveal only what the
// application actually asks, through the first failed condition.
function ordinary(groups:ReturnType<typeof bank>){
  let complete=0,partial=0,answers=0,generated=0,adopted=0,settled=0,transfer=0,shadow=0,completeOnlyGenerated=0
  for(const g of groups){
    let p=train([])
    for(const [j,x] of [...g.fit,...g.later].entries()){
      const i=x.urgent?1:0,slot=x.outside?(i===1?2:1):0,now=start+j
      p=edit(p,i,{kind:'quote',slot,name:'Review '+j,base:60,fee:10,hours:2,reach:50,source:'Local review'},now)
      if(x.outside)Object.assign(p.projects[i].offers[slot],{needs:'Contributor check',stale:x.stale})
      p=edit(p,i,{kind:'addEvidence',slot,approved:true,items:x.topics.map(t=>({
        claim:words[t],state:'unknown' as const}))},now)
      for(let n=0;n<x.topics.length;n++){
        const v=current(p,i,now),q=guide(p,i,v,now).question
        requireThat(q&&v.ask?.i===slot)
        const state=x.answers[q.item]
          requireThat(state!=='unseen')
        p=edit(p,i,{kind:'answerEvidence',slot,...q,state,approved:true},now)
        answers++
        if(state==='no'){
          if(n<2)settled++
          break
        }
      }
    }
    const e=p.evolution!
    complete+=e.history.filter(row=>!row.answers.includes('unseen')).length
    partial+=e.history.filter(row=>row.answers.includes('unseen')).length
    if(e.history.filter(row=>!row.answers.includes('unseen')).length>=8)completeOnlyGenerated++
    if(e.generations.length)shadow+=g.transfer.filter(row=>grade(e.generations[0].plan,row).hit).length
    const plan=e.generations[0]?.status==='active'?e.generations[0].plan:original
    transfer+=g.transfer.filter(row=>grade(plan,row).hit).length
    if(e.generations.length)generated++
    if(e.generations.at(-1)?.status==='active')adopted++
  }
  return {profiles:groups.length,complete,partial,answers,completeOnlyGenerated,generated,adopted,settled,transfer,shadow}
}
function blind(){
  const raw=JSON.parse(readFileSync(new URL('../benchmarks/procedure-blind-v1.json',import.meta.url),'utf8'))
  const tally={cases:0,first:0,ends:0,reverse:0,procedure:0,unguarded:0,fallback:0,cold:0,answers:0,other:0}
  const p=train(rehearsal())
  requireThat(p.evolution!.generations[0].status==='active')
  for(const sample of raw.content.cases){
    const checks:string[]=sample.checks
    requireThat(checks.length===5&&Number.isInteger(sample.rejected)&&!!checks[sample.rejected])
    const x:Example={outside:sample.outside,urgent:sample.urgent,stale:false,
      topics:checks.map(topic),answers:checks.map((_,i)=>i===sample.rejected?'no':'yes')}
    const now=start+20,i=sample.urgent?1:0,slot=sample.outside?(i===1?2:1):0
    let copy=edit(p,i,{kind:'quote',slot,name:sample.title,base:60,fee:10,hours:2,reach:50,source:'Scenario'},now)
    if(sample.outside)copy.projects[i].offers[slot].needs='Independent confirmation'
    copy=edit(copy,i,{kind:'addEvidence',slot,items:checks.map(claim=>({claim,state:'unknown'})),approved:true},now)
    tally.cases++
    tally.other+=x.topics.filter(t=>t==='other').length
    tally.first+=+grade(original,x).hit
    tally.ends+=+grade(ends,x).hit
    tally.reverse+=+grade(reverse,x).hit
    tally.unguarded+=+grade(p.evolution!.generations[0].plan,x).hit
    tally.cold+=+grade(cold,x).hit
    for(let n=0;n<2;n++){
      const v=current(copy,i,now),config=guide(copy,i,v,now),q=config.question
      requireThat(q&&v.ask?.i===slot)
      if(!n&&!config.evolved)tally.fallback++
      const state=x.answers[q.item]
      requireThat(state!=='unseen')
      copy=edit(copy,i,{kind:'answerEvidence',slot,...q,state,approved:true},now)
      tally.answers++
      if(state==='no'){tally.procedure++;break}
    }
  }
  return tally
}
export function procedureStudy(){
  const groups=bank()
  const demo=rehearsal()
  const confirmation=bank(6219)
  return {teachingCases:demo.length,personal:measure(groups),matched:matched(groups),
    ordinary:ordinary(groups),ordinaryRepeat:ordinary(bank(81346)),monitoring:monitor(confirmation),language:language(confirmation),blind:blind()}
}
if(import.meta.main)console.log(JSON.stringify(procedureStudy(),null,2))
