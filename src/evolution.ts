import type { Portfolio, Edit, Option, current } from './first-owner.ts'
import { hour, requireThat } from './policy.ts'
import { audit, design, diagnose, describe, order, original, simulate, supports, topic,
  type Example, type Procedure, type Situation } from './procedure.ts'
import { rehearsal } from './procedure-rehearsal.ts'

// Reviewed proposal from the synthetic trained arm of EXP-102.
// This is data for the local search. No runtime model access.
export const proposal:Procedure={when:'outside',yes:['permission','people'],no:['resources','timing']}
type Generation=ReturnType<typeof design>&{
  fit:number,restart?:number,fitPassed:boolean,check?:ReturnType<typeof audit>,status:'testing'|'declined'|'ready'|'active'|'reverted',
  monitored:number
}
type Source={index:number,slot:number,phase:string,done:boolean,urgent:boolean}
export type Evolution={
  version:3,start:number,until:number,last:number,auto:boolean,tour:boolean,stopped:boolean,
  history:Example[],sources:Source[],generations:Generation[],incomplete:number,outOfScope:number
}
export type EvolveEdit=
  | {kind:'startEvolution',tour:boolean,auto:boolean,approved:true}
  | {kind:'useProcedure',generation:number,approved:true}
  | {kind:'stopEvolution'} | {kind:'forgetEvolution'}

export function liveEvolution(p:Portfolio,now:number){
  const e=p.evolution
  if(e?.version===3&&now>=e.start&&now>=e.last&&now<e.until&&e.until<=e.start+24*hour)return e
}
function phase(e:Evolution){
  return e.generations.length+'-'+(e.generations.at(-1)?.status??'collect')
}
function generate(e:Evolution){
  const prior=e.generations.at(-1)
  const parents=prior?[proposal,...prior.archive.slice(0,5)]:[proposal]
  const training=e.history.slice(-8)
  const fit=design(training,parents)
  const fitPassed=audit(fit.plan,fit.simple,training).accepted
  e.generations.push({...fit,fit:e.history.length,fitPassed,status:'testing',monitored:0})
}
function rollback(e:Evolution,g:Generation){
  g.status='reverted'
  g.restart=e.history.length
  if(e.generations.length===2||e.history.length>20)e.stopped=true
}
// The candidate is frozen before four later resolved reviews. It cannot
// edit scoring or add probes to the owner's projects.
export function observe(e:Evolution,x:Example){
  if(e.stopped||e.history.length>=32)return
  e.history.push(x)
  const g=e.generations.at(-1)
  if(!g){
    if(e.history.length===8)generate(e)
  }else if(g.status==='testing'&&e.history.length===g.fit+4){
    const later=e.history.slice(g.fit)
    g.check=audit(g.plan,g.simple,later)
    if(!later.every(row=>supports(g.plan,row,e.history.slice(g.fit-8,g.fit))))g.check.accepted=false
    g.status=g.fitPassed&&g.check.accepted?(e.auto?'active':'ready'):'declined'
    if(g.status==='declined'){
      g.restart=e.history.length
      if(e.generations.length===2)e.stopped=true
    }
  }else if(g.status==='active'){
    g.monitored++
    // A verified, avoidable miss can also be exposed by a category
    // absent from all the simple controls.
    if(!simulate(g.plan,x).settled&&x.answers.includes('no'))
      rollback(e,g)
  }else if((g.status==='declined'||g.status==='reverted')&&e.generations.length===1&&g.restart!==undefined&&e.history.length===g.restart+8){
    generate(e)
  }
  if(e.history.length===32)e.stopped=true
}

export function changeEvolution(p:Portfolio,cmd:EvolveEdit,now:number){
  if(cmd.kind==='forgetEvolution'){delete p.evolution;return}
  const e=liveEvolution(p,now)
  if(cmd.kind==='startEvolution'){
    requireThat(!e&&cmd.approved===true&&typeof cmd.auto==='boolean'&&typeof cmd.tour==='boolean'&&
      !(cmd.tour&&cmd.auto),'Choose a separate private trial or a rehearsal with manual adoption.')
    const next:Evolution={version:3,start:now,until:now+24*hour,last:now,auto:cmd.auto,tour:cmd.tour,
      stopped:false,history:[],sources:[],generations:[],incomplete:0,outOfScope:0}
    if(cmd.tour)for(const x of rehearsal())observe(next,x)
    p.evolution=next
    return
  }
  requireThat(e&&!e.stopped)
  if(cmd.kind==='stopEvolution')e.stopped=true
  else{
    const g=e.generations.at(-1)
    requireThat(cmd.approved===true&&cmd.generation===e.generations.length&&g?.status==='ready'&&
      g.fitPassed&&g.check?.accepted)
    g.status='active'
  }
  e.last=now
}

function situation(o:Option,urgent:boolean):Situation{
  return {topics:o.checks!.map(v=>topic(v.claim)),outside:!!o.needs,stale:!!o.stale,urgent}
}
export function evolvedQuestion(p:Portfolio,view:ReturnType<typeof current>,now:number){
  const e=liveEvolution(p,now),g=e?.generations.at(-1),o=view.ask
  if(!e||e.stopped||g?.status!=='active'||!o?.checks||!o.evidence.question||view.project.decision||
    now>=view.project.deadline||o.checks.length<3||o.checks.some(c=>now<c.at||now>=c.until))return
  const source=e.sources.find(s=>p.projects[s.index]===view.project&&s.slot===o.i&&s.phase===phase(e))
  if(!source||source.done||source.urgent!==(view.project.deadline-now<=48*hour))return
  const x=situation(o,source.urgent)
  if(!supports(g.plan,x,e.history.slice(g.fit-8,g.fit)))return
  const pair=order(g.plan,x)
  const item=pair.find(i=>o.checks![i].state!=='yes')
  if(item!==undefined)return {item,why:describe(g.plan)}
}

// Collect only future standalone owner reviews. Incomplete histories are
// censored. Do not query another person to find an alternative outcome.
export function trackReview(p:Portfolio,index:number,cmd:Edit,now:number,standalone:boolean){
  const e=liveEvolution(p,now)
  if(!e)return
  const project=p.projects[index]
  const relevant=e.sources.filter(s=>s.index===index)
  if(cmd.kind==='revise'&&relevant.length){delete p.evolution;return}
  if(!('slot' in cmd))return
  const slot=cmd.slot
  let s=relevant.find(ref=>ref.slot===slot)
  if(cmd.kind==='quote'||cmd.kind==='offer'){
    e.sources=e.sources.filter(ref=>ref!==s)
    return
  }
  if(s&&(cmd.kind==='correctEvidence'||cmd.kind==='forgetEvidence'||cmd.kind==='addEvidence'||!standalone)){
    delete p.evolution
    return
  }
  if(!standalone||e.stopped||e.generations.at(-1)?.status==='ready')return
  if(cmd.kind!=='answerEvidence'&&cmd.kind!=='addEvidence')return
  const o=project.offers[slot],checks=o.checks!
  if(cmd.kind==='addEvidence'&&checks.length===cmd.items.length&&checks.length>=3){
    s={index,slot,phase:phase(e),done:false,urgent:project.deadline-now<=48*hour}
    e.sources.push(s)
    e.until=Math.min(e.until,project.deadline,...checks.map(v=>v.until))
  }
  if(!s||s.done||s.phase!==phase(e)||s.urgent!==(project.deadline-now<=48*hour))return
  e.last=now
  const g=e.generations.at(-1)
  if(g?.status==='active'&&!supports(g.plan,situation(o,s.urgent),e.history.slice(g.fit-8,g.fit))){
    s.done=true
    e.outOfScope++
    return
  }
  if(checks.some(v=>v.state!=='yes'&&v.state!=='no')){
    if(g?.status!=='active'&&checks.some(v=>v.state==='no')&&!checks.some(v=>v.state==='paused')){
      s.done=true
      observe(e,{...situation(o,s.urgent),answers:checks.map(v=>
        v.state==='yes'||v.state==='no'?v.state:'unseen')})
      return
    }
    if(g?.status==='active'&&checks.some(v=>v.state==='no')&&!checks.some(v=>v.state==='paused')){
      const pair=order(g.plan,situation(o,s.urgent))
      // If both proposed probes are confirmed and a different check
      // actually failed, the miss is known even with other checks open.
      if(pair.every(i=>checks[i].state==='yes'))rollback(e,g)
    }
    if(checks.some(v=>v.state==='no'||v.state==='paused')){
      s.done=true
      e.incomplete++
    }
    return
  }
  s.done=true
  observe(e,{...situation(o,s.urgent),answers:checks.map(v=>v.state==='yes'?'yes':'no')})
}

export function report(e:Evolution,g:Generation){
  return diagnose(e.history.slice(g.fit-8,g.fit),original)
}
