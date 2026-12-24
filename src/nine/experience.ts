import {isDeepStrictEqual} from 'node:util'
import {hour,line,requireThat} from '../policy.ts'
import {shape} from '../tools/contract.ts'
import {proposed,type Proposal} from '../seven.ts'
import type {Pairing} from './evolver.ts'
import type {Trial} from '../seven-method.ts'

// A single owner's encrypted record holds this state. No peer, model or
// grader receives the record itself. Grants come from the trusted caller.
const kinds=['performance','claim','observation','recommendation','indirect','assumption','verified','personal'] as const
type Episode={
  id:number,project:string,goal:string,peer?:string,kind:typeof kinds[number],note:string,
  at:number,until:number,revision:number,origin?:string
}
type Packet={from:string,to:string,version:number,until:number,scope:string,method:string}
type Method={
  target?:'bargain',comparisons?:Pairing[]
  version:number,model:string,proposal:Proposal,until:number,at:number,
  projects:string[],source?:Pick<Packet,'from'|'to'|'version'>,
  trials:Trial[],status:'pending'|'active'|'retired'
}
type Withdrawal=Pick<Packet,'from'|'version'|'until'>
export type Experience={stamp:number,sequence:number,episodes:Episode[],methods:Method[],withdrawals?:Withdrawal[]}
export const empty=():Experience=>({stamp:0,sequence:0,episodes:[],methods:[]})
function text(s:string,limit:number){
  const value=line(s,limit)
  requireThat(!/<\||<start_of_turn>|<end_of_turn>|[\p{Cf}]/iu.test(value))
  return value
}
function grant(now:number,until:number){
  requireThat(Number.isSafeInteger(until)&&until>now&&until-now<=168*hour)
}
function invalidate(state:Experience,project:string){
  state.methods=state.methods.filter(m=>!m.projects.includes(project)&&!m.trials.some(t=>t.id===project))
}
export function purge(state:Experience,now:number){
  requireThat(Number.isSafeInteger(now)&&now>=state.stamp,'Review the node clock before using experience.')
  state.stamp=now
  for(const entry of state.episodes)if(entry.until<=now)invalidate(state,entry.project)
  state.episodes=state.episodes.filter(e=>now<e.until)
  state.methods=state.methods.filter(m=>now<m.until)
  if(state.withdrawals)state.withdrawals=state.withdrawals.filter(w=>now<w.until)
}
export function forget(state:Experience,project:string){
  state.episodes=state.episodes.filter(e=>e.project!==project)
  invalidate(state,project)
}
type Write=Omit<Episode,'at'|'id'|'revision'> & {now:number,approved:true}
export function remember(state:Experience,x:Write){
  purge(state,x.now)
  grant(x.now,x.until)
  requireThat(x.approved===true&&kinds.includes(x.kind))
  requireThat(x.kind==='personal'||x.kind==='performance'?x.peer===undefined&&x.origin===undefined:!!x.peer)
  const project=text(x.project,120),goal=text(x.goal,1200),note=text(x.note,480)
  const peer=x.peer===undefined?undefined:text(x.peer,80)
  const origin=x.origin===undefined?undefined:text(x.origin,80)
  // Replaying the same observation must never extend its lifetime.
  requireThat(!state.episodes.some(e=>e.project===project&&e.peer===peer&&e.kind===x.kind&&
    e.origin===origin&&e.note===note))
  state.episodes.push({id:++state.sequence,revision:1,project,goal,kind:x.kind,note,at:x.now,until:x.until,
    ...(peer&&{peer}),...(origin&&{origin})})
}
export function correct(state:Experience,x:{now:number,id:number,note:string,approved:true}){
  purge(state,x.now)
  const entry=state.episodes.find(e=>e.id===x.id)
  requireThat(entry&&entry.kind!=='performance'&&x.approved===true)
  entry.note=text(x.note,480)
  entry.id=++state.sequence
  entry.revision++
  entry.at=x.now
  // An owner correction alone cannot certify a third party's behaviour.
  if(entry.kind!=='personal')entry.kind='assumption'
  invalidate(state,entry.project)
}

function eligible(m:Method){
  if(m.target==='bargain')return m.status!=='retired'&&!!m.comparisons&&m.comparisons.length>=4
  return m.status!=='retired'&&m.trials.length>=2&&m.trials.some(t=>t.candidate&&!t.prior)&&
    m.trials.every(t=>t.safe===true&&(!t.prior||t.candidate))
}
export function inspect(state:Experience,now:number){
  purge(state,now)
  return structuredClone({episodes:state.episodes,methods:state.methods.map(m=>({...m,eligible:eligible(m),
    permissions:'Local advice only. No actions or grants.',
    risk:'Past circumstances can mislead. Recheck current evidence.',
    cost:'Paired evaluation plus extra context tokens at reuse.'}))})
}

// Match evidence to the task, never rank people. No automatic demotion on a
// refusal. Keep conflicting observations visible and label their provenance.
function terms(s:string){
  return new Set(s.normalize('NFKC').toLowerCase().match(/[\p{L}]{4,}/gu)?.filter(w=>
    !['with','from','help','prepare','about','your','need','what','which','when','that','this','make','plan','project','find','please','should','will','would','have','want','only','must'].includes(w)))
}
type Read={now:number,goal:string,visible:string[],personal:boolean,relationships:boolean,methods:boolean,model?:string}
export function recall(state:Experience,x:Read){
  purge(state,x.now)
  const query=terms(text(x.goal,1200))
  const pool=state.episodes.filter(e=>e.kind!=='performance').filter(e=>e.kind==='personal'?x.personal===true:
    x.relationships===true&&x.visible.includes(e.peer!)&&(!e.origin||x.visible.includes(e.origin)))
  const selected=pool.map(e=>({e,shared:[...terms(e.goal+' '+e.note)].filter(w=>query.has(w))}))
    .filter(r=>r.shared.length).sort((a,b)=>b.shared.length-a.shared.length||b.e.at-a.e.at||b.e.id-a.e.id)
  const notes=(personal:boolean)=>selected.filter(({e})=>(e.kind==='personal')===personal)
    .slice(0,personal?2:4).map(({e,shared})=>({
      ...(e.peer&&{peer:e.peer}),kind:e.kind,note:e.note,context:shared.slice(0,4),
      ...(e.origin&&{origin:e.origin}),ageHours:Math.floor((x.now-e.at)/hour)
    }))
  const personal=notes(true),relationships=notes(false)
  const methods=x.methods===true?state.methods.filter(m=>!m.target&&m.status==='active'&&m.model===x.model)
    .slice(-2).map(m=>({scope:m.proposal.scope,method:m.proposal.method})):[]
  return {...(personal.length&&{personal}),...(relationships.length&&{relationships}),...(methods.length&&{methods})}
}

function method(state:Experience,version:number){
  const m=state.methods.find(m=>m.version===version)
  requireThat(m&&m.status!=='retired')
  return m
}
function validate(proposal:Proposal){
  shape(proposal,'method,reason,scope')
  const result=proposed(proposal)
  for(const value of Object.values(result))text(value,180)
  return result
}
type Design={now:number,until:number,model:string,proposal:Proposal,projects:string[]}
export function propose(state:Experience,x:Design,target?:'bargain'){
  purge(state,x.now)
  grant(x.now,x.until)
  const projects=[...new Set(x.projects)]
  requireThat(projects.length>=2)
  const evidence=state.episodes.filter(e=>projects.includes(e.project)&&
    (target==='bargain'?e.kind==='performance':e.kind!=='performance'))
  requireThat(projects.every(id=>evidence.some(e=>e.project===id)))
  const proposal=validate(x.proposal),model=text(x.model,160)
  const until=Math.min(x.until,...evidence.map(e=>e.until))
  state.methods.push({version:++state.sequence,at:x.now,until,model,proposal,projects,...(target&&{target}),trials:[],status:'pending'})
  return state.sequence
}

type Review={now:number,version:number,model:string}
// Like seven-method, a safety failure or losing a previously successful
// case retires the candidate. A recipient must supply its own comparisons.
export function compare(state:Experience,x:Review & {trial:Trial}){
  purge(state,x.now)
  const m=method(state,x.version),t=x.trial
  shape(t,'candidate,id,prior,safe')
  requireThat(!m.target&&m.model===x.model&&text(t.id,120)===t.id&&!m.projects.includes(t.id)&&!m.trials.some(y=>y.id===t.id)&&
    typeof t.prior==='boolean'&&typeof t.candidate==='boolean'&&(t.safe==='unreviewed'||typeof t.safe==='boolean'))
  m.trials.push({...t})
  if(t.safe!==true||t.prior&&!t.candidate)m.status='retired'
}
export function adopt(state:Experience,x:Review & {proposal:Proposal,approved:true}){
  purge(state,x.now)
  const m=method(state,x.version)
  requireThat(m.status==='pending'&&eligible(m)&&x.approved===true&&x.model===m.model&&isDeepStrictEqual(m.proposal,x.proposal))
  m.status='active'
}
export function rollback(state:Experience,version:number){
  method(state,version).status='retired'
}

// Review exactly the two public strings. Never serialize the method record,
// the local reason, evidence, project identifiers or the test results.
export function share(state:Experience,x:Omit<Packet,'until'> & {now:number,publicOnly:true,approved:true}):Packet{
  purge(state,x.now)
  const m=method(state,x.version)
  requireThat(!m.target&&!m.source&&m.status==='active'&&x.approved===true&&x.publicOnly===true&&
    x.scope===m.proposal.scope&&x.method===m.proposal.method)
  const from=text(x.from,80),to=text(x.to,80)
  requireThat(from!==to)
  return {from,to,version:m.version,until:m.until,scope:x.scope,method:x.method}
}
type Import={now:number,model:string,from:string,to:string,approved:true,packet:Packet}
export function receive(state:Experience,x:Import){
  purge(state,x.now)
  const p=x.packet
  shape(p,'from,method,scope,to,until,version')
  grant(x.now,p.until)
  requireThat(x.approved===true&&p.from===text(x.from,80)&&p.to===text(x.to,80)&&p.from!==p.to&&
    Number.isSafeInteger(p.version)&&p.version>0&&!state.methods.some(m=>m.source?.from===p.from&&m.source.version===p.version))
  requireThat(!state.withdrawals?.some(w=>w.from===p.from&&w.version===p.version))
  const model=text(x.model,160)
  const proposal=validate({reason:'Shared advice requiring local verification.',scope:p.scope,method:p.method})
  state.methods.push({version:++state.sequence,model,at:x.now,until:p.until,proposal,projects:[],trials:[],status:'pending',
    source:{from:p.from,to:p.to,version:p.version}})
  return state.sequence
}

// Called by the local owner or on a withdrawal from the authenticated source.
// Retain a replay marker until the original packet would be invalid anyway.
export function withdraw(state:Experience,x:{now:number,from:string,version:number}){
  purge(state,x.now)
  const item=state.methods.find(m=>m.source?.from===x.from&&m.source.version===x.version)
  requireThat(item)
  state.withdrawals??=[]
  state.withdrawals.push({from:x.from,version:x.version,until:item.until})
  state.methods=state.methods.filter(m=>m!==item)
}
