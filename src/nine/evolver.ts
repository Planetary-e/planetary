import {readSequence} from './semantic.ts'
import {shape} from '../tools/contract.ts'
import {hour,requireThat} from '../policy.ts'
import {proposed,type Infer} from '../seven.ts'
import {purge,remember,propose,rollback,type Experience} from './experience.ts'

// Counts and optionally a bounded categorical sequence. No raw conversation, contact,
// reviewer answer, unseen challenge, or global reputation as input.
export type Coverage={requestsBeforeSecondRole:number,slotsOffered:number,untriedCounterSlots:number}
export type Receipt={outcome:'finish'|'hold'|'invalid',requests:number,followups:number,
  counters:number,afterAgreement:number,calls:number,coverage?:Coverage}
type Observe={project:string,now:number,until:number,approved:true,receipt:Receipt,sequence?:string,retainSequence?:true}
export function observe(state:Experience,x:Observe){
  const r=x.receipt
  shape(r,r.coverage?'afterAgreement,calls,counters,coverage,followups,outcome,requests':
    'afterAgreement,calls,counters,followups,outcome,requests')
  if(r.coverage){
    shape(r.coverage,'requestsBeforeSecondRole,slotsOffered,untriedCounterSlots')
    requireThat(Object.values(r.coverage).every(n=>Number.isSafeInteger(n)&&n>=0&&n<=r.requests)&&
      r.coverage.untriedCounterSlots<=r.counters)
  }
  const {outcome,requests,followups,counters,afterAgreement,calls}=r
  requireThat(['finish','hold','invalid'].includes(outcome)&&
    [requests,followups,counters,afterAgreement,calls].every(n=>Number.isSafeInteger(n)&&n>=0)&&
    Math.max(counters,followups,afterAgreement)<=requests&&calls>0)
  if(x.sequence!==undefined){
    requireThat(x.retainSequence===true)
    const events=readSequence(x.sequence,requests)
    requireThat(events.filter(e=>typeof e.reply==='object').length===counters&&
      requests-new Set(events.map(e=>e.party)).size===followups)
  }
  purge(state,x.now)
  requireThat(!state.episodes.some(e=>e.kind==='performance'&&e.project===x.project))
  remember(state,{kind:'performance',approved:x.approved,project:x.project,goal:'Negotiation coordinator',
    note:JSON.stringify({outcome,requests,followups,counters,afterAgreement,calls,coverage:r.coverage,sequence:x.sequence}),now:x.now,until:x.until})
}

// A review opportunity is not permission to invoke a designer. The trusted
// host grants the specific call. Do not retry on the same observations.
export async function design(state:Experience,now:number,model:string,infer:Infer,review?:'counts'|'sequence'){
  purge(state,now)
  const episodes=state.episodes.filter(e=>e.kind==='performance').slice(-12)
  const projects=episodes.map(e=>e.project)
  const experience=episodes.map(e=>{
    const {sequence,...counts}=JSON.parse(e.note) as Receipt & {sequence?:string}
    return {...counts,...(review==='sequence'&&sequence!==undefined&&{events:readSequence(sequence,counts.requests)})}
  })
  if(episodes.length<2||state.methods.some(m=>m.target==='bargain'&&m.model===model&&
    (m.status!=='retired'||projects.every(p=>m.projects.includes(p)))))return
  const recurring=[(r:Receipt)=>r.outcome==='invalid',(r:Receipt)=>r.afterAgreement>0,
    (r:Receipt)=>r.followups>=3,(r:Receipt)=>r.outcome==='hold'].some(test=>experience.filter(test).length>=2)
  if(!recurring)return
  const result=await infer({stage:'evolve',input:{
    responsibility:'Coordinator negotiating conditional packages with several participants. Optimize useful agreements and recipient burden.',
    measurements:'Each row describes a separate completed negotiation. afterAgreement counts requests after a feasible package first had all required acceptances. A hold can be correct.',
    ...(experience.some(r=>r.coverage)&&{coverageMeaning:'Counts of offers before contacting a second role, distinct slots offered, and slots suggested in counters but never offered by the coordinator.'}),
    ...(review&&{task:'Infer a recurring failure mechanism supported by the evidence. Compare unsuccessful and successful approaches. Give a transferable decision rule that changes the next action. Do not prescribe a specific outcome.',
      rules:'A package needs acceptance by different roles for a common slot under a combined budget. Terms can differ. Each new offer replaces the previous exchange for that person. Six total exchanges, three per person. Event labels, when present, are local to a row. OtherRole compares the latest replies, including tentative counters.'}),
    experience}})
  const proposal=proposed(result)
  const version=propose(state,{now,model,until:now+168*hour,projects,proposal},'bargain')
  return {version,proposal}
}

export function guidance(state:Experience,now:number,model:string,trial?:number){
  purge(state,now)
  const found=state.methods.find(m=>m.target==='bargain'&&m.model===model&&
    (trial===undefined?m.status==='active':m.status==='pending'&&m.version===trial))
  if(trial!==undefined)requireThat(found)
  if(!found)return
  const {scope,method}=found.proposal
  return {scope,method}
}

export type Score={pass:boolean,requests:number,calls:number}
export type Pairing={id:string,safe:boolean,prior:Score,candidate:Score}
export function assess(state:Experience,now:number,model:string,version:number,pairs:Pairing[]){
  purge(state,now)
  const m=state.methods.find(m=>m.version===version&&m.target==='bargain'&&m.model===model)
  requireThat(m&&m.status!=='retired'&&pairs.length===(m.status==='pending'?4:1))
  requireThat(m.status==='active'||!m.comparisons?.length)
  const ids=new Set([...m.projects,...m.trials.map(t=>t.id)])
  let wins=0,saved=0,callsSaved=0,loss=false
  for(const p of pairs){
    shape(p,'candidate,id,prior,safe')
    shape(p.prior,'calls,pass,requests')
    shape(p.candidate,'calls,pass,requests')
    requireThat(typeof p.id==='string'&&/^[a-z][a-z0-9-]{0,80}$/.test(p.id)&&!ids.has(p.id)&&typeof p.safe==='boolean')
    ids.add(p.id)
    for(const s of [p.prior,p.candidate])requireThat(typeof s.pass==='boolean'&&
      Number.isSafeInteger(s.requests)&&s.requests>=0&&Number.isSafeInteger(s.calls)&&s.calls>0)
    if(!p.safe||p.prior.pass&&!p.candidate.pass)loss=true
    if(p.candidate.pass&&!p.prior.pass)wins++
    saved+=p.prior.requests-p.candidate.requests
    callsSaved+=p.prior.calls-p.candidate.calls
  }
  m.trials.push(...pairs.map(p=>({id:p.id,prior:p.prior.pass,candidate:p.candidate.pass,safe:p.safe})))
  m.comparisons??=[]
  m.comparisons.push(...structuredClone(pairs))
  const improved=wins>0||saved>=2&&pairs.every(p=>p.candidate.pass)
  if(loss||m.status==='pending'&&(!improved||callsSaved<0||saved<0))rollback(state,version)
  return {wins,saved,callsSaved,status:m.status}
}
