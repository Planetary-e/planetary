import { verdict } from '../evolution-policy.ts'
import { hour,requireThat } from '../policy.ts'
import { shape } from '../tools/contract.ts'

// The learner can only permute reminders. No recommendation grants an action.
const baseline=['source','limits','consent','fallback','review'] as const
export type Check=typeof baseline[number]
export type Signals={outside:boolean,uncertain:boolean,constrained:boolean}
type Scope=Pick<Signals,'outside'>&Partial<Omit<Signals,'outside'>>
type Example={id:string,signals:Signals,order:Check[],success:boolean}
type Candidate={version:number,scope:Scope,order:Check[],frozen:number,approvedAt?:number}
type Failure={version:number,active:boolean,reason:'outcome'|'correction'}
export type Learning={
  delivery?:true,format:1,since:number,until:number,stopped:boolean,generation:number,
  rows:Example[],candidate?:Candidate,lastFailure?:Failure
}
export type LearnCommand={kind:'approve',version:number,approved:true}|{kind:'undo'|'stop'}
const duration=7*24*hour
const limit=24

export function isOrder(value:unknown):value is Check[]{
  return Array.isArray(value)&&value.length===baseline.length&&baseline.every(item=>value.includes(item))
}
export function begin(now:number):Learning{
  requireThat(Number.isSafeInteger(now)&&Number.isSafeInteger(now+duration))
  return {format:1,since:now,until:now+duration,stopped:false,generation:0,rows:[]}
}
export function live(s:Learning|undefined,now:number){
  return s?.format===1&&s.since<=now&&now<s.until&&s.until<=s.since+duration?s:undefined
}
function matches(scope:Scope,x:Signals){
  return scope.outside===x.outside&&(scope.uncertain===undefined||scope.uncertain===x.uncertain)&&
    (scope.constrained===undefined||scope.constrained===x.constrained)
}
function explain(scope:Scope,delivery=false){
  const conditions=[delivery?(scope.outside?'delivery depends on another person':'the owner can finish this step alone'):
    (scope.outside?'a contact matches':'no contact matches')]
  if(scope.uncertain!==undefined)conditions.push(scope.uncertain?'information is missing':'no missing information is flagged')
  if(scope.constrained!==undefined)conditions.push(scope.constrained?'resources are limited':'no resource limit is flagged')
  return conditions.join(' and ')
}

// Only a successful completion with this exact order can support a change.
// A failed outcome vetoes the proposal even if it followed the proposed order.
// This tests repeat editing effort, not causation or actual project quality.
function score(c:Candidate,rows:Example[]){
  const relevant=rows.filter(row=>matches(c.scope,row.signals))
  if(!relevant.length)return {n:0,gains:0,losses:0,risk:0}
  const expected=relevant.map(row=>row.success?row.order.join():'failed')
  return verdict(expected,expected.map(()=>baseline.join()),expected.map(()=>c.order.join()),(i,x)=>x!==expected[i])
}
function evidence(s:Learning,c:Candidate){
  const fit=score(c,s.rows.slice(0,c.frozen))
  // Freeze confirmation evidence at approval. Following a visible recommendation
  // is never independent evidence in its favor.
  const test=score(c,s.rows.slice(c.frozen,c.approvedAt))
  const ready=fit.gains>=2&&!fit.risk&&test.gains>=1&&!test.risk
  return {trained:fit.gains,checks:test.n,gains:test.gains,losses:test.losses,ready}
}

function propose(s:Learning){
  if(s.candidate||s.stopped)return
  let best:Candidate|undefined,gains=1
  // Generate conditions from observed corrections. Never transfer an order
  // between solo and collaborative projects. Prefer the shortest safe scope.
  for(const {signals,order,success} of s.rows){
    if(!success||order.join()===baseline.join())continue
    const {outside,uncertain,constrained}=signals
    for(const scope of [{outside},{outside,uncertain},{outside,constrained},{outside,uncertain,constrained}]){
      const c={version:s.generation+1,scope,order:[...order],frozen:s.rows.length}
      const fit=score(c,s.rows)
      if(fit.risk||fit.gains<gains)continue
      if(fit.gains===gains&&(!best||Object.keys(scope).length>=Object.keys(best.scope).length))continue
      best=c
      gains=fit.gains
    }
  }
  if(best){s.candidate=best;s.generation=best.version}
}

export function recommend(state:Learning|undefined,signals:Signals,now:number):Check[]{
  const s=live(state,now),c=s?.candidate
  return s&&!s.stopped&&c&&c.approvedAt!==undefined&&matches(c.scope,signals)&&evidence(s,c).ready?
    [...c.order]:[...baseline]
}

export function observe(state:Learning,id:string,signals:Signals,chosen:Check[],success:boolean,now:number):Learning{
  const s=structuredClone(live(state,now))
  requireThat(s)
  if(s.stopped)return s
  shape(signals,'constrained,outside,uncertain')
  requireThat(Object.values(signals).every(x=>typeof x==='boolean')&&isOrder(chosen)&&typeof success==='boolean')
  requireThat(typeof id==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id))
  if(s.rows.some(row=>row.id===id))return s
  const c=s.candidate
  s.rows.push({id,signals:{...signals},order:[...chosen],success})
  if(c&&matches(c.scope,signals)&&(!success||c.order.join()!==chosen.join())){
    s.lastFailure={version:c.version,active:c.approvedAt!==undefined,reason:success?'correction':'outcome'}
    delete s.candidate
  }
  if(s.rows.length>=limit){
    s.stopped=true
    delete s.candidate
  }
  propose(s)
  return s
}

export function manage(state:Learning,command:LearnCommand,now:number):Learning{
  const s=structuredClone(live(state,now))
  requireThat(s&&!s.stopped)
  if(command.kind==='approve'){
    shape(command,'approved,kind,version')
    const c=s.candidate
    requireThat(command.approved===true&&c&&c.version===command.version&&c.approvedAt===undefined&&evidence(s,c).ready)
    c.approvedAt=s.rows.length
  }else{
    shape(command,'kind')
    delete s.candidate
    if(command.kind==='stop')s.stopped=true
    else{
      requireThat(command.kind==='undo'&&s.rows.length)
      s.rows.pop()
      delete s.lastFailure
      propose(s)
    }
  }
  return s
}

export function describe(s:Learning,now:number){
  requireThat(live(s,now))
  const c=s.candidate
  return {delivery:s.delivery,until:s.until,count:s.rows.length,stopped:s.stopped,lastFailure:structuredClone(s.lastFailure),
    candidate:c&&{version:c.version,when:explain(c.scope,s.delivery),order:[...c.order],
      ...evidence(s,c),active:c.approvedAt!==undefined}}
}
export type LearningView=ReturnType<typeof describe>
