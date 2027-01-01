import {planSteps,planRequest,requestedCount,stepCommand} from '../eight/project-plan.ts'
import { approach,evidence as roleEvidence,explanation,priority,reviewRequest,type Observation,type RoleNote } from './relationships.ts'
import { conditionJob,labels,fitsCheck,type Judgments } from './conditions.ts'
import { emptyQualification,exactFinding,observe as observeReader,trialScope,trialVerdict as readerVerdict } from './qualification.ts'
import { projectContext,withHeadings,type Snapshot } from './memory-context.ts'
import { attribution,checkExcerpt,claimTopic,describeClaim,type Claim } from './claim.ts'
import { registerReaderExample,nextMemoryCheck,describeStudy,liveStudy,startStudy,teach,prepareContextCheck,scoreContext,type MemoryStudy } from './memory-evolver.ts'
import { corroborate,memoryJob,readFinding,verificationJob,type Finding } from './memory-reader.ts'
import { memoryCall,proposeClaim } from './writer.ts'
import { inspect,type Inspection } from './review.ts'
import { focus,lookupContext,lookupNotes } from './selection.ts'
import { catchUp } from './continuity.ts'
import { contextReader,memoryEngine,localEngine,standard,validateAssignment,type Assignment } from './engines.ts'
import { assess,type Need } from './dependency.ts'
import { reviewDependency } from './dependency-model.ts'
import { beginProcedure,describeProcedure,liveProcedure,manageProcedure,observeProcedure,suggestProcedure,type Procedure } from './procedure.ts'
import { ground } from './grounding.ts'
import { randomUUID } from 'node:crypto'
import { hour,line,requireThat } from '../policy.ts'
import { shape } from '../tools/contract.ts'
import { begin,live,manage,describe,recommend,observe,isOrder,type Learning,type Check } from './learning.ts'
import { draftBytes,resumeOrder,type ResumeReason,reminders,type Reflection,type ObjectiveAction,type ObjectiveView,type Note,type Reply,type Contact } from './contract.ts'
import { originalNotes,recall,scopedNotes,listingById,words } from './owner.ts'
import { exchange,commitment,type Exchange } from './contributor.ts'
import { canConsult,calculations,matchPeople,outline } from './planning.ts'
import { reason } from './reasoning.ts'

type Goal={
  documents?:import('./contract.ts').ProjectDocument[],planTurn?:number,
  thread?:import('../eight/mac-roles.ts').ProjectTurn[],
  localDraft?:import('./contract.ts').LocalDraft,
  id:string,goal:string,criterion:string,confirmed:boolean,created:number,
  study?:MemoryStudy,answer?:Reflection,draftEngine?:string,reviewEngine?:string,need?:Need,assessment?:Awaited<ReturnType<typeof reviewDependency>>,
  procedureGrant?:number,procedureVersion?:number,acceptedStep?:string,
  grant?:number,manual?:Check[],completed:string[],extra:string[],closed?:{success:boolean,outcome:string},
  ai?:Awaited<ReturnType<typeof reason>>&{sources:string[],example?:true},
  answers:{id:string,at:number,until:number,status:Reply['status'],expired?:boolean,reviewUntil?:number,outcome?:{result:Observation,at:number}}[]
}
export type Workspace={
  methods?:{text:string,until:number}[],
  personal?:true,
  headings?:Record<string,string>,
  guestAsked?:true,resources?:Assignment,spent?:ObjectiveView['spent'],
  created:number,notes:Note[],goals:Goal[],selected?:string,learning?:Learning,procedure?:Procedure,
  known:{id:string,until:number}[]
}
const day=24*hour
// A negative version is a pending proposal, positive is owner-approved.
// Projects already open during a transition cannot validate the new version.
function procedureVersion(state?:Procedure){
  const c=state?.candidate
  return c&&(c.approvedAt===undefined?-c.version:c.version)
}
export function fresh(now:number,personal=false):Workspace{
  if(personal)return {personal:true,created:now,notes:[],goals:[],known:[]}
  return {created:now,notes:originalNotes(now),goals:[],known:[]}
}
function clean(x:unknown,max:number){
  const text=line(x,max)
  requireThat(!/[\p{C}\u2028\u2029]|<\|/u.test(text))
  return text
}
function resetPlan(g:Goal){
  delete g.ai
  g.completed=[]
}
function revise(g:Goal){
  delete g.answer
  if(g.ai)resetPlan(g)
  if(g.acceptedStep){
    g.extra=g.extra.filter(t=>t!==g.acceptedStep)
    g.completed=g.completed.filter(t=>t!==g.acceptedStep)
    delete g.acceptedStep
    delete g.procedureGrant
    delete g.procedureVersion
  }
}
// Only owner-labelled assertions with an exact topic and scope can conflict.
// Observation and opinion never gain factual status from repetition.
function reconcile(s:Workspace){
  const assertions=s.notes.filter(n=>n.state!=='outdated'&&(n.category==='fact'||n.category==='preference'))
  for(const n of assertions){
    const conflict=assertions.some(other=>other.project===n.project&&other.category===n.category&&
      other.topic===n.topic&&other.text!==n.text)
    n.state=conflict?'disputed':'confirmed'
  }
}
function dropHeadings(s:Workspace,ids:string[]){
  if(!s.headings)return
  for(const id of ids)delete s.headings[id]
  if(!Object.keys(s.headings).length)delete s.headings
}
function removeNotes(s:Workspace,ids:string[]){
  dropHeadings(s,ids)
  const affected=s.notes.filter(n=>ids.includes(n.id)&&n.claim?.use!=='inspect')
  s.notes=s.notes.filter(n=>!ids.includes(n.id))
  if(!affected.length)return
  reconcile(s)
  for(const g of s.goals){
    // Completed tasks can contain source-derived wording too.
    const visible=affected.filter(n=>!n.project||n.project===g.id)
    if(g.thread){
      g.thread=g.thread.filter(t=>!t.sources?.some(id=>ids.includes(id)))
      if(!g.thread.some(t=>t.at===g.planTurn))delete g.planTurn
      if(!g.thread.length)delete g.thread
    }
    if(g.localDraft?.sources.some(id=>ids.includes(id)))delete g.localDraft
    if(visible.length)delete g.answer
    if(g.study?.dependencies.some(id=>ids.includes(id)))delete g.study
    if(g.ai&&(g.ai.sources.some(x=>ids.includes(x))||
      recall(s.notes,g.goal+' '+g.criterion,g.id).some(n=>n.topic&&visible.some(v=>v.topic===n.topic))))resetPlan(g)
    else if(!g.ai){
      const tasks=outline(g.goal,g.criterion,recall(s.notes,g.goal+' '+g.criterion,g.id)).tasks
      g.completed=g.completed.filter(text=>tasks.includes(text)||g.extra.includes(text)||text.startsWith('Check delivery from '))
    }
  }
}
// Apply exactly the deletion rules used by the workspace to an export copy.
// In particular, a private heading must never outlive an omitted note.
export function forBackup(source:Workspace,excluded:string[]){
  requireThat(Array.isArray(excluded)&&excluded.length<=source.notes.length&&
    new Set(excluded).size===excluded.length&&excluded.every(id=>source.notes.some(n=>n.id===id)))
  const copy=structuredClone(source)
  removeNotes(copy,excluded)
  return copy
}
function roleNotes(s:Workspace):RoleNote[]{
  return s.goals.flatMap(g=>g.answers.flatMap(a=>{
    if(!a.reviewUntil||!a.outcome)return []
    const {role,name}=listingById(a.id)!
    return [{project:g.id,id:a.id,name,role,until:a.reviewUntil,...a.outcome}]
  }))
}
function forgetRole(s:Workspace,id:string){
  for(const g of s.goals)for(const a of g.answers)if(a.id===id){
    delete a.reviewUntil
    delete a.outcome
  }
}
function retire(s:Workspace,g:Goal,a:Goal['answers'][number],expired=false){
  delete g.answer
  a.status='withdrawn'
  a.expired=expired
  if(!expired)forgetRole(s,a.id)
  if(!expired)s.known=s.known.filter(x=>x.id!==a.id)
  g.completed=[]
}
function prune(s:Workspace,now:number){
  if(now<s.created){
    s.notes=[]
    delete s.headings
    s.known=[]
    delete s.learning
    delete s.procedure
    for(const g of s.goals){resetPlan(g);for(const a of g.answers)if(a.status==='committed')retire(s,g,a)}
  }
  if(s.methods){
    s.methods=s.methods.filter(m=>now>=s.created&&now<m.until)
    if(!s.methods.length)delete s.methods
  }
  s.learning=live(s.learning,now)
  s.procedure=liveProcedure(s.procedure,now)
  s.known=s.known.filter(x=>now<x.until&&x.until<=now+7*day)
  const ids=s.notes.filter(n=>n.until<=now||(n.at===undefined?n.until>now+30*day:n.at>now||n.until>n.at+365*day)).map(n=>n.id)
  if(ids.length)removeNotes(s,ids)
  // Retain a historical assertion for inspection only. Invalidate all
  // dependent drafts exactly as for deletion. Never reactivate on rollback.
  const inactive=s.notes.filter(n=>n.state!=='outdated'&&n.validUntil!==undefined&&n.validUntil<=now)
  if(inactive.length){
    removeNotes(s,inactive.map(n=>n.id))
    for(const n of inactive){n.state='outdated';s.notes.push(n)}
  }
  for(const g of s.goals){
    if(g.study&&!liveStudy(g.study,now))delete g.study
    if(g.study?.context&&g.study.context.engine!==contextReader(s.resources??standard))delete g.study
    if(g.study?.pilot&&g.study.pilot.engine!=='reader-v1/'+contextReader(s.resources??standard))delete g.study
    if(g.localDraft&&(g.localDraft.at>now||g.localDraft.until<=now||
      g.localDraft.sources.some(id=>!eligibleRecords(s,g).pool.some(n=>n.id===id&&!n.claim&&n.project===g.id))))delete g.localDraft
    if(g.thread){
      const valid=new Set(eligibleRecords(s,g).pool.filter(n=>!n.claim&&n.project===g.id&&n.state==='confirmed').map(n=>n.id))
      g.thread=g.thread.filter(t=>(t.draftAt===undefined||t.draftAt===g.localDraft?.at)&&
        (!t.sources||t.sources.every(id=>valid.has(id))))
      if(!g.thread.length)delete g.thread
    }
    if(g.planTurn!==undefined&&!g.thread?.some(t=>t.at===g.planTurn))delete g.planTurn
    if(g.answer&&(g.answer.at>now||g.answer.until<=now))delete g.answer
    if(!s.procedure||s.procedure.since!==g.procedureGrant){delete g.procedureGrant;delete g.procedureVersion}
    if(!s.learning||s.learning.since!==g.grant)delete g.grant
    for(const a of g.answers){
      if(a.reviewUntil&&(now>=a.reviewUntil||now<(a.outcome?.at??a.at))){
        delete a.reviewUntil
        delete a.outcome
      }
      if(a.status==='committed'&&(now<a.at||now>=a.until))retire(s,g,a,true)
    }
  }
  // Corrections, disputes and withdrawals must also retire derived ranking.
  for(const g of s.goals)if(g.study){
    const {pool}=eligibleRecords(s,g)
    if(g.study.dependencies.some(id=>!pool.some(n=>n.id===id&&n.project===g.id)))delete g.study
  }
}
export function expiration(s:Workspace){
  const times=[...s.notes.map(n=>n.state==='outdated'?n.until:Math.min(n.until,n.validUntil??n.until)),...s.known.map(x=>x.until),...s.goals.flatMap(g=>g.answers.filter(a=>a.status==='committed').map(a=>a.until))]
  for(const g of s.goals)for(const a of g.answers)if(a.reviewUntil)times.push(a.reviewUntil)
  for(const g of s.goals)if(g.answer)times.push(g.answer.until)
  for(const g of s.goals)if(g.localDraft)times.push(g.localDraft.until)
  for(const g of s.goals)if(g.study)times.push(g.study.until)
  if(s.methods)times.push(...s.methods.map(m=>m.until))
  if(s.procedure)times.push(s.procedure.until)
  if(s.learning)times.push(s.learning.until)
  return times.length?Math.min(...times):undefined
}
export function pruned(s:Workspace,now:number){
  const updated=structuredClone(s)
  prune(updated,now)
  return updated
}

function eligibleRecords(s:Workspace,g:Goal){
  const unavailable=s.goals.flatMap(row=>row.answers.filter(a=>a.status!=='committed'&&!a.expired)
    .map(a=>listingById(a.id)!.name.toLowerCase()))
  const excluded=(text:string)=>unavailable.some(x=>words(text).has(x))
  const pool=scopedNotes(s.notes,g.id).filter(n=>n.state==='confirmed'&&!excluded(n.text+' '+n.source+' '+(n.topic??'')))
  return {pool,excluded,unavailable}
}

function projectStatus(s:Workspace,g:Goal,now:number){
  const query=g.goal+' '+g.criterion
  const {pool,excluded,unavailable}=eligibleRecords(s,g)
  const relevant=recall(s.notes,query,g.id)
  const disputed=relevant.some(n=>n.category&&n.state==='disputed')
  const evidence=relevant.filter(n=>!excluded(n.text+' '+n.source))
  const sources=evidence.filter(n=>n.state==='confirmed').sort((a,b)=>weight(b)-weight(a)).slice(0,8)
  function weight(n:Note){return n.id==='ledger'?3:n.id==='values'?2:n.project?5:n.category?4:n.source==='Owner note'?1:0}
  const context=sources.map(n=>n.text)
  const initial=assess(g.goal,g.criterion)
  const need=g.need??g.assessment?.need??initial.need
  const why=g.need?'You set this for this objective.':g.assessment?
    'Local AI assessment. Check it before relying on it.':initial.why
  const seek=need==='outside'||g.answers.length>0
  const outlinePlan=outline(g.goal,g.criterion,evidence,seek)
  const ai=outlinePlan.mode!=='reconsider'&&g.ai&&!excluded(JSON.stringify(g.ai.draft))?g.ai:undefined
  const grounding=ai&&ground(ai.draft,s.notes.filter(n=>n.state==='confirmed'&&ai.sources.includes(n.id)))
  const draft=ai?.draft??outlinePlan
  const people=s.personal?[]:matchPeople(query).filter(p=>!unavailable.includes(p.name.toLowerCase()))
  const signals={outside:s.learning?.delivery?need==='outside':!!people.length,uncertain:!!draft.gap||draft.mode==='clarify',
    constrained:/\b(?:limit\w*|time|budget|hours?|cost|deadline)\b|€/i.test(query)}
  const replies:Reply[]=g.answers.map(a=>({
    id:a.id,name:listingById(a.id)!.name,status:a.status,until:a.until,
    ...(a.reviewUntil?{reviewGranted:true as const,canReview:a.status==='committed'?true as const:undefined,observed:a.outcome?.result}:{}),
    contribution:a.status==='committed'?commitment(a.id):''
  }))
  // Current project requests are one-shot. A decline or explicit withdrawal
  // is global. Remembering a name changes ordering only, never eligibility.
  const blocked=s.goals.flatMap(row=>row.answers.filter(a=>row.id===g.id||a.status==='declined'||
    (a.status==='withdrawn'&&!a.expired)||row.goal.toLowerCase()===g.goal.toLowerCase()).map(a=>a.id))
  const available=g.need==='solo'?[]:people.filter(p=>!blocked.includes(p.id))
  const known=(id:string)=>Number(s.known.some(x=>x.id===id))
  const roles=(status:Reply['status'])=>replies.filter(x=>x.status===status).map(x=>listingById(x.id)!.role)
  const missing=[...roles('declined'),...roles('withdrawn')].filter(role=>!roles('committed').includes(role))
  const history=roleNotes(s)
  const past=(p:typeof people[number])=>roleEvidence(history,p.id,p.role,now)
  // Cover a lost role first. Preserve the order of roles themselves, then
  // use the private outcome only among providers of the same role.
  const rank=(p:typeof people[number])=>2*Number(missing.includes(p.role))+known(p.id)
  const contacts:Contact[]=available.sort((a,b)=>rank(b)-rank(a)).filter(p=>!roles('committed').includes(p.role))
    .map(({id,name,skill,channel,message})=>({id,name,skill,channel,message}))
  for(const role of new Set(contacts.map(c=>listingById(c.id)!.role))){
    const positions=contacts.flatMap((c,i)=>listingById(c.id)!.role===role?[i]:[])
    const weight=(c:Contact)=>priority(past(listingById(c.id)!))
    const ordered=positions.map(i=>contacts[i]).sort((a,b)=>weight(b)-weight(a))
    positions.forEach((i,j)=>{contacts[i]=ordered[j]})
  }
  const offers=Object.fromEntries(contacts.map(c=>{
    const listing=listingById(c.id)!
    return [c.id,{role:listing.role,why:explanation[past(listing)]}]
  }))
  const route=approach(need,contacts.map(c=>offers[c.id].role),contacts.some(c=>known(c.id)||past(listingById(c.id)!)!=='untried'),contacts.some(c=>c.channel==='Test email'))
  const retry=missing.length?contacts.map(c=>listingById(c.id)!).find(p=>missing.includes(p.role)):undefined
  const recovery=missing.length?retry?'Reassign '+retry.role+' to a willing alternative. Review '+retry.name+'’s offer first.':
    'No replacement for '+[...new Set(missing)].join(', ')+'. Leave that work unassigned and seek a new source.':''
  const commitments=replies.filter(x=>x.status==='committed')
  const plan={...draft,criterion:g.criterion||draft.criterion||outlinePlan.criterion}
  if(ai?.example&&plan.mode==='proceed'){
    // A proposed trial is advisory. Do not turn delivery instructions into
    // actionable tasks in the owner's independent draft.
    plan.tasks=plan.tasks.map(text=>/\b(?:send|post|publish|email|call|invite|contact|upload|pay|buy|order)\b/i.test(text)?
      'Review the wording privately against your success criterion before deciding whether to share it.':text)
  }
  if(plan.mode==='reconsider'){
    // A generation can pair a correct pause with contradictory execution
    // steps. Never present those steps as the owner's plan.
    plan.strategy='Leave the work on hold. Review the objective and restrictions before proceeding.'
    plan.tasks=[]
    plan.question=''
    if(ai)plan.gap='The draft called for reconsideration. Check the original sources.'
  }else if(recovery){plan.strategy=recovery+' '+plan.strategy;plan.gap=recovery}
  else if(commitments.length){
    plan.strategy='Verify the scope and due dates of '+commitments.map(r=>r.name).join(' and ')+' before relying on them. '+plan.strategy
    if(!ai&&plan.gap.startsWith('No agreement yet'))plan.gap='Verify delivery. A commitment does not prove completion.'
  }
  const tasks=[...new Set([...plan.tasks,...g.extra,...commitments.map(r=>'Check delivery from '+r.name+' against the agreed scope.')])]
    .map(text=>({text,done:g.completed.includes(text)}))
  const summary=catchUp(evidence,tasks,replies,now)
  if(disputed&&!summary.conflicts.length){
    summary.conflicts.push('unavailable record')
    summary.attention.unshift('Resolve conflicting sources in private memory.')
  }
  const eligible=!summary.conflicts.length&&!grounding?.blocked&&g.confirmed&&!missing.length&&plan.mode!=='reconsider'&&tasks.length>0&&tasks.every(t=>t.done)
  const canFinish=!g.closed&&eligible
  return {query,pool,excluded,disputed,evidence,sources,context,need,why,seek,ai,grounding,draft,signals,
    replies,contacts,offers,route,missing,recovery,commitments,plan,tasks,summary,eligible,canFinish}
}

// Only the reason crosses into the owner's project switcher. Never build
// another project's report, prompt or learning suggestions to show it.
function resumeReason(status:ReturnType<typeof projectStatus>,g:Goal,now:number):ResumeReason{
  const {summary,grounding,plan,missing,commitments,pool,canFinish}=status
  if(summary.conflicts.length)return 'conflict'
  if(grounding?.blocked||plan.mode==='reconsider')return 'hold'
  if(missing.length)return 'missing'
  if(commitments.some(c=>c.until<=now+day))return 'commitment'
  if(pool.some(n=>n.project===g.id&&(n.validUntil??n.until)<=now+day))return 'source'
  if(!g.confirmed)return 'criterion'
  return canFinish?'assess':'tasks'
}

function prepare(s:Workspace,g:Goal,now:number){
  const status=projectStatus(s,g,now)
  const {query,pool,excluded,disputed,evidence,sources,context,need,why,seek,ai,grounding,draft,signals,
    replies,contacts,offers,route,missing,recovery,plan,tasks,summary,eligible,canFinish}=status
  const scoped=!s.learning?.delivery||need!=='unclear'
  const suggested=recommend(scoped?s.learning:undefined,signals,now)
  const checks=g.manual??suggested
  const canChange=!g.closed&&!g.answers.length
  const engine=localEngine(s.resources??standard,'draft')
  const reviewEngine=localEngine(s.resources??standard,'dependency')
  const canReason=!!engine.start&&canChange&&!g.completed.length&&!g.extra.length&&draft.mode!=='reconsider'
  const verdict=summary.conflicts.length?'Resolve conflicting project records before reporting success.':grounding?.blocked?'On hold. Restore the local outline or request another draft.':g.closed&&!g.closed.success?'Owner reported a setback.':missing.length?recovery:plan.mode==='reconsider'?'On hold. Reconsider the objective.':
    !g.confirmed?'Confirm what counts as success.':!eligible?'Pending · '+tasks.filter(x=>!x.done).length+' tasks still open.':
      g.closed?g.closed.success?'Owner reported success. Independent completion unverified.':'Owner reported a setback.':'Ready for owner assessment.'
  const canReview=canChange&&!g.completed.length&&draft.mode!=='reconsider'
  const dependency={engine:reviewEngine.label,enabled:!!reviewEngine.start,limit:reviewEngine.ceiling,
    previousEngine:g.assessment?g.reviewEngine??'Gemma':undefined,need,why,owner:g.need,assessment:g.assessment,canReview}
  const learningEligible=scoped&&!!s.learning&&!s.learning.stopped&&g.grant===s.learning.since&&!g.closed
  const proc=s.procedure
  const version=procedureVersion(proc)
  const studyOpen=!!proc&&!proc.stopped&&proc.candidate?.pausedAt===undefined&&proc.since===g.procedureGrant&&g.procedureVersion===version&&
    need!=='unclear'&&g.confirmed&&!g.closed&&plan.mode!=='reconsider'&&!grounding?.blocked
  const template=studyOpen?suggestProcedure(proc,g.criterion,need==='outside',now):undefined
  const suggestedTask=template&&g.extra.length<12&&!tasks.some(t=>t.text===template)?template:undefined
  // A coincidentally identical generated task cannot train or retire a personal rule.
  const procedureEligible=studyOpen&&(!template||!!suggestedTask||g.extra.includes(template))
  const facts=calculations(query,evidence,replies)
  const priorities={
    source:plan.gap||'Validate the most consequential claim against its source.',
    limits:facts[0]??'Check available time and spending before committing.',
    consent:seek&&contacts.length?'Inspect the exact request and ask only if it can change the decision.':'Keep work private. Recheck permissions before any new outreach.',
    fallback:recovery||(need==='outside'&&!contacts.length?'Identify the missing contribution and a smaller alternative if nobody can help.':seek&&contacts.length?'Find an independent replacement for '+contacts[0].skill+' before relying on a reply.':'Prepare a smaller reversible alternative.'),
    review:'Check evidence against “'+plan.criterion+'”'
  }
  const next=checks.map(key=>priorities[key])
  const recheck=(n:Note)=>n.validUntil??n.until
  const timeline=evidence.filter(n=>n.state==='confirmed'&&(n.validUntil!==undefined||n.until<=s.created+21*day))
    .sort((a,b)=>recheck(a)-recheck(b)).map(n=>new Date(recheck(n)).toISOString().slice(0,10)+' · recheck '+n.source+' by this date.')
  const report=[s.personal?'PRIVATE · PROJECT BRIEF':'PRIVATE · FICTIONAL WORKING BRIEF',g.goal,
    ...(g.localDraft?['Saved working draft · unverified',g.localDraft.text]:[]),
    (g.confirmed?'Confirmed success criterion · ':'Proposed criterion · ')+plan.criterion,
    'Delivery · '+(need==='outside'?'Another person may be needed.':need==='solo'?'Start independently.':'Clarify whether another person is needed.'),
    'Approach · '+(ai?.example?'Private example · unverified':ai?'Unverified local '+(g.draftEngine??'Gemma')+' draft':'Local outline'),plan.strategy,
    ...(grounding?.warnings??[]),
    ...evidence.filter(n=>grounding?.sources.includes(n.id)).map(n=>'Check against '+n.source),
    plan.question,plan.gap,'','Tasks',...tasks.map(t=>(t.done?'[x] ':'[ ] ')+t.text),
    '','Checks in order',...checks.map((k,i)=>(i+1)+'. '+reminders[k]+' · '+priorities[k]),
    ...(g.answer?['','Private follow-up · '+g.answer.engine+' · unverified',g.answer.question,g.answer.text,g.answer.check]:[]),
    ...(summary.updates.length?['','Updates to review',...summary.attention]:[]),
    '','Source register',...evidence.map(n=>n.source+' ['+n.state+(n.category?' · '+n.category+' · '+new Date(n.at!).toISOString().slice(0,10):'')+'] '+n.text),
    ...facts,...timeline,'','Roles and dependencies',
    ...(seek?contacts:[]).map(c=>'Possible · '+c.name+' · '+c.skill+' · '+c.channel+' · no agreement'),
    ...replies.map(x=>x.name+' · '+x.status+(x.contribution?' · '+x.contribution+' · recheck by '+new Date(x.until).toISOString():'')),
    '','Assessment',verdict,g.closed?'Owner note · '+g.closed.outcome:'',
    'No external delivery, purchases, funding, legal commitments or independent certification.'].join('\n')
  const usage=ai&&{calls:ai.calls,input:ai.input,output:ai.output,ms:ai.ms}
  const canAskGuest=!s.personal&&!s.guestAsked&&!!g.confirmed&&!g.closed&&g.need!=='solo'&&canConsult(query)&&
    !grounding?.blocked&&plan.mode!=='reconsider'&&!summary.conflicts.length
  const memory=memoryEngine(s.resources??standard)
  const open=!g.closed&&!disputed&&plan.mode!=='reconsider'&&!grounding?.blocked
  const canAsk=!!engine.start&&open
  // The generic evidence pool must never carry a heading into another job.
  const availableHeadings=Object.fromEntries(pool.flatMap(n=>{
    const heading=s.headings?.[n.id]
    return heading&&n.project===g.id&&!n.claim&&n.category==='fact'&&!excluded(heading)?[[n.id,heading]]:[]
  }))
  return {signals,sources,excluded,view:{offers,approach:route,reason:resumeReason(status,g,now),pool,...(Object.keys(availableHeadings).length?{availableHeadings}:{}),
    memoryEngine:memory.label,memoryLimit:memory.ceiling,canLookup:open&&!!memory.start,
    ...(g.study?{nextMemoryCheck:nextMemoryCheck(g.study,s.resources??standard)}:{}),
    localDraft:g.localDraft,study:g.study&&describeStudy(g.study),projectContext:sources.filter(n=>n.project===g.id).map(n=>n.text),canAsk,answer:g.answer,canAskGuest,catchUp:summary,draftEngine:engine.label,draftLimit:engine.ceiling,previousEngine:ai?g.draftEngine??'Gemma':undefined,example:ai?.example,dependency,suggestedTask,procedureEligible,grounding,id:g.id,goal:g.goal,criterion:g.criterion,confirmed:g.confirmed,plan,tasks,checks,suggested,next,
    calculations:facts,evidence,context,contacts:disputed||grounding?.blocked||g.closed||draft.mode==='reconsider'?[]:contacts,replies,report,verdict,closed:g.closed,usage,canReason,canFinish,canChange,learningEligible}}
}
export function display(state:Workspace,now:number):ObjectiveView{
  const s=pruned(state,now),g=s.goals.find(x=>x.id===s.selected)
  const otherProjects=s.goals.filter(x=>!x.closed&&x.id!==s.selected)
    .map(x=>({id:x.id,reason:resumeReason(projectStatus(s,x,now),x,now)}))
    .sort((a,b)=>resumeOrder.indexOf(a.reason)-resumeOrder.indexOf(b.reason))
  return {now,roleNotes:roleNotes(s),otherProjects,...(s.headings?{headings:s.headings}:{}),memoryStudies:s.goals.flatMap(row=>row.study?[{project:row.id,study:describeStudy(row.study)}]:[]),resources:{...s.resources??standard},spent:s.spent??{calls:0,input:0,output:0,ms:0},expires:expiration(s),goals:s.goals.map(x=>({id:x.id,goal:x.goal,closed:!!x.closed})),
    notes:s.notes,relationships:s.known.map(x=>({...x,name:listingById(x.id)!.name})),
    procedure:s.procedure&&describeProcedure(s.procedure,now),learning:s.learning&&describe(s.learning,now),current:g&&prepare(s,g,now).view}
}

// Atomic with the reviewed turn. Only add inert, reversible owner steps.
// Never infer completion, overwrite another task or schedule work from prose.
export function adoptPlan(state:Workspace,project:string,turn:import('../eight/mac-roles.ts').ProjectTurn,automatic:boolean,now:number){
  const row=state.goals.find(g=>g.id===project)
  requireThat(state.personal&&state.selected===project&&row&&!row.closed&&row.thread?.includes(turn)&&!turn.paused)
  const work=turn.work
  const steps=planSteps(turn.answer)
  if(automatic&&(!planRequest(turn.message)||turn.source!=='chatgpt'||!turn.route||!work?.actions.includes('reviewed')||
    work.propose||work.research||work.actions.includes('built')))return
  const v=prepare(state,row,now).view
  const newSteps=steps.filter(t=>!v.tasks.some(old=>old.text===t))
  const allowed=!v.grounding?.blocked&&!v.answer?.held&&v.plan.mode!=='reconsider'&&!v.catchUp.conflicts.length&&
    row.extra.length+newSteps.length<=12&&!steps.some(t=>v.plan.tasks.includes(t))
  const count=requestedCount(turn.message)
  if(automatic&&(!allowed||!steps.length||count!==undefined&&count!==steps.length)){
    if(work)work.planSaved=0
    return
  }
  if(steps.length){
    requireThat(allowed,'Couldn’t add the full list. Check the project and make room in the plan first.')
    row.extra.push(...newSteps)
    if(work)work.planSaved=steps.length
  }
  row.planTurn=turn.at
}

export type Services={onConditions?:(result?:Judgments)=>void,readMemory?:typeof memoryCall,onFinding?:(finding:Finding)=>void,
  proposeClaim?:typeof proposeClaim,onProposal?:(claim?:Omit<Claim,'status'>)=>void,inspect?:typeof inspect,onReview?:(review:Inspection)=>void,reviewNeed?:typeof reviewDependency,reason?:typeof reason,exchange?:Exchange,clock?:()=>number}
// This is the only mutation entry point. The browser supplies intent and
// approval. The server reconstructs evidence, recipient, message and costs.
export async function change(state:Workspace,cmd:ObjectiveAction,now:number,signal:AbortSignal,services:Services={}){
  const s=pruned(state,now)
  requireThat(now>=s.created||cmd.kind==='erase')
  const expiry=expiration(s)
  const guard=()=>{
    signal.throwIfAborted()
    const time=services.clock?.()??now
    requireThat(now<=time&&time<now+120000&&(!expiry||time<expiry),'This view expired. Refresh before continuing.')
  }
  guard()
  function meter(result:{input:number,output:number,ms:number}){
    const total=s.spent??={calls:0,input:0,output:0,ms:0}
    total.calls++
    for(const key of ['input','output','ms'] as const)total[key]+=result[key]
  }
  function refreshRecord(project?:string){
    reconcile(s)
    for(const row of s.goals)if(!project||row.id===project){
      delete row.answer
      if(!row.ai)row.completed=row.completed.filter(t=>row.extra.includes(t)||!t.startsWith('Check the prerequisite in '))
    }
    for(const row of s.goals)if(row.ai&&(!project||row.id===project)){
      const relevant=recall(s.notes,row.goal+' '+row.criterion,row.id)
      if(relevant.some(n=>n.id===s.notes[0].id)||row.ai.sources.some(id=>relevant.find(n=>n.id===id)?.state!=='confirmed'))resetPlan(row)
    }
  }
  switch(cmd.kind){
    case 'resources':
      shape(cmd,'kind,selection')
      validateAssignment(cmd.selection)
      const nextEngine=contextReader(cmd.selection)
      for(const row of s.goals)if((row.study?.context&&row.study.context.engine!==nextEngine)||
        (row.study?.pilot&&row.study.pilot.engine!=='reader-v1/'+nextEngine))delete row.study
      s.resources={...cmd.selection}
      return s
    case 'erase':shape(cmd,'kind');return fresh(now,s.personal)
    case 'startProcedure':
      shape(cmd,'approved,kind')
      requireThat(cmd.approved===true&&!s.procedure)
      s.procedure=beginProcedure(now)
      return s
    case 'procedure':
      shape(cmd,'action,kind')
      requireThat(s.procedure)
      s.procedure=manageProcedure(s.procedure,cmd.action,now)
      return s
    case 'forgetProcedure':
      shape(cmd,'kind')
      delete s.procedure
      for(const row of s.goals){delete row.procedureGrant;delete row.procedureVersion}
      return s
    case 'start':
      shape(cmd,cmd.delivery===true?'approved,delivery,kind':'approved,kind')
      requireThat(cmd.approved===true&&!s.learning)
      s.learning=begin(now)
      if(cmd.delivery)s.learning.delivery=true
      return s
    case 'learn':
      shape(cmd,'action,kind')
      requireThat(s.learning)
      s.learning=manage(s.learning,cmd.action,now)
      return s
    case 'forgetLearning':
      shape(cmd,'kind')
      delete s.learning
      for(const row of s.goals)delete row.grant
      return s
    case 'new':{
      shape(cmd,'criterion,goal,kind')
      const goal=clean(cmd.goal,600),criterion=cmd.criterion===''?'':clean(cmd.criterion,200)
      requireThat(s.goals.length<48,'This workspace is full.')
      const id=randomUUID()
      const key=(t:string)=>[...words(t)].sort().join(' ')
      const repeat=s.goals.some(row=>key(row.goal)===key(goal))
      s.goals.push({id,goal,criterion,created:now,confirmed:!!criterion,answers:[],completed:[],extra:[],
        procedureGrant:repeat||s.procedure?.stopped?undefined:s.procedure?.since,
        procedureVersion:repeat||s.procedure?.stopped?undefined:procedureVersion(s.procedure),
        grant:repeat||s.learning?.stopped?undefined:s.learning?.since})
      s.selected=id
      return s
    }
    case 'open':
      shape(cmd,'id,kind')
      requireThat(s.goals.some(g=>g.id===cmd.id))
      s.selected=cmd.id
      return s
    case 'record':{
      shape(cmd,'approved,'+(cmd.attached===true?'attached,':'')+'category,days,'+(cmd.heading!==undefined?'heading,':'')+'kind,replace,source,text,topic'+(cmd.validDays!==undefined?',validDays':''))
      if(cmd.validDays!==undefined)requireThat([1,7,30].includes(cmd.validDays)&&cmd.validDays<cmd.days)
      const {category,days,replace}=cmd
      requireThat(cmd.approved===true&&[1,7,30,365].includes(days)&&
        ['fact','preference','observation','opinion'].includes(category)&&typeof replace==='string')
      const prior=s.notes.find(n=>n.id===replace)
      if(replace)requireThat(prior&&!prior.claim)
      const project=cmd.attached?s.selected:undefined
      if(cmd.attached)requireThat(project&&s.goals.some(g=>g.id===project&&!g.closed))
      // Editing cannot make a project-private record available across projects.
      if(prior?.project)requireThat(project===prior.project)
      const text=clean(cmd.text,200),source=clean(cmd.source,80),topic=clean(cmd.topic,60).normalize('NFKC').toLowerCase()
      if(cmd.heading!==undefined){
        requireThat(project&&category==='fact','Keep a heading only with a confirmed fact for this project.')
        requireThat(clean(cmd.heading,96)===cmd.heading&&!/<\/?think>/iu.test(cmd.heading))
      }
      if(replace)removeNotes(s,[replace])
      requireThat(s.notes.length<60)
      s.notes.unshift({id:randomUUID(),text,source,topic,category,project,at:now,until:now+days*day,
        ...(cmd.validDays?{validUntil:now+cmd.validDays*day}:{}),
        state:'unverified'})
      if(cmd.heading)(s.headings??={})[s.notes[0].id]=cmd.heading
      refreshRecord(project)
      return s
    }
    case 'addNote':
      shape(cmd,'kind,text')
      requireThat(s.notes.length<60)
      s.notes.unshift({id:randomUUID(),text:clean(cmd.text,200),source:'Owner note',state:'confirmed',until:now+30*day})
      for(const g of s.goals)delete g.answer
      for(const g of s.goals)if(g.ai&&!g.closed&&recall(s.notes,g.goal+' '+g.criterion,g.id).includes(s.notes[0]))resetPlan(g)
      return s
    case 'saveDocument':
    case 'forgetDocument':
    case 'pinPlan':{
      const row=s.goals.find(x=>x.id===cmd.project)
      requireThat(s.personal&&row&&s.selected===row.id)
      if(cmd.kind==='saveDocument'){
        shape(cmd,'kind,name,project,text')
        const name=clean(cmd.name,160)
        requireThat(!row.closed&&/\.(md|txt)$/i.test(name)&&!/[\\/]/.test(name)&&
          typeof cmd.text==='string'&&cmd.text.trim()&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(cmd.text)&&
          Buffer.byteLength(cmd.text)<=32768,'Choose a plain text or Markdown file up to 32 KB.')
        const docs=s.goals.flatMap(g=>g.documents??[])
        requireThat(docs.length<48&&Buffer.byteLength(JSON.stringify(docs))+Buffer.byteLength(JSON.stringify(cmd.text))<=524288,
          'The private document folder is full. Remove a file first.')
        const documents=row.documents??=[]
        documents.push({id:randomUUID(),name,text:cmd.text})
      }else if(cmd.kind==='forgetDocument'){
        shape(cmd,'id,kind,project')
        requireThat(row.documents?.some(d=>d.id===cmd.id))
        row.documents=row.documents!.filter(d=>d.id!==cmd.id)
        if(!row.documents.length)delete row.documents
      }else{
        shape(cmd,'at,kind,project')
        if(cmd.at===null)delete row.planTurn
        else{
          const turn=row.thread?.find(t=>t.at===cmd.at)
          requireThat(turn)
          adoptPlan(s,row.id,turn,false,now)
        }
      }
      return s
    }
    case 'clearThread':{
      shape(cmd,'kind,project')
      const row=s.goals.find(x=>x.id===cmd.project)
      requireThat(s.personal&&row&&s.selected===row.id)
      delete row.planTurn
      delete row.thread
      return s
    }
    case 'forgetLocalDraft':{
      shape(cmd,'kind,project')
      const row=s.goals.find(g=>g.id===cmd.project&&g.id===s.selected)
      requireThat(s.personal&&row?.localDraft)
      delete row.localDraft
      return s
    }
    case 'forgetHeading':
      shape(cmd,'id,kind')
      requireThat(typeof cmd.id==='string'&&s.headings&&Object.hasOwn(s.headings,cmd.id))
      dropHeadings(s,[cmd.id])
      return s
    case 'forgetNote':
      shape(cmd,'id,kind')
      requireThat(s.notes.some(n=>n.id===cmd.id))
      removeNotes(s,[cmd.id])
      return s
    case 'roleOutcome':{
      shape(cmd,'approved,id,kind,project,result')
      const row=s.goals.find(x=>x.id===cmd.project)?.answers.find(x=>x.id===cmd.id)
      requireThat(cmd.approved===true&&row?.reviewUntil&&now<row.reviewUntil)
      if(cmd.result==='forget'){
        requireThat(row.outcome)
        delete row.reviewUntil
        delete row.outcome
      }else{
        requireThat(cmd.result==='delivered'||cmd.result==='failed')
        requireThat(row.outcome||(cmd.project===s.selected&&row.status==='committed'))
        row.outcome={result:cmd.result,at:now}
      }
      return s
    }
    case 'forgetContact':
      shape(cmd,'id,kind')
      requireThat(s.known.some(x=>x.id===cmd.id))
      forgetRole(s,cmd.id)
      s.known=s.known.filter(x=>x.id!==cmd.id)
      return s
  }
  const g=s.goals.find(x=>x.id===s.selected)
  requireThat(g&&(!g.closed||cmd.kind==='forgetAnswer'||cmd.kind==='withdraw'||cmd.kind==='remember'))
  const {signals,sources,excluded,view:v}=prepare(s,g,now)
  switch(cmd.kind){
    case 'keepLocalDraft':{
      shape(cmd,'approved,kind,project,text')
      requireThat(s.personal&&cmd.approved===true&&cmd.project===g.id&&!v.grounding?.blocked&&
        v.plan.mode!=='reconsider'&&!v.catchUp.conflicts.length&&!v.answer?.held)
      const notes=v.pool.filter(n=>!n.claim&&n.project===g.id).slice(0,3)
      // Revisions can retain earlier material. Keep every dependency and
      // never renew the original retention window through a rewrite.
      // An edited copy may also depend on notes found by the Doer outside the initial selection.
      const ids=new Set([...(g.localDraft?.sources??[]),...notes.map(n=>n.id),...(g.thread?.at(-1)?.sources??[])])
      const dependencies=v.pool.filter(n=>ids.has(n.id))
      requireThat(typeof cmd.text==='string'&&Buffer.byteLength(cmd.text)<=draftBytes)
      clean(cmd.text.replace(/\n/g,' '),draftBytes)
      g.localDraft={text:cmd.text.trim(),sources:[...ids],at:now,
        until:Math.min(g.localDraft?.until??now+7*day,...dependencies.map(n=>Math.min(n.until,n.validUntil??Infinity)))}
      return s
    }
    case 'lookup':{
      const adaptive=cmd.topics==='adaptive'
      shape(cmd,'approved,broader,context,ids,kind,'+(cmd.labels===true?'labels,':'')+'project,question'+
        (adaptive||cmd.topics==='all'||cmd.topics==='headings'?',topics':'')+
        (cmd.verify===true?',verify':'')+(adaptive?',version':''))
      const engine=memoryEngine(s.resources??standard)
      requireThat(cmd.project===g.id&&cmd.approved===true&&typeof cmd.broader==='boolean'&&
        engine.start&&services.onFinding&&v.canLookup)
      const question=clean(cmd.question,240)
      requireThat(!excluded(question))
      if(cmd.topics)requireThat(!cmd.labels&&!cmd.broader&&(!g.study||!!g.study.context||!!g.study.pilot))
      if(adaptive)requireThat(g.study?.context&&g.study.phase==='active'&&cmd.version===g.study.version)
      let projection=cmd.topics?projectContext(v.pool,question,g.id,adaptive?g.study!.context!.minimum:'all'):undefined
      if(cmd.topics==='headings'){
        requireThat(projection&&projection.notes.some(n=>v.availableHeadings?.[n.id]),
          'No heading is available for this lookup.')
        projection=withHeadings(projection,v.availableHeadings)
      }
      if(adaptive){
        const original=projectContext(v.pool,question,g.id,'plain')
        requireThat(projection!.snapshot.context.some((text,i)=>text!==original.snapshot.context[i]),
          'This method changes nothing for this question. Use ordinary lookup.')
      }
      const notes=projection?.notes??lookupNotes(v.pool,question,g.id,cmd.broader,
        g.study?.phase==='active'&&!g.study.context&&!g.study.pilot?g.study.weights:undefined)
      const context=projection?.snapshot.context??lookupContext(notes,cmd.labels)
      requireThat(notes.length&&JSON.stringify(cmd.ids)===JSON.stringify(notes.map(n=>n.id))&&
        JSON.stringify(cmd.context)===JSON.stringify(context),'Check the records again before searching.')
      const job=memoryJob(question,notes,!!cmd.labels,context)
      const start=engine.start
      async function read(input:typeof job){
        guard()
        const result=await (services.readMemory??memoryCall)(input,signal,start,engine.config)
        guard()
        meter(result)
        return readFinding(result.raw,notes)
      }
      let finding=await read(job)
      if(adaptive&&'hold' in finding&&finding.hold==='unsupported')g.study!.phase='withdrawn'
      if(cmd.verify===true&&'answer' in finding){
        finding=corroborate(finding,await read(verificationJob(job)))
      }
      services.onFinding(finding)
      break
    }
    case 'startReaderTrial':{
      shape(cmd,'approved,kind,project')
      const assignment=s.resources??standard
      requireThat(!g.study&&cmd.approved===true&&cmd.project===g.id&&v.canLookup&&memoryEngine(assignment).name==='thinking')
      g.study=startStudy(now)
      g.study.phase='testing'
      g.study.pilot={engine:'reader-v1/'+contextReader(assignment),stats:emptyQualification(),baselineHits:0}
      break
    }
    case 'stopReader':
      shape(cmd,'kind,project,version')
      requireThat(cmd.project===g.id&&g.study?.pilot&&cmd.version===g.study.version&&g.study.phase==='active')
      g.study.phase='withdrawn'
      break
    case 'compareReader':
    case 'useReader':{
      const study=g.study,baseline=memoryEngine(s.resources??standard)
      const trial=cmd.kind==='compareReader'
      shape(cmd,trial?'answer,approved,kind,preview,project,question,support,version':'approved,kind,preview,project,question,version')
      shape(cmd.preview,'context,ids')
      requireThat(study?.pilot&&study.phase===(trial?'testing':'active')&&cmd.version===study.version&&
        cmd.approved===true&&cmd.project===g.id&&v.canLookup&&baseline.start&&baseline.name==='thinking')
      const question=clean(cmd.question,240)
      const {notes,snapshot}=projectContext(v.pool,question,g.id,'plain')
      requireThat(!excluded(question)&&trialScope(question,notes,g.id)&&
        JSON.stringify(snapshot.ids)===JSON.stringify(cmd.preview.ids)&&
        JSON.stringify(snapshot.context)===JSON.stringify(cmd.preview.context),'Review current project facts before comparing.')
      registerReaderExample(study,notes,question,now)
      const job=memoryJob(question,notes,false,snapshot.context)
      const start=baseline.start
      const quick=memoryEngine({...standard,memory:'gemma'})
      async function runReader(config:typeof baseline.config){
        guard()
        const result=await (services.readMemory??memoryCall)(job,signal,start,config)
        guard()
        meter(result)
        return {finding:readFinding(result.raw,notes),ms:result.ms,output:result.output}
      }
      if(trial){
        requireThat(Array.isArray(cmd.support)&&(cmd.support.length===0)===(study.pilot.stats.checks===3)&&
          cmd.support.length<=2&&new Set(cmd.support).size===cmd.support.length&&
          cmd.support.every(id=>snapshot.ids.includes(id)))
        const answer=cmd.support.length?clean(cmd.answer,160):''
        requireThat(answer===cmd.answer&&(!answer||notes.some(n=>cmd.support.includes(n.id)&&n.text.includes(answer))))
        const matches=(f:Finding)=>exactFinding(f,cmd.support,answer?[answer]:[])
        const first=await runReader(baseline.config)
        const candidate=await runReader(quick.config)
        if(matches(first.finding))study.pilot.baselineHits++
        observeReader(study.pilot.stats,matches(candidate.finding),candidate,first,4)
        study.phase=readerVerdict(study.pilot.stats)
      }else{
        requireThat(services.onFinding&&readerVerdict(study.pilot.stats)==='ready')
        const {finding}=await runReader(quick.config)
        study.monitored++
        if('hold' in finding&&finding.hold==='unsupported')study.phase='withdrawn'
        services.onFinding(finding)
      }
      break
    }
    case 'startContextStudy':
      shape(cmd,'approved,kind,project')
      requireThat(!g.study&&cmd.approved===true&&cmd.project===g.id&&v.canLookup)
      g.study=startStudy(now)
      g.study.context={minimum:0,engine:contextReader(s.resources??standard)}
      break
    case 'reportContextMiss':
      shape(cmd,'kind,project,version')
      requireThat(cmd.project===g.id&&g.study?.context&&g.study.phase==='active'&&cmd.version===g.study.version)
      g.study.phase='withdrawn'
      break
    case 'teachContext':
    case 'checkContext':{
      const training=cmd.kind==='teachContext'
      shape(cmd,training?'approved,kind,project,question,target,version':
        'answer,approved,candidate,kind,plain,project,question,target,version')
      const question=clean(cmd.question,240),study=g.study,engine=memoryEngine(s.resources??standard)
      requireThat(cmd.approved===true&&cmd.project===g.id&&study?.context&&cmd.version===study.version&&
        !excluded(question)&&engine.start&&v.canLookup&&study.phase===(training?'learning':'testing'))
      const wanted=prepareContextCheck(study,v.pool,g.id,question,cmd.target,now)
      if(training)break
      const answer=clean(cmd.answer,160)
      requireThat(wanted&&wanted.text.includes(answer),'Copy the exact short answer from your chosen passage.')
      const preview=(mode:'plain'|number,expected:Snapshot)=>{
        const {notes,snapshot}=projectContext(v.pool,question,g.id,mode)
        shape(expected,'context,ids')
        requireThat(JSON.stringify(expected.ids)===JSON.stringify(snapshot.ids)&&
          JSON.stringify(expected.context)===JSON.stringify(snapshot.context),'Review both sets of records again.')
        return {notes,job:memoryJob(question,notes,false,snapshot.context)}
      }
      const plain=preview('plain',cmd.plain),candidate=preview(study.context.minimum,cmd.candidate)
      requireThat(plain.job.data!==candidate.job.data,'Both views are identical. Try a different question.')
      const read=services.readMemory??memoryCall
      const first=await read(plain.job,signal,engine.start,engine.config)
      guard()
      meter(first)
      const second=await read(candidate.job,signal,engine.start,engine.config)
      guard()
      meter(second)
      scoreContext(study,readFinding(first.raw,plain.notes),readFinding(second.raw,candidate.notes),wanted.id,answer)
      break
    }
    case 'startMemoryStudy':
      shape(cmd,'approved,kind,project')
      requireThat(!g.study&&cmd.approved===true&&cmd.project===g.id)
      g.study=startStudy(now)
      break
    case 'teachMemory':{
      shape(cmd,'approved,kind,project,question,target,version')
      const question=clean(cmd.question,240)
      requireThat(!excluded(question)&&cmd.approved===true&&cmd.project===g.id&&g.study&&cmd.version===g.study.version)
      teach(g.study,v.pool,g.id,question,cmd.target,now)
      break
    }
    case 'approveMemory':
      shape(cmd,'approved,kind,project,version')
      requireThat(cmd.approved===true&&cmd.project===g.id&&g.study?.phase==='ready'&&
        cmd.version===g.study.version&&(g.study.pilot?readerVerdict(g.study.pilot.stats)==='ready':g.study.wins>=2))
      g.study.phase='active'
      g.study.last=now
      break
    case 'forgetMemoryStudy':
      shape(cmd,'kind,project,version')
      requireThat(cmd.project===g.id&&g.study&&cmd.version===g.study.version)
      delete g.study
      break
    case 'checkConditions':{
      shape(cmd,'approved,conditions,evidence,ids,kind,profile,project,role'+(cmd.role==='write'?',speaker':''))
      const {role,ids,evidence,conditions}=cmd
      requireThat(cmd.approved===true&&cmd.project===g.id&&services.onConditions&&
        Array.isArray(conditions)&&conditions.length===2&&conditions[0]!==conditions[1]&&
        Array.isArray(evidence)&&fitsCheck(role,evidence)&&Array.isArray(ids)&&new Set(ids).size===ids.length)
      for(const field of [...conditions,...evidence])
        requireThat(clean(field,170)===field&&!excluded(field)&&!/<\/?think>/iu.test(field))
      const memory=role==='write'||role==='read'
      const settings=s.resources??standard
      const engine=memory?memoryEngine(settings):localEngine(settings,'dependency')
      requireThat(engine.start&&(engine.name==='gemma'||engine.name==='thinking')&&cmd.profile===engine.name)
      requireThat(memory?v.canLookup:g.confirmed&&!v.catchUp.conflicts.length&&
        v.plan.mode!=='reconsider'&&!v.grounding?.blocked)
      if(role==='write'){
        requireThat(!ids.length&&cmd.speaker!==undefined)
        checkExcerpt({speaker:cmd.speaker,text:evidence[0]})
        requireThat(!excluded(cmd.speaker+' '+evidence[0]))
      }
      else if(role==='fit'){
        requireThat(ids.length===1&&v.contacts.some(c=>c.id===ids[0]&&c.skill===evidence[0]))
      }else{
        requireThat(ids.length===evidence.length)
        for(const [i,id] of ids.entries()){
          const n=v.pool.find(r=>r.id===id)
          requireThat(n&&!n.claim&&n.category==='fact'&&n.project===g.id&&n.text===evidence[i],
            'Choose current facts from this project and check their wording again.')
        }
      }
      const job=conditionJob({conditions,evidence},'split')
      const call=await (services.readMemory??memoryCall)(job,signal,engine.start,engine.config)
      guard()
      meter(call)
      let result:Judgments|undefined
      try{
        const answer=JSON.parse(call.raw)
        shape(answer,'first,second')
        if(labels.includes(answer.first)&&labels.includes(answer.second))result=[answer.first,answer.second]
      }catch{ /* An unusable response cannot imply support. */ }
      services.onConditions(result)
      break
    }
    case 'proposeClaim':{
      shape(cmd,'approved,input,kind,project')
      checkExcerpt(cmd.input)
      const engine=memoryEngine(s.resources??standard)
      requireThat(cmd.approved===true&&cmd.project===g.id&&services.onProposal&&engine.start&&
        !excluded(cmd.input.speaker+' '+cmd.input.text))
      const result=await (services.proposeClaim??proposeClaim)(cmd.input,signal,engine.start,engine.config)
      guard()
      meter(result)
      // EXP-119 found a verbatim refusal labelled as a positive assertion.
      // Let the owner classify the passage independently, even on a valid span.
      const c=result.claim
      services.onProposal(c&&{subject:c.subject,object:c.object,quote:c.quote})
      break
    }
    case 'saveClaim':{
      const claim=attribution(cmd)
      const text=describeClaim(claim)
      requireThat(cmd.project===g.id&&text.length<=360&&!excluded(text+' '+cmd.source))
      if(cmd.replace){
        requireThat(s.notes.some(n=>n.id===cmd.replace&&n.claim&&n.project===g.id))
        removeNotes(s,[cmd.replace])
      }
      requireThat(s.notes.length<60)
      const usable=claim.use==='evidence'
      s.notes.unshift({id:randomUUID(),claim,text,project:g.id,topic:claimTopic(claim),source:cmd.source,
        category:usable?'fact':'observation',state:'unverified',at:now,until:now+cmd.days*day,
        validUntil:now+cmd.validDays*day})
      if(usable)refreshRecord(g.id)
      break
    }
    case 'forgetAnswer':
      shape(cmd,'kind')
      delete g.answer
      break
    case 'ask':{
      shape(cmd,'approved,context,'+(cmd.focused===true?'focused,':'')+'kind,'+(cmd.previous!==undefined?'previous,':'')+(cmd.projectOnly===true?'projectOnly,':'')+'question')
      const question=clean(cmd.question,240)
      const prior=cmd.previous===undefined?undefined:g.answer
      if(cmd.previous!==undefined)requireThat(prior&&!prior.held&&prior.question===cmd.previous&&!excluded(prior.question))
      const projection=cmd.focused?focus(v.pool,question,g.goal+' '+g.criterion,!!cmd.projectOnly):
        cmd.projectOnly?sources.filter(n=>n.project===g.id):sources
      if(cmd.focused)requireThat(projection.length>0)
      const context=projection.map(n=>n.text)
      const engine=cmd.focused?memoryEngine(s.resources??standard):localEngine(s.resources??standard,'draft')
      requireThat(engine.start&&v.canAsk&&cmd.approved===true&&(!cmd.projectOnly||projection.length)&&JSON.stringify(cmd.context)===JSON.stringify(context))
      // No previous answer, correspondence, task or project export is input.
      // Original intent remains visible to the model even for a short follow-up.
      const result=await (services.reason??reason)({goal:prior?'Earlier question: '+prior.question+' Current question: '+question:question,criterion:g.criterion,
        project:g.goal,context,...(g.need?{scope:g.need}:{})},signal,engine.start,'example',engine.config)
      guard()
      meter(result)
      const d=result.draft
      const checked=ground(d,projection)
      const delivery=/(?:^|[.!?:]\s*|\b(?:then|please|must|should|and|to)\s+)(?:send|post|publish|email|call|invite|contact|upload|pay|buy|order)\b/i
      const held=checked.blocked||d.mode==='reconsider'||excluded(JSON.stringify(d))||
        [d.strategy,d.question,d.gap].some(t=>delivery.test(t))
      const trial=d.tasks[0]??''
      const text=held?'Hold this suggestion and check the sources.':d.mode==='proceed'?d.strategy:d.question||d.gap
      g.answer={at:now,until:prior?.until??now+day,engine:engine.label,question,text,held,
        ...(prior?{earlier:[...prior.earlier??[],{question:prior.question,text:prior.text}].slice(-2)}:{}),check:held?'':delivery.test(trial)?'Review the sources privately before deciding what to do.':trial}
      break
    }
    case 'inspect':
    case 'fit':{
      const engine=localEngine(s.resources??standard,'dependency')
      requireThat(cmd.approved===true&&engine.start&&g.confirmed&&!v.catchUp.conflicts.length&&
        v.plan.mode!=='reconsider'&&services.onReview)
      let input
      if(cmd.kind==='inspect'){
        shape(cmd,'approved,context,deliverable,ids,kind'+(cmd.question!==undefined?',question':''))
        if(cmd.question!==undefined)requireThat(g.answer&&!g.answer.held&&cmd.question===g.answer.question&&cmd.deliverable===g.answer.text)
        requireThat(Array.isArray(cmd.ids)&&cmd.ids.length<=8&&new Set(cmd.ids).size===cmd.ids.length)
        const notes=cmd.ids.map(id=>{
          const note=v.pool.find(n=>n.id===id)
          requireThat(note)
          return note.text
        })
        requireThat(JSON.stringify(notes)===JSON.stringify(cmd.context))
        input={goal:cmd.question??g.goal,criterion:g.criterion,deliverable:clean(cmd.deliverable,1000),notes}
      }else{
        shape(cmd,'approved,id,kind,role,skill')
        const offer=v.contacts.find(p=>p.id===cmd.id)
        requireThat(offer&&offer.skill===cmd.skill)
        input={role:clean(cmd.role,240),skill:offer.skill}
      }
      const result=await (services.inspect??inspect)(input,signal,engine.start,engine.config)
      guard()
      meter(result)
      services.onReview(result.review)
      break
    }
    case 'letter':
      shape(cmd,'approved,kind,question,recipient')
      requireThat(v.canAskGuest&&cmd.approved===true&&cmd.recipient==='Mira'&&clean(cmd.question,500)===cmd.question)
      // Reserve before SMTP. Even an uncertain delivery consumes the attempt.
      s.guestAsked=true
      break
    case 'need':
      shape(cmd,'kind,need')
      requireThat(v.dependency.canReview&&['solo','outside','unclear','reset'].includes(cmd.need))
      requireThat(cmd.need!==g.need)
      revise(g)
      if(cmd.need==='reset'){delete g.need;delete g.assessment}
      else g.need=cmd.need
      break
    case 'reviewNeed':{
      shape(cmd,'approved,criterion,goal,kind')
      requireThat(cmd.approved===true&&v.dependency.canReview&&cmd.goal===g.goal&&cmd.criterion===g.criterion&&!g.need)
      const input={goal:g.goal,criterion:g.criterion}
      const engine=localEngine(s.resources??standard,'dependency')
      requireThat(engine.start)
      const result=await (services.reviewNeed??reviewDependency)(input,signal,engine.start,engine.config)
      meter(result)
      g.reviewEngine=engine.label
      guard()
      if(result.need!==v.dependency.need)revise(g)
      g.assessment=result
      break
    }
    case 'useTask':
      shape(cmd,'kind,text,version')
      requireThat(v.suggestedTask&&cmd.text===v.suggestedTask&&s.procedure?.candidate?.version===cmd.version)
      g.acceptedStep=v.suggestedTask
      g.extra.push(v.suggestedTask)
      break
    case 'confirm':{
      shape(cmd,'criterion,kind')
      requireThat(v.canChange)
      const criterion=clean(cmd.criterion,200)
      if(criterion!==(g.criterion||v.plan.criterion))resetPlan(g)
      if(g.criterion!==criterion){
        delete g.answer
        if(g.criterion)revise(g)
        delete g.assessment
        if(g.need!=='solo')delete g.need
      }
      g.criterion=criterion
      g.confirmed=true
      break
    }
    case 'discardDraft':
      shape(cmd,'kind')
      requireThat(g.ai)
      resetPlan(g)
      break
    case 'example':
    case 'reason':{
      shape(cmd,'approved,context,kind')
      requireThat(cmd.approved===true&&v.canReason&&JSON.stringify(cmd.context)===JSON.stringify(v.context))
      const engine=localEngine(s.resources??standard,'draft')
      requireThat(engine.start)
      const answer=await (services.reason??reason)({goal:g.goal,criterion:g.criterion,context:v.context,
        ...(g.need?{scope:g.need}:{})},signal,engine.start,cmd.kind==='example'?'example':'plan',engine.config)
      meter(answer)
      g.draftEngine=engine.label
      guard()
      g.ai={...answer,example:cmd.kind==='example'?true:undefined,sources:sources.map(n=>n.id)}
      break
    }
    case 'task':{
      shape(cmd,'at,done,kind')
      requireThat(Number.isSafeInteger(cmd.at)&&v.tasks[cmd.at]&&typeof cmd.done==='boolean'&&!v.grounding?.blocked&&v.plan.mode!=='reconsider')
      const text=v.tasks[cmd.at].text
      g.completed=g.completed.filter(t=>t!==text)
      if(cmd.done)g.completed.push(text)
      break
    }
    case 'editStep':{
      shape(cmd,'expected,kind,message,project')
      const intent=stepCommand(clean(cmd.message,480))
      const steps=g.extra.filter(t=>t!==g.acceptedStep)
      requireThat(s.personal&&cmd.project===g.id&&intent&&(intent.kind==='rename'||intent.kind==='status')&&
        typeof cmd.expected==='string'&&steps[intent.index]===cmd.expected&&!v.plan.tasks.includes(cmd.expected)&&
        !v.grounding?.blocked&&!v.answer?.held&&v.plan.mode!=='reconsider'&&!v.catchUp.conflicts.length)
      if(intent.kind==='status'){
        g.completed=g.completed.filter(t=>t!==cmd.expected)
        if(intent.done)g.completed.push(cmd.expected)
      }else{
        const text=clean(intent.text,200)
        requireThat(!v.tasks.some(t=>t.text===text))
        g.extra[g.extra.indexOf(cmd.expected)]=text
        g.completed=g.completed.map(t=>t===cmd.expected?text:t)
      }
      break
    }
    case 'removeTask':{
      shape(cmd,'kind,project,text')
      requireThat(s.personal&&cmd.project===g.id&&typeof cmd.text==='string'&&g.extra.includes(cmd.text)&&
        cmd.text!==g.acceptedStep&&!v.plan.tasks.includes(cmd.text))
      g.extra=g.extra.filter(text=>text!==cmd.text)
      g.completed=g.completed.filter(text=>text!==cmd.text)
      break
    }
    case 'addTask':{
      shape(cmd,'kind,text')
      const text=clean(cmd.text,200)
      requireThat(g.extra.length<12&&!v.tasks.some(t=>t.text===text)&&!v.grounding?.blocked&&v.plan.mode!=='reconsider')
      g.extra.push(text)
      break
    }
    case 'order':
      shape(cmd,'checks,kind')
      requireThat(isOrder(cmd.checks))
      g.manual=cmd.checks.join()===v.suggested.join()?undefined:[...cmd.checks]
      break
    case 'invite':{
      shape(cmd,'approved,id,kind,message'+(cmd.review===true?',review':''))
      const recipient=v.contacts.find(x=>x.id===cmd.id)
      requireThat(cmd.approved===true&&g.confirmed&&recipient&&recipient.message+(cmd.review?reviewRequest:'')===cmd.message)
      const reply=await (services.exchange??exchange)({...recipient,message:cmd.message},signal)
      guard()
      const reviewable=reply==='reviewable'&&cmd.review===true
      const status=reply==='reviewable'?'committed':reply
      requireThat(status==='declined'||status==='committed')
      if(status==='declined')forgetRole(s,recipient.id)
      for(const row of s.goals)delete row.answer
      g.answers.push({id:recipient.id,status,at:now,until:now+hour/2,...(reviewable?{reviewUntil:now+7*day}:{})})
      break
    }
    case 'remember':{
      shape(cmd,'approved,id,kind')
      requireThat(cmd.approved===true&&v.replies.some(x=>x.id===cmd.id&&x.status==='committed')&&!s.known.some(x=>x.id===cmd.id))
      s.known.push({id:cmd.id,until:now+7*day})
      break
    }
    case 'withdraw':{
      shape(cmd,'id,kind')
      const a=g.answers.find(x=>x.id===cmd.id&&(x.status==='committed'||x.reviewUntil))
      requireThat(a)
      // A late withdrawal still removes the longer role grant. Do not
      // invalidate unrelated task progress after delivery already expired.
      if(a.status==='committed')retire(s,g,a)
      else{
        a.expired=false
        s.known=s.known.filter(x=>x.id!==a.id)
        forgetRole(s,a.id)
      }
      break
    }
    case 'finish':
      shape(cmd,'kind,outcome,success')
      requireThat(typeof cmd.success==='boolean'&&(!cmd.success||v.canFinish))
      delete g.study
      g.closed={success:cmd.success,outcome:clean(cmd.outcome,200)}
      if(s.procedure&&v.procedureEligible)s.procedure=observeProcedure(s.procedure,{
        id:g.id,criterion:g.criterion,outside:v.dependency.need==='outside',tasks:g.extra,success:cmd.success
      },now)
      if(s.learning&&v.learningEligible)s.learning=observe(s.learning,g.id,signals,v.checks,cmd.success,now)
      break
    default:requireThat(false)
  }
  return s
}
