import type { Choice, Skill } from './guidance.ts'
import type { Portfolio, current } from './first-owner.ts'
import { hour, requireThat } from './policy.ts'

// Only one intervention at a time. Neither route is allowed to perform
// work. The owner chooses the reference, so it need not be the default.
export const pairs={
  routing:['compare','plan'],retrieval:['file','quotes'],
  clarification:['first','last'],decomposition:['sequence','parallel']
} as const satisfies Record<Skill,readonly Choice[]>

type Attempt={index:number,slot?:number,method:Choice,started:number,checks:number,decision?:number}
type Observation={slot:number,reason:'excluded'|'confirmed'|'unresolved',replaced?:true}
type Result={index:number,observation?:Observation,method:Choice,completed:boolean,checks:number,at:number}
export type Comparison={
  version:1|2,adaptive:boolean,skill:Skill,usual:Choice,alternative:Choice,start:number,until:number,
  pending?:Attempt,results:Result[],skipped:number,
  stop?:'restored'|'corrected'|'regression'|'incomplete'
}
export type ComparisonEdit=
  | {kind:'learnChecks',usual:Choice,approved:true}
  | {kind:'compareResults',adaptive?:boolean,skill:Skill,usual:Choice,approved:true}
  | {kind:'tryProcedure',method:Choice,approved:true}
  | {kind:'skipProcedure'|'restoreProcedure'|'forgetResults'}
  | {kind:'failedAttempt',method:Choice,approved:true}
  | {kind:'correctResult',row:number,completed:boolean,approved:true}

export function liveComparison(p:Portfolio,now:number){
  const c=p.comparison
  if((c?.version===1||c?.version===2&&c.adaptive&&c.skill==='clarification')&&now>=c.start&&now<c.until&&c.until<=c.start+24*hour&&
    now>=(c.pending?.decision??c.pending?.started??c.results.at(-1)?.at??c.start))return c
}

// Pair one is exploratory. Pair two repeats the comparison on different
// projects in reverse order. A tie cannot justify changing a starting point.
export function assessment(c:Comparison){
  if(c.adaptive){
    const previous=c.results.at(-1)
    const next=c.stop||c.results.length>=8?undefined:!previous?c.usual:
      previous.completed?previous.method:previous.method===c.usual?c.alternative:c.usual
    return {promoted:false,next}
  }
  const [a,b,b2,a2]=c.results
  const won=(ref:Result,other:Result)=>!!ref&&!!other&&!ref.completed&&other.completed
  const first=won(a,b),second=won(a2,b2)
  const promoted=!c.stop&&first&&second
  const next=c.stop?undefined:c.results.length<4?[c.usual,c.alternative,c.alternative,c.usual][c.results.length]:
    promoted&&c.results.length<8?c.alternative:undefined
  return {first,second,promoted,next}
}

export function canTry(c:Comparison,index:number,view:ReturnType<typeof current>,now:number){
  if(c.pending||!assessment(c).next||view.project.decision||now>=view.project.deadline)return false
  if(!c.adaptive&&c.results.length<4&&c.results.some(r=>r.index===index))return false
  if(c.skill!=='clarification')return true
  const row=view.ask
  if(!row?.evidence.question||!row.checks)return false
  // One observation per offer. Continuing after the two-answer budget
  // cannot convert the earlier miss into a second, easier success.
  if(c.version===2&&c.results.some(r=>r.index===index&&r.observation?.slot===row.i&&!r.observation.replaced))return false
  // Exclude expired checks. A conflict about the fact
  // itself is still a valid question for the owner.
  return row.checks.every(v=>now>=v.at&&now<v.until)&&row.checks.filter(v=>v.state!=='yes').length>=2
}

export function skip(c:Comparison){
  if(!c.pending)return
  delete c.pending
  c.skipped++
  c.stop='incomplete'
}
export function record(c:Comparison,index:number,completed:boolean,now:number){
  const pending=c.pending
  requireThat(c.version===1&&!c.stop&&pending?.index===index&&pending.method===assessment(c).next&&
    now>=pending.started&&now<c.until&&(!completed||pending.decision!==undefined))
  requireThat(c.skill!=='clarification'||pending.checks>0,'Answer a private question first or skip this attempt.')
  if(!c.adaptive&&c.results.length>=4&&!completed)c.stop='regression'
  c.results.push({index,method:pending.method,checks:pending.checks,completed,at:now})
  delete c.pending
}

export function startAttempt(c:Comparison,index:number,view:ReturnType<typeof current>,method:Choice,now:number,reserve?:number){
  requireThat(canTry(c,index,view,now)&&method===assessment(c).next)
  const deadlines=view.rows.flatMap(row=>row.checks?.filter(check=>check.until>now).map(check=>check.until)??[])
  c.until=Math.min(c.until,view.project.deadline,...deadlines,
    reserve&&reserve>now?reserve:Infinity)
  c.pending={index,method,started:now,checks:0}
  if(c.version===2)c.pending.slot=view.ask!.i
}

export function changeComparison(p:Portfolio,index:number,view:ReturnType<typeof current>,cmd:ComparisonEdit,now:number){
  const c=liveComparison(p,now)
  if(cmd.kind==='forgetResults'){delete p.comparison;return}
  if(cmd.kind==='learnChecks'){
    requireThat(!c&&cmd.approved===true&&(cmd.usual==='first'||cmd.usual==='last'))
    p.comparison={version:2,adaptive:true,skill:'clarification',usual:cmd.usual,
      alternative:cmd.usual==='first'?'last':'first',start:now,until:now+24*hour,results:[],skipped:0}
    return
  }
  if(cmd.kind==='compareResults'){
    requireThat(!c&&cmd.approved===true&&typeof cmd.skill==='string'&&Object.hasOwn(pairs,cmd.skill))
    const [a,b]=pairs[cmd.skill]
    requireThat(cmd.usual===a||cmd.usual===b)
    requireThat(cmd.adaptive===undefined||typeof cmd.adaptive==='boolean'&&(!cmd.adaptive||cmd.skill==='clarification'))
    p.comparison={version:1,adaptive:cmd.adaptive===true,skill:cmd.skill,usual:cmd.usual,alternative:cmd.usual===a?b:a,
      start:now,until:now+24*hour,results:[],skipped:0}
    return
  }
  requireThat(c,'The private comparison expired or was removed.')
  switch(cmd.kind){
    case 'tryProcedure':
      requireThat(cmd.approved===true&&!c.adaptive)
      startAttempt(c,index,view,cmd.method,now,p.reserve?.expires)
      break
    case 'skipProcedure':
      requireThat(c.pending?.index===index)
      skip(c)
      break
    case 'failedAttempt':
      requireThat(cmd.approved===true&&c.pending?.method===cmd.method&&!view.project.decision)
      record(c,index,false,now)
      break
    case 'correctResult':{
      const row=c.results[cmd.row]
      requireThat(c.version===1&&cmd.approved===true&&Number.isSafeInteger(cmd.row)&&row&&typeof cmd.completed==='boolean'&&row.completed!==cmd.completed)
      row.completed=cmd.completed
      delete c.pending
      // An edited history can revoke a recommendation, never manufacture one.
      c.stop='corrected'
      break
    }
    case 'restoreProcedure':
      delete c.pending
      c.stop='restored'
      break
  }
}

// Only the local, validated answer path can supply a private check result.
// A negative answer settles the question even when other checks remain.
// Neither a decision nor a group response proves real-world completion.
export function observeChecks(c:Comparison,index:number,slot:number,view:ReturnType<typeof current>,now:number){
  const a=c.pending
  requireThat(c.version===2&&a?.index===index&&a.slot===slot&&a.method===assessment(c).next&&
    now>=a.started&&now<c.until&&a.checks>=1&&a.checks<=2)
  const checks=view.rows[slot].checks
  if(!checks?.length||checks.some(v=>v.state==='paused'||now<v.at||now>=v.until)){
    skip(c)
    return
  }
  const reason=checks.some(v=>v.state==='no')?'excluded':
    checks.every(v=>v.state==='yes')?'confirmed':'unresolved'
  if(reason==='unresolved'&&a.checks<2)return
  c.results.push({index,method:a.method,completed:reason!=='unresolved',checks:a.checks,at:now,observation:{slot,reason}})
  delete c.pending
}
