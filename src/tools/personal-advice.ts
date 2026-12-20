import { createHmac,randomBytes,randomUUID } from 'node:crypto'
import { hour,requireThat } from '../policy.ts'
import { gemmaId } from '../effort.ts'
import { verdict } from '../evolution-policy.ts'
import { operations,type Operation } from './calculations.ts'
import { shape } from './contract.ts'
import { compile } from './dialogue-policy.ts'
import type { Advice } from './advice.ts'
import { digest } from './runner.ts'
import source from '../../benchmarks/dialogue-procedure-v2.json' with {type:'json'}

// The offline designer supplied the evidence phrases and first-stage logic.
// Local specialization can only turn a direct suggestion into a question or hold.
const propose=compile(source.content,true)
const version=digest({contract:1,model:gemmaId,source:source.content})
const cues=['missing','uncertain','excluded','disagree','question','hold'] as const
type Cue=typeof cues[number]
type Preference='suggest'|'ask'|'skip'
type Example={key:string,goal:Operation,cues:Cue[]}
type Rated=Example&{preferred:Preference}
type Rule={goal:Operation,when:Cue[],then:'ask'|'skip'}
type Candidate=Rule&{number:number,frozen:number,active:boolean,approvedAtCount?:number,used:number}
export type PersonalStudy={
  version:string,since:number,until:number,secret:string,examples:Rated[],generation:number,
  candidate?:Candidate,stopped?:boolean,lastFailure?:{number:number,active:boolean}
}
export type PersonalCommand=
  | {kind:'startPersonalAdvice',approved:true}
  | {kind:'rateAdvice',preferred:Preference,receipt:string}
  | {kind:'approveAdvice',number:number,approved:true}
  | {kind:'stopPersonalAdvice'|'forgetPersonalAdvice'|'removeAdviceRating'}
export type Pending=Example&{until:number,receipt:string,grant:string}
export type PersonalResult={goal:Operation,changed:boolean,duplicate:boolean,receipt:string}
export function liveStudy(s:PersonalStudy|undefined,now:number){
  return s&&s.version===version&&s.since<=now&&now<s.until?s:undefined
}
function matches(rule:Rule,row:Example){
  return row.goal===rule.goal&&rule.when.every(c=>row.cues.includes(c))
}
function test(rule:Rule,rows:Rated[]){
  const relevant=rows.filter(x=>x.goal===rule.goal)
  if(!relevant.length)return {n:0,gains:0,losses:0,risk:0,preserved:0}
  const expected=relevant.map(x=>x.preferred)
  const predicted=relevant.map(x=>matches(rule,x)?rule.then:'suggest')
  const result=verdict(expected,relevant.map(()=>'suggest'),predicted,
    (i,x)=>x!=='suggest'&&x!==expected[i])
  return {n:result.n,gains:result.gains,losses:result.losses,risk:result.risk,preserved:result.base-result.losses}
}
function qualified(s:PersonalStudy,c:Candidate){
  const before=test(c,s.examples.slice(0,c.frozen))
  const later=test(c,s.examples.slice(c.frozen,c.approvedAtCount))
  return before.gains>=2&&!before.risk&&later.gains>=2&&!later.risk&&later.preserved>=1
}

// Synthesize the smallest guard explaining the most corrections without
// changing any choice the owner marked differently. Never learn raw phrases.
function proposeNext(s:PersonalStudy){
  if(s.candidate||s.stopped||s.generation>=8||s.examples.length>=24)return
  let best:Rule|undefined,score=1
  const guards:Cue[][]=cues.map(x=>[x])
  for(const [i,x] of cues.entries())for(const y of cues.slice(i+1))guards.push([x,y])
  for(const when of guards)for(const goal of operations)for(const then of ['ask','skip'] as const){
    const rule={goal,when,then}
    const result=test(rule,s.examples)
    if(!result.risk&&result.gains>score){best=rule;score=result.gains}
  }
  if(best)s.candidate={...best,number:++s.generation,frozen:s.examples.length,active:false,used:0}
}

export function preview(s:PersonalStudy,request:string,advice:Advice,now:number){
  requireThat(liveStudy(s,now)&&!s.stopped&&advice.model===gemmaId&&now>=advice.until-60000&&now<advice.until)
  const goal=advice.route as Operation
  if(!operations.includes(goal))return
  const {facts,first}=propose(request,goal)
  const normalized=request.normalize('NFKC').toLowerCase().replace(/\p{N}+/gu,' ').replace(/[^\p{L}]+/gu,' ').trim()
  if(!normalized)return
  const key=createHmac('sha256',s.secret).update(normalized).digest('hex')
  const flags={missing:!facts.evidence,uncertain:facts.uncertain,excluded:facts.excluded,
    disagree:!facts.same,question:first.startsWith('ask'),hold:first==='X'}
  const grant=createHmac('sha256',s.secret).update('rating:'+key).digest('hex')
  const pending:Pending={receipt:randomUUID(),grant,key,goal,cues:cues.filter(c=>flags[c]),until:Math.min(advice.until,s.until)}
  const duplicate=s.examples.some(x=>x.key===key)
  const c=s.candidate
  const changed=!!(c?.active&&c.used<8&&qualified(s,c)&&matches(c,pending))
  const shown={...advice,until:pending.until}
  if(changed&&c){
    shown.route=c.then==='ask'?`ask${goal}`:'X'
    c.used++
  }
  return {pending,shown,result:{goal,duplicate,changed,receipt:pending.receipt}}
}

export function changeStudy(current:PersonalStudy|undefined,command:PersonalCommand,now:number,pending?:Pending):PersonalStudy|undefined{
  const s=structuredClone(liveStudy(current,now))
  if(command.kind==='startPersonalAdvice'){
    shape(command,'approved,kind')
    requireThat(!s&&command.approved===true)
    return {version,since:now,until:now+24*hour,secret:randomBytes(32).toString('hex'),generation:0,examples:[]}
  }
  if(command.kind==='forgetPersonalAdvice'){shape(command,'kind');return}
  requireThat(s&&!s.stopped,'This learning period has ended.')
  const c=s.candidate
  switch(command.kind){
    case 'stopPersonalAdvice':
      shape(command,'kind')
      s.stopped=true
      delete s.candidate
      break
    case 'approveAdvice':
      shape(command,'approved,kind,number')
      requireThat(c&&!c.active&&command.approved===true&&c.number===command.number&&qualified(s,c))
      c.approvedAtCount=s.examples.length
      c.active=true
      break
    case 'removeAdviceRating':
      shape(command,'kind')
      requireThat(s.examples.length)
      s.examples.pop()
      delete s.candidate
      delete s.lastFailure
      proposeNext(s)
      break
    case 'rateAdvice':{
      shape(command,'kind,preferred,receipt')
      requireThat(pending&&pending.receipt===command.receipt&&now<pending.until&&['ask','skip','suggest'].includes(command.preferred))
      const {goal,key,cues}=pending
      requireThat(pending.grant===createHmac('sha256',s.secret).update('rating:'+key).digest('hex'))
      const previous=s.examples.find(x=>x.key===key)
      const failed=c&&matches(c,pending)&&command.preferred!==c.then
      if(previous){
        // Repeated wording never supplies fresh evidence. A reported failure
        // still withdraws the active version even if this wording is familiar.
        requireThat(failed&&c.active,'This wording has already been counted.')
      }else if(s.examples.length<24)s.examples.push({goal,key,cues,preferred:command.preferred})
      else requireThat(failed&&c.active)
      if(failed){
        s.lastFailure={number:c.number,active:c.active}
        delete s.candidate
        if(s.examples.length>=24||previous)s.stopped=true
      }
      proposeNext(s)
      break
    }
    default:requireThat(false)
  }
  return s
}

export function studyView(s:PersonalStudy|undefined,now:number){
  if(!s||!liveStudy(s,now))return
  const c=s.candidate
  return {generation:s.generation,since:s.since,until:s.until,count:s.examples.length,stopped:s.stopped,lastFailure:s.lastFailure,
    candidate:c&&{...c,phrases:c.when.includes('missing')?source.content.evidence[c.goal]:undefined,ready:qualified(s,c),later:test(c,s.examples.slice(c.frozen,c.approvedAtCount)),
      corrected:test(c,s.examples.slice(0,c.frozen)).gains}}
}
export type StudyView=NonNullable<ReturnType<typeof studyView>>
