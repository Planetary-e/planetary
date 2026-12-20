import { assess,type Need } from './dependency.ts'
import { reviewDependency } from './dependency-model.ts'
import { beginProcedure,describeProcedure,liveProcedure,manageProcedure,observeProcedure,suggestProcedure,type Procedure } from './procedure.ts'
import { ground } from './grounding.ts'
import { randomUUID } from 'node:crypto'
import { hour,line,requireThat } from '../policy.ts'
import { shape } from '../tools/contract.ts'
import { begin,live,manage,describe,recommend,observe,isOrder,type Learning,type Check } from './learning.ts'
import { reminders,type ObjectiveAction,type ObjectiveView,type Note,type Reply,type Contact } from './contract.ts'
import { originalNotes,recall,listingById,words } from './owner.ts'
import { exchange,commitment,type Exchange } from './contributor.ts'
import { calculations,matchPeople,outline } from './planning.ts'
import { reason } from './reasoning.ts'

type Goal={
  id:string,goal:string,criterion:string,confirmed:boolean,created:number,
  need?:Need,assessment?:Awaited<ReturnType<typeof reviewDependency>>,
  procedureGrant?:number,procedureVersion?:number,acceptedStep?:string,
  grant?:number,manual?:Check[],completed:string[],extra:string[],closed?:{success:boolean,outcome:string},
  ai?:Awaited<ReturnType<typeof reason>>&{sources:string[],example?:true},
  answers:{id:string,at:number,until:number,status:Reply['status'],expired?:boolean}[]
}
export type Workspace={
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
export function fresh(now:number):Workspace{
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
  if(g.ai)resetPlan(g)
  if(g.acceptedStep){
    g.extra=g.extra.filter(t=>t!==g.acceptedStep)
    g.completed=g.completed.filter(t=>t!==g.acceptedStep)
    delete g.acceptedStep
    delete g.procedureGrant
    delete g.procedureVersion
  }
}
function removeNotes(s:Workspace,ids:string[]){
  s.notes=s.notes.filter(n=>!ids.includes(n.id))
  for(const g of s.goals){
    // Completed tasks can contain source-derived wording too.
    if(g.ai?.sources.some(x=>ids.includes(x)))resetPlan(g)
    else if(!g.ai){
      const tasks=outline(g.goal,g.criterion,recall(s.notes,g.goal+' '+g.criterion)).tasks
      g.completed=g.completed.filter(text=>tasks.includes(text)||g.extra.includes(text)||text.startsWith('Check delivery from '))
    }
  }
}
function retire(s:Workspace,g:Goal,a:Goal['answers'][number],expired=false){
  a.status='withdrawn'
  a.expired=expired
  if(!expired)s.known=s.known.filter(x=>x.id!==a.id)
  g.completed=[]
}
function prune(s:Workspace,now:number){
  if(now<s.created){
    s.notes=[]
    s.known=[]
    delete s.learning
    delete s.procedure
    for(const g of s.goals){resetPlan(g);for(const a of g.answers)if(a.status==='committed')retire(s,g,a)}
  }
  s.learning=live(s.learning,now)
  s.procedure=liveProcedure(s.procedure,now)
  s.known=s.known.filter(x=>now<x.until&&x.until<=now+7*day)
  const ids=s.notes.filter(n=>n.until<=now||n.until>now+30*day).map(n=>n.id)
  if(ids.length)removeNotes(s,ids)
  for(const g of s.goals){
    if(!s.procedure||s.procedure.since!==g.procedureGrant){delete g.procedureGrant;delete g.procedureVersion}
    if(!s.learning||s.learning.since!==g.grant)delete g.grant
    for(const a of g.answers)if(a.status==='committed'&&(now<a.at||now>=a.until))retire(s,g,a,true)
  }
}
export function expiration(s:Workspace){
  const times=[...s.notes.map(n=>n.until),...s.known.map(x=>x.until),...s.goals.flatMap(g=>g.answers.filter(a=>a.status==='committed').map(a=>a.until))]
  if(s.procedure)times.push(s.procedure.until)
  if(s.learning)times.push(s.learning.until)
  return times.length?Math.min(...times):undefined
}
export function pruned(s:Workspace,now:number){
  const updated=structuredClone(s)
  prune(updated,now)
  return updated
}

function prepare(s:Workspace,g:Goal,now:number){
  const query=g.goal+' '+g.criterion
  const unavailable=s.goals.flatMap(row=>row.answers.filter(a=>a.status!=='committed'&&!a.expired)
    .map(a=>listingById(a.id)!.name.toLowerCase()))
  const excluded=(text:string)=>unavailable.some(x=>words(text).has(x))
  const evidence=recall(s.notes,query).filter(n=>!excluded(n.text+' '+n.source))
  const sources=evidence.filter(n=>n.state==='confirmed').sort((a,b)=>weight(b)-weight(a)).slice(0,8)
  function weight(n:Note){return n.id==='ledger'?3:n.id==='values'?2:n.source==='Owner note'?1:0}
  const context=sources.map(n=>n.text)
  const initial=assess(g.goal,g.criterion)
  const need=g.need??g.assessment?.need??initial.need
  const why=g.need?'You set this for this objective.':g.assessment?
    'Local Gemma assessment. Check it before relying on it.':initial.why
  const seek=need==='outside'||g.answers.length>0
  const outlinePlan=outline(g.goal,g.criterion,evidence,seek)
  const ai=outlinePlan.mode!=='reconsider'&&g.ai&&!excluded(JSON.stringify(g.ai.draft))?g.ai:undefined
  const grounding=ai&&ground(ai.draft,s.notes.filter(n=>n.state==='confirmed'&&ai.sources.includes(n.id)))
  const draft=ai?.draft??outlinePlan
  const people=matchPeople(query).filter(p=>!unavailable.includes(p.name.toLowerCase()))
  const signals={outside:s.learning?.delivery?need==='outside':!!people.length,uncertain:!!draft.gap||draft.mode==='clarify',
    constrained:/\b(?:limit\w*|time|budget|hours?|cost|deadline)\b|€/i.test(query)}
  const replies:Reply[]=g.answers.map(a=>({
    id:a.id,name:listingById(a.id)!.name,status:a.status,until:a.until,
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
  const rank=(p:typeof people[number])=>2*Number(missing.includes(p.role))+known(p.id)
  const contacts:Contact[]=available.sort((a,b)=>rank(b)-rank(a)).filter(p=>!roles('committed').includes(p.role))
    .map(({id,name,skill,channel,message})=>({id,name,skill,channel,message}))
  const retry=missing.length?available.find(p=>missing.includes(p.role)):undefined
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
  const scoped=!s.learning?.delivery||need!=='unclear'
  const suggested=recommend(scoped?s.learning:undefined,signals,now)
  const checks=g.manual??suggested
  const canChange=!g.closed&&!g.answers.length
  const canReason=canChange&&!g.completed.length&&!g.extra.length&&draft.mode!=='reconsider'
  const eligible=!grounding?.blocked&&g.confirmed&&!missing.length&&plan.mode!=='reconsider'&&tasks.length>0&&tasks.every(t=>t.done)
  const canFinish=!g.closed&&eligible
  const verdict=grounding?.blocked?'On hold. Restore the local outline or request another draft.':g.closed&&!g.closed.success?'Owner reported a setback.':missing.length?recovery:plan.mode==='reconsider'?'On hold. Reconsider the objective.':
    !g.confirmed?'Confirm what counts as success.':!eligible?'Pending · '+tasks.filter(x=>!x.done).length+' tasks still open.':
      g.closed?g.closed.success?'Owner reported success. Independent completion unverified.':'Owner reported a setback.':'Ready for owner assessment.'
  const canReview=canChange&&!g.completed.length&&draft.mode!=='reconsider'
  const dependency={need,why,owner:g.need,assessment:g.assessment,canReview}
  const learningEligible=scoped&&!!s.learning&&!s.learning.stopped&&g.grant===s.learning.since&&!g.closed
  const proc=s.procedure
  const version=procedureVersion(proc)
  const studyOpen=!!proc&&!proc.stopped&&proc.since===g.procedureGrant&&g.procedureVersion===version&&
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
  const timeline=evidence.filter(n=>n.state==='confirmed'&&n.until<=s.created+21*day)
    .sort((a,b)=>a.until-b.until).map(n=>new Date(n.until).toISOString().slice(0,10)+' · recheck '+n.source+' by this date.')
  const report=['PRIVATE · FICTIONAL WORKING BRIEF',g.goal,
    (g.confirmed?'Confirmed success criterion · ':'Proposed criterion · ')+plan.criterion,
    'Delivery · '+(need==='outside'?'Another person may be needed.':need==='solo'?'Start independently.':'Clarify whether another person is needed.'),
    'Approach · '+(ai?.example?'Private example · unverified':ai?'Unverified local Gemma draft':'Local outline'),plan.strategy,
    ...(grounding?.warnings??[]),
    ...evidence.filter(n=>grounding?.sources.includes(n.id)).map(n=>'Check against '+n.source),
    plan.question,plan.gap,'','Tasks',...tasks.map(t=>(t.done?'[x] ':'[ ] ')+t.text),
    '','Checks in order',...checks.map((k,i)=>(i+1)+'. '+reminders[k]+' · '+priorities[k]),
    '','Source register',...evidence.map(n=>n.source+' ['+n.state+'] '+n.text),
    ...facts,...timeline,'','Roles and dependencies',
    ...(seek?contacts:[]).map(c=>'Possible · '+c.name+' · '+c.skill+' · '+c.channel+' · no agreement'),
    ...replies.map(x=>x.name+' · '+x.status+(x.contribution?' · '+x.contribution+' · recheck by '+new Date(x.until).toISOString():'')),
    '','Assessment',verdict,g.closed?'Owner note · '+g.closed.outcome:'',
    'No external delivery, purchases, funding, legal commitments or independent certification.'].join('\n')
  const usage=ai&&{calls:ai.calls,input:ai.input,output:ai.output,ms:ai.ms}
  return {signals,sources,view:{example:ai?.example,dependency,suggestedTask,procedureEligible,grounding,id:g.id,goal:g.goal,criterion:g.criterion,confirmed:g.confirmed,plan,tasks,checks,suggested,next,
    calculations:facts,evidence,context,contacts:grounding?.blocked||g.closed||draft.mode==='reconsider'?[]:contacts,replies,report,verdict,closed:g.closed,usage,canReason,canFinish,canChange,learningEligible}}
}
export function display(state:Workspace,now:number):ObjectiveView{
  const s=pruned(state,now),g=s.goals.find(x=>x.id===s.selected)
  return {now,expires:expiration(s),goals:s.goals.map(x=>({id:x.id,goal:x.goal,closed:!!x.closed})),
    notes:s.notes,relationships:s.known.map(x=>({...x,name:listingById(x.id)!.name})),
    procedure:s.procedure&&describeProcedure(s.procedure,now),learning:s.learning&&describe(s.learning,now),current:g&&prepare(s,g,now).view}
}

export type Services={reviewNeed?:typeof reviewDependency,reason?:typeof reason,exchange?:Exchange,clock?:()=>number}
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
  switch(cmd.kind){
    case 'erase':shape(cmd,'kind');return fresh(now)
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
      requireThat(s.goals.length<48,'This fictional workspace is full.')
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
    case 'addNote':
      shape(cmd,'kind,text')
      requireThat(s.notes.length<60)
      s.notes.unshift({id:randomUUID(),text:clean(cmd.text,200),source:'Owner note',state:'confirmed',until:now+30*day})
      for(const g of s.goals)if(g.ai&&!g.closed&&recall(s.notes,g.goal+' '+g.criterion).includes(s.notes[0]))resetPlan(g)
      return s
    case 'forgetNote':
      shape(cmd,'id,kind')
      requireThat(s.notes.some(n=>n.id===cmd.id))
      removeNotes(s,[cmd.id])
      return s
    case 'forgetContact':
      shape(cmd,'id,kind')
      requireThat(s.known.some(x=>x.id===cmd.id))
      s.known=s.known.filter(x=>x.id!==cmd.id)
      return s
  }
  const g=s.goals.find(x=>x.id===s.selected)
  requireThat(g&&(!g.closed||cmd.kind==='withdraw'||cmd.kind==='remember'))
  const {signals,sources,view:v}=prepare(s,g,now)
  switch(cmd.kind){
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
      const result=await (services.reviewNeed??reviewDependency)(input,signal)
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
      const answer=await (services.reason??reason)({goal:g.goal,criterion:g.criterion,context:v.context,
        ...(g.need?{scope:g.need}:{})},signal,undefined,cmd.kind==='example'?'example':'plan')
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
      shape(cmd,'approved,id,kind,message')
      const recipient=v.contacts.find(x=>x.id===cmd.id)
      requireThat(cmd.approved===true&&g.confirmed&&recipient&&recipient.message===cmd.message)
      const status=await (services.exchange??exchange)(recipient,signal)
      guard()
      requireThat(status==='declined'||status==='committed')
      g.answers.push({id:recipient.id,status,at:now,until:now+hour/2})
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
      const a=g.answers.find(x=>x.id===cmd.id&&x.status==='committed')
      requireThat(a)
      retire(s,g,a)
      break
    }
    case 'finish':
      shape(cmd,'kind,outcome,success')
      requireThat(typeof cmd.success==='boolean'&&(!cmd.success||v.canFinish))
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
