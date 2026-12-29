import {libraryQuestion,reportMatch,lookup as skillLookup} from '../tools/skill-query.ts'
import {describeCapability,describeLibrary,normalizeSkills,reviseSkill} from './skills.ts'
import {maintain,personalAction,personalView,prunePersonal,type Asset} from './personal.ts'
import {applicationPackage} from '../tools/application-package.ts'
import {launchApp} from '../tools/application-launch.ts'
import {screen,startInput} from '../tools/application.ts'
import {blankForm} from '../tools/blank-form.ts'
import {checkServices,connectService,pendingService,refreshService} from './tool-service.ts'
import {eligibleSeries,inferCalculation,inferView,recentSeries} from './induction.ts'
import {splitRequest,matchRoutine,matchRange,type Shortcut} from '../tools/repeat.ts'
import {recordAssist} from './record-assist.ts'
import {sameFields,layout,projectRows} from '../tools/record-view.ts'
import {execute,preview as previewBlank} from '../tools/software.ts'
import {blankProgram} from './related.ts'
import {digest} from '../tools/runner.ts'
import {invite} from './record-guest.ts'
import {modify,propose,slots,matching,type SoftwareAction} from './software.ts'
import type {Preview as ProgramPreview} from '../tools/software.ts'
import {fingerprint,pruneShelf,sheetChange,sheetView,stage,type Shelf,type SheetAction} from './sheets.ts'
import type {Analysis} from '../tools/sheet.ts'
import {approvedCopy,scan,panel,references,refresh,revise,type Book,type Action} from './follow.ts'
import {review,version as adviceVersion,type Mode,type Learning,type Estimate} from './negotiation.ts'
import {createHash,randomUUID} from 'node:crypto'
import {hour,line,requireThat} from '../policy.ts'
import {shape} from '../tools/contract.ts'
import {display,type Workspace} from '../objective/workspace.ts'
import {isMessageBody} from '../mail.ts'
import {nodeAgent} from './node-agent.ts'
import {budget,ProjectLimit,type Accounts,type Limits} from './project-budget.ts'
import {hybrid,type Assignments,type ProjectTurn} from './mac-roles.ts'
import {readReply,wireId,type Receipt,type Preview} from './mail-reply.ts'
import {BeforeHandoff,address,searchIndex,type Catalog,type Lookup,type Outbox,type Source} from './project-tools.ts'

export type Task=
  | {kind:'research',catalog:Catalog,query:string}
  | {kind:'outreach',to:string,subject:string,body:string,replyTo?:string}
  | {kind:'schedule',instruction:string}
type Phase='queued'|'running'|'paused'|'done'|'accepted'|'uncertain'|'failed'|'attention'|'cancelled'|'expired'
type Job={id:string,project:string,task:Task,phase:Phase,at:number,due:number,until:number,deadline:number,reason?:string,
  seal:string,roles?:Assignments,mail?:string,receipt?:Receipt,steps:ProjectTurn[],sources?:Source[],calls:number,threadSize:number}
type Ledger=Accounts & {assets?:Asset[],quick?:{project:string,route:string,until:number}[],stamp:number,jobs:Job[],shelves?:Shelf[],books?:Book[],learning?:Learning[],holds?:{key:string,until:number}[]}
type Command={op:string,enabled?:boolean,token:string,project:string,approved?:true,limits?:Limits,task?:Task,due?:number,id?:string,
  software?:SoftwareAction,sheet?:SheetAction,target?:string,draft?:string,action?:Action,mode?:Mode,version?:string,raw?:string,decision?:'record'|'followup'|'declined'|'withdrawn',attachment?:boolean}
type Host={daily?:boolean,chatRoute?:()=>string|undefined,state:()=>Workspace,roles:()=>Assignments|undefined,available:()=>boolean,
  storage:{read:()=>Ledger|undefined,save:(ledger:Ledger)=>void},clock?:()=>number,
  lookup?:Lookup,outbox?:()=>Outbox|undefined,worker?:()=>ReturnType<typeof nodeAgent>}
const hash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
const pending=(j:Job)=>['queued','running','paused'].includes(j.phase)
function inspect(state:Workspace,project:string,now:number,prefix?:number){
  const goal=state.goals.find(g=>g.id===project)
  if(!state.personal||!goal||goal.closed)return
  const view=display({...state,selected:project},now)
  const w=view.current
  if(!w||w.answer?.held||w.grounding?.blocked||w.plan.mode==='reconsider'||w.catchUp.conflicts.length)return
  w.thread=goal.thread??[]
  const notes=state.notes.filter(n=>n.project===project)
  return {view,threadSize:w.thread.length,seal:hash([state.created,{...goal,thread:w.thread.slice(0,prefix)},notes]),until:Math.min(now+168*hour,goal.localDraft?.until??Infinity,
    ...notes.filter(n=>n.state==='confirmed').map(n=>Math.min(n.until,n.validUntil??Infinity)))}
}
function taskSpec(task:Task,box?:Outbox):Task{
  if(task.kind==='research'){
    shape(task,'catalog,kind,query')
    requireThat(['Wikipedia','Crossref'].includes(task.catalog))
    return {...task,query:line(task.query,200)}
  }
  if(task.kind==='outreach'){
    shape(task,task.replyTo===undefined?'body,kind,subject,to':'body,kind,replyTo,subject,to')
    if(task.replyTo!==undefined)requireThat(typeof task.replyTo==='string'&&task.replyTo.length===36)
    requireThat(task.to===address(task.to)&&box?.recipients.includes(task.to)&&isMessageBody(task.body)&&!/[\p{Cf}]/u.test(task.body))
    return {...task,subject:line(task.subject,160)}
  }
  shape(task,'instruction,kind')
  requireThat(task.kind==='schedule')
  return {...task,instruction:line(task.instruction,800)}
}

export function execution(host:Host){
  const now=host.clock??Date.now,ledger:Ledger=host.storage.read()??{stamp:now(),jobs:[]}
  const lookup=host.lookup??searchIndex()
  let replay:{project:string,id:string,hash:string,text:string,until:number}|undefined
  let refreshing:AbortController|undefined
  let busy:Promise<void>|undefined,active:{id:string,control:AbortController}|undefined
  let closed=false,version=randomUUID(),timer:NodeJS.Timeout|undefined
  const resources=budget(ledger,now,()=>host.storage.save(ledger))
  let guest:(Awaited<ReturnType<typeof invite>>&{project:string,seal:string})|undefined
  const assist=recordAssist(()=>{version=randomUUID()})
  function revokeGuest(){
    guest?.close()
    guest=undefined
    version=randomUUID()
  }
  function save(){
    replay=undefined
    ledger.stamp=now()
    host.storage.save(ledger)
    version=randomUUID()
  }
  function stop(j:Job,phase:Phase){
    j.phase=j.phase==='running'&&j.task.kind==='outreach'?'uncertain':phase
    if(active?.id===j.id)active.control.abort()
  }
  // Remove inputs and outputs if their project scope changes. Keep only a
  // non-content receipt for potentially dispatched mail.
  function reconcile(){
    if(!ledger.assets?.length&&!ledger.quick?.length&&!ledger.shelves?.length&&!ledger.books?.length&&!ledger.learning?.length&&!ledger.jobs.length&&!ledger.holds?.length&&!ledger.budgets?.length)return
    const time=now(),state=host.state()
    let changed=resources.prune(state.goals.map(g=>g.id))
    const rollback=time<ledger.stamp
    if(guest&&(rollback||state.selected!==guest.project||inspect(state,guest.project,time)?.seal!==guest.seal))revokeGuest()
    if(ledger.assets?.length){
      if(!state.personal){delete ledger.assets;changed=true}
      else if(prunePersonal(ledger.assets,new Set(state.goals.filter(g=>!g.closed).map(g=>g.id)),time,rollback))changed=true
    }
    if(ledger.quick?.length){
      const size=ledger.quick.length
      ledger.quick=ledger.quick.filter(e=>state.personal&&!rollback&&time<e.until&&
        state.goals.some(g=>g.id===e.project&&!g.closed))
      changed||=size!==ledger.quick.length
    }
    if(ledger.learning){
      const size=ledger.learning.length
      ledger.learning=ledger.learning.filter(entry=>!rollback&&entry.until>time&&entry.version===adviceVersion&&
        state.goals.some(g=>g.id===entry.project&&!g.closed))
      changed||=size!==ledger.learning.length
    }
    if(ledger.holds){
      const size=ledger.holds.length
      ledger.holds=ledger.holds.filter(item=>item.until>time)
      changed||=size!==ledger.holds.length
    }
    ledger.jobs=ledger.jobs.filter(j=>{
      const project=state.goals.some(g=>g.id===j.project)
      // Later conversation cannot silently authorize pending work. Completed
      // results survive appends, but losing any original context purges them.
      const live=project&&inspect(state,j.project,time,pending(j)?undefined:j.threadSize)
      if(project&&!rollback&&time<j.until&&j.task.kind==='outreach'&&!j.task.to)return true
      if(!project||time>=j.until||rollback||!live||live.seal!==j.seal){
        if(pending(j))stop(j,'cancelled')
        changed=true
        if(project&&!rollback&&time<j.until&&j.task.kind==='outreach'&&['accepted','uncertain'].includes(j.phase)){
          delete j.receipt
          j.task={kind:'outreach',to:'',subject:'',body:''}
          j.seal=live?live.seal:''
          return true
        }
        return false
      }
      if(pending(j)){
        if(time>=j.deadline){stop(j,'expired');changed=true}
        else if((j.roles&&hash([host.roles()])!==hash([j.roles]))||
          (j.mail&&host.outbox?.()?.version!==j.mail)){stop(j,'cancelled');changed=true}
      }
      return true
    })
    if(ledger.shelves){
      const size=ledger.shelves.length
      const origins=new Set<string>()
      for(const shelf of ledger.shelves){
        const source=state.goals.find(g=>g.id===shelf.project&&!g.closed)
        if(!source)continue
        for(const {active} of slots(shelf.software)){
          if(active&&!active.origin&&active.until>time&&source.thread?.some(t=>fingerprint(t)===active.source)&&
            (active.learnedFrom??[]).every(k=>source.thread?.some(t=>fingerprint(t)===k))){
            origins.add(active.id)
            for(const ancestor of active.ancestors??[])origins.add(ancestor)
          }
        }
      }
      ledger.shelves=ledger.shelves.filter(shelf=>{
        const goal=state.goals.find(g=>g.id===shelf.project)
        if(!state.personal||!goal||goal.closed)return false
        if(rollback){
          // A clock correction invalidates grants, never a local block.
          if(!shelf.guard)return false
          delete shelf.active
          delete shelf.offer
          delete shelf.previous
          delete shelf.software
          delete shelf.guard.issuer
          changed=true
        }
        if(pruneShelf(shelf,goal.thread??[],time,origins))changed=true
        if(shelf.software&&normalizeSkills(shelf.software,time))changed=true
        if(shelf.software&&checkServices(shelf.software,time))changed=true
        return !!(shelf.active||shelf.previous||shelf.offer||shelf.software||shelf.guard)
      })
      changed||=size!==ledger.shelves.length
    }
    if(ledger.books){
      const size=ledger.books.length
      ledger.books=ledger.books.filter(book=>{
        if(rollback||!state.personal||book.until<=time||!state.goals.some(g=>g.id===book.project&&!g.closed))return false
        if(refresh(book,references(state,book.project,ledger.jobs,time)))changed=true
        return true
      })
      changed||=size!==ledger.books.length
    }
    if(changed)save()
  }
  for(const j of ledger.jobs)if(j.phase==='running'){
    // A previous process may have handed off a message before crashing.
    j.phase=j.task.kind==='outreach'?'uncertain':j.task.kind==='schedule'?'paused':'failed'
  }
  reconcile()
  if(ledger.jobs.length||ledger.budgets?.length)save()
  function revision(seal:unknown,local:Assignments|undefined,mail:string|undefined,sources:ReturnType<typeof references>){
    return hash([version,seal,local,mail,host.chatRoute?.(),sources.map(s=>s.fingerprint)])
  }
  function chatChannel(project:string,route:string){
    reconcile()
    const live=()=>{
      const state=host.state()
      const scope=state.selected===project&&inspect(state,project,now())
      const book=scope?ledger.shelves?.find(s=>s.project===project)?.software:undefined
      return assist.inspect(state.selected,host.roles(),book,scope?scope.view.current?.thread??[]:[],now()).active
    }
    if(project!==host.state().selected)return
    return assist.channel(project,route,live)
  }
  // A choice to try shorter replies never selects a model or grants access.
  function quickReplies(project:string,route:string){
    reconcile()
    const state=host.state()
    return !closed&&project===state.selected&&host.chatRoute?.()===route&&!!inspect(state,project,now())&&
      !!ledger.quick?.some(e=>e.project===project&&e.route===route&&e.until>now())
  }
  function snapshot(){
    reconcile()
    const state=host.state(),project=state.selected
    const scope=project&&inspect(state,project,now())
    const roles=host.roles(),box=host.outbox?.()
    const local=roles&&!hybrid(roles)?roles:undefined
    const sender=box&&{from:box.from,recipients:box.recipients}
    const route=host.chatRoute?.()
    const quick=ledger.quick?.find(e=>e.project===project)
    const learned=ledger.learning?.find(e=>e.project===project)
    const book=ledger.books?.find(b=>b.project===project)
    const sources=project&&(scope||book)?references(state,project,ledger.jobs,now()):[]
    if(guest&&!guest.valid())revokeGuest()
    const software=scope?structuredClone(ledger.shelves?.find(x=>x.project===project)?.software):undefined
    const chat=assist.inspect(project,roles,software,scope?scope.view.current?.thread??[]:[],now())
    if(replay){
      const target=slots(software).find(s=>s.active?.id===replay?.id)?.active
      if(!software||!target||project!==replay.project||now()>=replay.until||digest(target)!==replay.hash)replay=undefined
      else software.replay={id:replay.id,text:replay.text}
    }
    if(software&&chat.view.eligible.length)software.chat=chat.view
    if(software&&slots(software).some(s=>s.active?.program.runtime==='records-1'||s.active?.routine?.derived)){
      software.targets=state.goals.filter(g=>g.id!==project&&!g.closed).map(({id,goal})=>({id,goal}))
    }
    return {project,local,sender,
      quick:route&&scope?{enabled:quick?.route===route,until:quick?.route===route?quick.until:undefined}:undefined,
      guest:guest&&structuredClone(guest.view),
      software:scope?personalView(ledger.assets??[],project!,software,now()):undefined,
      sheet:scope?sheetView(ledger.shelves?.find(x=>x.project===project)):undefined,
      follow:project&&(scope||book)?panel(book,sources,!scope):undefined,
      negotiation:scope||learned?{...review(learned),paused:!scope}:undefined,
      token:revision(scope&&scope.seal,local,box?.version,sources),
      resources:project?resources.status(project):undefined,
      jobs:ledger.jobs.filter(j=>j.project===project).map(({seal,mail,roles,receipt,...item})=>structuredClone({...item,
        received:receipt&&{from:receipt.from,ended:receipt.ended,reply:receipt.reply&&{
          body:receipt.reply.body,attachment:receipt.reply.attachment,followup:receipt.reply.followup}}})),
      counts:state.goals.map(g=>({id:g.id,n:ledger.jobs.filter(j=>j.project===g.id).length})).filter(c=>c.n)}
  }
  function sameContact(j:Job,project:string,to:string){
    return j.project===project&&j.task.kind==='outreach'&&j.task.to.toLowerCase()===to.toLowerCase()
  }
  const keyOf=(project:string,to:string)=>hash([project,to.toLowerCase()])
  function closeContact(job:Job,ended:'declined'|'withdrawn'){
    requireThat(job.task.kind==='outreach'&&job.task.to)
    const {to}=job.task
    let until=job.until
    for(const j of ledger.jobs){
      if(!sameContact(j,job.project,to))continue
      if(pending(j))stop(j,'cancelled')
      if(j.task.kind==='outreach'&&j.task.replyTo){
        j.task.body=''
        j.task.subject=''
      }
      until=Math.max(until,j.until)
      if(j.receipt){
        delete j.receipt.reply
        j.receipt.ancestors=[]
        j.receipt.ended=ended
      }
    }
    const holds=ledger.holds??=[]
    if(!holds.some(h=>h.key===keyOf(job.project,to)))holds.push({key:keyOf(job.project,to),until})
  }
  async function importReply(cmd:Command,job:Job,current:()=>boolean){
    const preview=cmd.op==='previewReply'
    shape(cmd,preview?'id,op,project,raw,token':'approved,attachment,decision,id,op,project,raw,token')
    const {receipt,task}=job
    requireThat(task.kind==='outreach'&&task.to&&receipt&&!receipt.ended&&cmd.raw)
    const {body,mid,attachment}=await readReply(cmd.raw,job.id,task.to,receipt)
    requireThat(!closed&&current()&&snapshot().token===cmd.token&&ledger.jobs.includes(job)&&job.receipt===receipt&&now()<job.until)
    requireThat(!ledger.jobs.some(j=>j.receipt?.seen.includes(hash(mid))||
      j.receipt&&wireId(j.id,j.receipt.from)===mid),'That message has already been processed.')
    if(preview){
      const review:Preview={body,attachment:attachment?.name}
      return {...snapshot(),review}
    }
    const decision=cmd.decision
    requireThat(cmd.approved===true&&typeof cmd.attachment==='boolean'&&(!cmd.attachment||attachment))
    requireThat(decision==='record'||decision==='followup'||decision==='declined'||decision==='withdrawn')
    if(decision==='declined'||decision==='withdrawn')closeContact(job,decision)
    else{
      requireThat(!/^(?:withdraw|decline|stop|unsubscribe)(?:[.!]|$)/im.test(body),'Review the participant’s request to stop.')
      // A newer reply supersedes any previous invitation to follow up.
      for(const row of ledger.jobs){
        if(!sameContact(row,job.project,task.to))continue
        if(pending(row))stop(row,'cancelled')
        if(row.receipt?.reply)row.receipt.reply.followup=false
      }
      receipt.reply={mid,body,followup:decision==='followup',...(cmd.attachment&&{attachment})}
    }
    receipt.seen.push(hash(mid))
    save()
    return snapshot()
  }
  async function follow(cmd:Command,current:()=>boolean){
    shape(cmd,'action,approved,op,project,token')
    const {action,project}=cmd
    const state=host.state(),time=now()
    requireThat(cmd.approved===true&&action&&state.personal&&current())
    const prior=ledger.books?.find(b=>b.project===project)
    requireThat(inspect(state,project,time)||prior&&['clear','retire','stopLearning','disable','forget','undoShortcut','stopObserving'].includes(action.kind))
    const result=await revise(prior,project,time,references(state,project,ledger.jobs,time),action)
    // An isolated trial may overlap expiry, a new reply, project switch
    // or revocation. Never commit a stale result, even after a restart.
    const live=snapshot()
    requireThat(!closed&&current()&&live.project===project&&live.token===cmd.token&&time<=now()&&
      (!result||now()<result.until&&!refresh(result,references(host.state(),project,ledger.jobs,now()))),
      'Work changed. Review it again.')
    const others=(ledger.books??[]).filter(b=>b.project!==project)
    ledger.books=result?[...others,result]:others
    save()
    return snapshot()
  }
  function storeShelf(project:string,next?:Shelf){
    if(next?.software)checkServices(next.software,now())
    refreshing?.abort()
    const others=(ledger.shelves??[]).filter(s=>s.project!==project)
    ledger.shelves=next?[...others,next]:others
    save()
  }
  // The owner index is a projection. Never return definitions, state, inputs,
  // outputs, thread messages or an execution token for another project.
  function library(){
    reconcile()
    const time=now(),state=host.state()
    const entries:{id:string,project:string,kind:'software'|'sheet',personal?:boolean,name:string,review:boolean,learned:boolean,runs:number,until:number,disabled?:boolean,
      app?:boolean,skill?:boolean,attention?:boolean,retired?:boolean,automated?:boolean}[]=[]
    for(const shelf of ledger.shelves??[]){
      const project=shelf.project
      const scope=inspect(state,project,time)
      if(!scope||time>=scope.until)continue
      for(const slot of ['offer','active'] as const){
        const sheet=shelf[slot],review=slot==='offer'
        for(const software of review?[shelf.software?.offer]:slots(shelf.software).map(s=>s.active))
        if(software)entries.push({project,review,kind:'software',id:software.id,name:software.program.name,
          ...(software.program.runtime==='app-1'&&{app:true}),
          ...(!review&&(software.skill||software.routine)&&{skill:true}),
          ...(!review&&(software.automatic||software.service&&!software.service.failed)&&{automated:true}),
          ...((software.restored||software.skill?.failed||software.service?.failed||software.conflict)&&{attention:true}),
          ...(software.disabled&&{disabled:true}),learned:!!software.learnedFrom,runs:software.runs,until:software.until})
        if(sheet)entries.push({project,review,kind:'sheet',id:sheet.id,name:sheet.program.labels[0]||'Table analysis',
          learned:false,runs:sheet.runs,until:sheet.until})
      }
    }
    for(const a of ledger.assets??[])for(const c of a.copies){
      const scope=inspect(state,c.project,time)
      if(scope&&scope.until>time)entries.push({project:c.project,review:false,kind:'software',personal:true,
        id:c.id,name:a.program.name,app:true,skill:true,
        ...(a.status==='retired'?{retired:true}:a.failed||a.status==='restored'||time-(a.used??a.created)>30*24*hour?{attention:true}:{}),
        disabled:a.status!=='ready',learned:false,runs:c.runs,until:Number.MAX_SAFE_INTEGER})
    }
    return entries
  }
  // Local index only. No project names, stored rows, programs or prior
  // answers are attached to a provider request by this search.
  function currentSoftware(project:string){
    reconcile()
    const time=now(),state=host.state()
    const scope=state.selected===project&&inspect(state,project,time)
    if(closed||!scope||time>=scope.until)return
    return personalView(ledger.assets??[],project,structuredClone(ledger.shelves?.find(s=>s.project===project)?.software),time)
  }
  function discover(project:string,message:string){
    const book=currentSoftware(project)
    if(!book||typeof message!=='string'||message.length>4800)return []
    return skillLookup(book,message,now()).map(({tool,purpose,hits,exact})=>({
      id:tool.id,name:tool.program.name,purpose,hits,exact
    }))
  }
  function describe(project:string,id:string){
    const book=currentSoftware(project)
    return book&&describeCapability(book,id,now())
  }
  function findPrograms(project:string,message?:string){
    const book=currentSoftware(project)
    if(!book)return []
    const list=message?skillLookup(book,message,now()).map(item=>item.tool):slots(book).map(s=>s.active!)
    return list.filter(t=>!t.disabled&&!t.restored).map(({program:{name,fields,runtime}})=>({name,fields,runtime}))
  }
  // The trusted personal harness gets the result only. It cannot attach
  // a session, substitute another question or ask for a write through this API.
  async function localReport(project:string,message:string,current:()=>boolean){
    requireThat(!closed&&current()&&typeof message==='string'&&message.length<=240)
    const view=snapshot()
    requireThat(view.project===project&&view.software)
    const t=reportMatch(slots(view.software).map(s=>s.active!),message,now())
    requireThat(t&&!t.disabled&&!t.restored&&t.reportUntil)
    const result=await change({project,token:view.token,op:'software',approved:true,
      software:{kind:t.personal?'report':'readSkill',id:t.id,message}},current)
    requireThat(current()&&!closed&&now()<t.reportUntil&&'localResult' in result&&typeof result.localResult==='string'&&
      snapshot().token===result.token&&host.state().selected===project)
    return {text:result.localResult,installation:t.id,until:t.reportUntil}
  }
  function occupied(project:string,records=false){
    reconcile()
    const shelf=ledger.shelves?.find(s=>s.project===project)
    return !!(shelf?.software?.offer||shelf?.offer||slots(shelf?.software).length>=8||!records&&shelf?.active)
  }
  // Observe only a completed owner conversation. Neither provider text nor a
  // restored program can enable routing. Never queue a retry against newer work.
  async function observe(project:string,turn:ProjectTurn){
    reconcile()
    const time=now(),state=host.state(),scope=inspect(state,project,time)
    if(closed||!scope||state.selected!==project||scope.until<=time)return
    const prior=ledger.shelves?.find(s=>s.project===project)
    const history=scope.view.current!.thread??[]
    if(!history.length||fingerprint(history.at(-1)!)!==fingerprint(turn)||turn.paused||turn.work?.kind==='draft'||
      turn.draftAt||turn.sources?.length||turn.work?.propose||turn.work?.actions.includes('built'))return
    const token=snapshot().token
    const signal=AbortSignal.timeout(6000)
    // An independently requested numerical answer can contradict an active
    // rule before there is enough evidence to build a replacement.
    const route=matchRoutine(shortcuts(prior?.software),turn.message,time)
    if(route&&turn.at<=time&&turn.at+168*hour>time&&String(Number(turn.answer))===turn.answer.trim()&&Number.isSafeInteger(Number(turn.answer))){
      const next=structuredClone(prior)
      const current=slots(next?.software).find(s=>s.active?.id===route.id)?.active
      if(current?.routine?.derived){
        const result=await execute(current.program,route.input,{},signal)
        if(closed||snapshot().token!==token)return
        if(result.text!==turn.answer.trim()){
          delete current.automatic
          current.conflict=true
          storeShelf(project,next)
          return
        }
      }
    }
    if(prior?.offer||prior?.software?.offer)return
    const series=recentSeries(history)
    if(!eligibleSeries(series,time)||series.some(t=>t.work?.actions.includes('built')))return
    const saved=slots(prior?.software).map(s=>s.active!)
    const request=splitRequest(turn.message)
    const previous=request?saved.find(t=>t.routine&&digest(t.routine.pattern.parts)===digest(request.words)):undefined
    // Reconstruct from the original examples, never from a saved executable.
    let earlier:ProjectTurn[]|undefined
    if(previous){
      if(!previous.routine?.derived||previous.disabled||previous.origin||previous.routine.combined||
        previous.fingerprint!==digest(previous.program))return
      const oldSources=[...previous.learnedFrom??[],previous.source]
      earlier=history.filter(t=>oldSources.includes(fingerprint(t)))
      if(!eligibleSeries(earlier,time)||earlier.some(t=>series.includes(t)))return
    }
    const scalar=await inferCalculation(series,signal,earlier)
    const tool=scalar?.tool??(!previous?await inferView(series,signal):undefined)
    const until=Math.min(scope.until,series[0].at+168*hour,previous?.until??Infinity)
    if(!tool||closed||signal.aborted||snapshot().token!==token||host.state().selected!==project||now()<time||now()>=until)return
    if(previous){
      if(!scalar||previous.routine?.formula===scalar.routine.formula)return
      tool.program.name=previous.program.name
    }else if(saved.length>=8||saved.some(t=>t.program.name===tool.program.name||
      digest([t.program.fields,t.program.code])===digest([tool.program.fields,tool.program.code])))return
    if(prior?.software&&matching(prior.software,tool.program.name)?.active!==previous)return
    const next=propose(structuredClone(prior),project,fingerprint(turn),turn.at,tool,until)
    const offer=next.software!.offer!
    if(scalar)offer.routine=scalar.routine
    if(previous){
      const old=slots(next.software).find(s=>s.active?.id===previous.id)!.active!
      delete old.automatic
      offer.repairOf=digest(old)
    }
    storeShelf(project,next)
  }
  function shortcuts(book?:import('./software.ts').SoftwareBook):Shortcut[]{
    return slots(book).flatMap(({active:t})=>t?.automatic&&t.routine&&!t.disabled&&!t.restored&&!t.origin&&
      t.fingerprint===digest(t.program)?[{id:t.id,name:t.program.name,pattern:t.routine.pattern,until:t.until}]:[])
  }
  function proposeTool(project:string,turn:ProjectTurn,analysis:Analysis|ProgramPreview){
    reconcile()
    const time=now(),state=host.state(),scope=inspect(state,project,time)
    requireThat(!closed&&scope&&state.selected===project&&time>=turn.at&&time<turn.at+168*hour&&
      scope.until>time&&turn.work?.actions.includes('reviewed'))
    const prior=ledger.shelves?.find(x=>x.project===project)
    if('example' in analysis){
      requireThat(turn.work?.actions.includes('built'))
      // An identical record program under another name adds maintenance,
      // not a distinct operation. Keep the existing installation and data.
      if(analysis.program.runtime==='records-1'&&slots(prior?.software).some(({active})=>
        active?.program.runtime==='records-1'&&digest([active.program.fields,JSON.parse(active.program.code)])===
        digest([analysis.program.fields,JSON.parse(analysis.program.code)])))return
      let until=scope.until
      if(analysis.learnedFrom){
        if(ledger.assets?.some(a=>a.program.code===analysis.program.code&&a.copies.some(c=>c.project===project)))return
        if(analysis.routine&&analysis.text.trim()!==turn.answer.trim())return
        if(prior?.software&&(matching(prior.software,analysis.program.name)||slots(prior.software).some(s=>
          s.active?.program.code===analysis.program.code||analysis.routine&&s.active?.routine&&
          digest(s.active.routine.pattern.parts)===digest(analysis.routine.pattern.parts))))return
        const isView=analysis.program.runtime==='records-1'
        if(occupied(project,isView))return
        if(isView&&prior?.software){
          // Never update a named installation by inference or offer a renamed
          // duplicate filter. The local inventory is not sent to chat.
          const where=layout(analysis.program).views[0].where
          if(!where||slots(prior.software).some(({active})=>active&&sameFields(active.program,analysis.program)&&
            layout(active.program).views.some(v=>v.where?.field===where.field&&
              v.where.op===where.op&&v.where.value===where.value)))return
        }
        const turns=scope.view.current!.thread!
        for(const id of analysis.learnedFrom){
          const t=turns.find(t=>fingerprint(t)===id)
          if(!t||t.at+168*hour<=time)return
          until=Math.min(until,t.at+168*hour)
        }
      }
      const shelf=propose(prior,project,fingerprint(turn),turn.at,analysis,until)
      const offer=shelf.software!.offer!
      if(canKeep(state,project,shelf))offer.year=turn.at+365*24*hour
      storeShelf(project,shelf)
    }else storeShelf(project,stage(prior,project,turn,analysis,scope.until))
  }
  // The longer retention choice applies exclusively to owner-created public
  // work. A copied, inferred or source-limited offer keeps its original cap.
  function canKeep(state:Workspace,project:string,shelf:Shelf){
    const goal=state.goals.find(g=>g.id===project),offer=shelf.software?.offer
    if(!state.personal||!goal||!offer||offer.learnedFrom||offer.origin||offer.repairOf||
      goal.localDraft||goal.answers.length||state.notes.some(n=>!n.project||n.project===project))return false
    // A personal project can also retain a directly requested, independent
    // calculation. Keep guest and relationship records under their existing cap.
    if(!host.daily&&(offer.program.runtime==='records-1'||goal.thread?.some(t=>t.sources?.length||t.draftAt)))return false
    const turn=goal.thread?.find(t=>fingerprint(t)===offer.source)
    const previous=matching(shelf.software!,offer.program.name)?.active
    return !!turn&&!turn.sources?.length&&turn.draftAt===undefined&&(!previous||previous.kept&&!previous.origin)
  }
  async function sheet(cmd:Command,current:()=>boolean){
    shape(cmd,cmd.op==='software'?'approved,op,project,software,token':'approved,op,project,sheet,token')
    const time=now(),scope=inspect(host.state(),cmd.project,time)
    requireThat(current()&&cmd.approved===true&&scope&&time<scope.until)
    const prior=ledger.shelves?.find(x=>x.project===cmd.project)
    const action=cmd.op==='software'?cmd.software:undefined
    if(action?.kind==='libraryAnswer'){
      shape(action,'id,kind,message')
      requireThat(action.id==='library'&&typeof action.message==='string'&&action.message.length<=160)
      const mode=libraryQuestion(action.message),view=snapshot()
      requireThat(mode&&view.token===cmd.token&&current())
      return {...view,localResult:describeLibrary(view.software??{},mode)}
    }
    if(action&&personalAction(ledger.assets??[],cmd.project,action)){
      const scopes=new Map<string,string>()
      const access=(id:string)=>{
        const local=inspect(host.state(),id,time)
        if(!local||local.until<=time)return false
        scopes.set(id,local.seal)
        return true
      }
      const result=await maintain(ledger.assets??[],cmd.project,prior?.software,action,time,scope.until,access)
      const live=snapshot(),end=now()
      requireThat(!closed&&current()&&live.token===cmd.token&&live.project===cmd.project&&end>=time&&
        end<Math.min(scope.until,result.deadline??Infinity)&&[...scopes].every(([id,seal])=>{
          const eligible=inspect(host.state(),id,end)
          return eligible&&end<eligible.until&&eligible.seal===seal
        }),'Review the app again. Your project or permission changed.')
      ledger.assets=result.assets
      save()
      requireThat(!result.error,'A local check failed. Review the app before continuing.')
      return result.localResult?{...snapshot(),localResult:result.localResult}:snapshot()
    }
    if(action&&(action.kind==='describeReport'||action.kind==='enableSkill'||action.kind==='disableSkill'||
      action.kind==='forgetSkill'||action.kind==='readSkill')){
      const next=structuredClone(prior)
      requireThat(next?.software)
      const result=await reviseSkill(next.software,action,snapshot().software,time,scope.until)
      const live=snapshot()
      requireThat(!closed&&current()&&live.token===cmd.token&&live.project===cmd.project&&now()>=time&&
        now()<Math.min(scope.until,result?.deadline??Infinity))
      storeShelf(cmd.project,next)
      requireThat(!result?.failed,'Report paused. Check each app before enabling it again.')
      return result?{...snapshot(),localResult:result.text}:snapshot()
    }
    if(action?.kind==='launchApp'||action?.kind==='exportApp'){
      shape(action,action.kind==='launchApp'?'id,kind,timed':'id,kind')
      const tool=slots(prior?.software).find(s=>s.active?.id===action.id)?.active
      requireThat(!host.daily&&!guest&&tool&&!tool.origin&&!tool.disabled&&!tool.restored&&
        tool.until>time&&tool.program.runtime==='app-1'&&tool.fingerprint===digest(tool.program))
      if(action.kind==='exportApp')return {...snapshot(),blank:JSON.stringify(applicationPackage(tool.program.code))}
      requireThat(typeof action.timed==='boolean')
      const until=Math.min(time+hour,scope.until,tool.until)
      const valid=()=>!closed&&current()&&snapshot().token===cmd.token&&now()>=time&&now()<until
      requireThat(tool.result&&(!action.timed||screen(tool.result.state).timed))
      const blank=await launchApp(tool.program.code,action.timed,until-time,valid)
      return {...snapshot(),blank}
    }
    if(action?.kind==='blankForm'){
      shape(action,'id,kind,labels')
      const tool=slots(prior?.software).find(s=>s.active?.id===action.id)?.active
      requireThat(!host.daily&&tool&&!guest&&!tool.disabled&&!tool.origin&&!tool.restored&&tool.until>time&&
        tool.fingerprint===digest(tool.program))
      return {...snapshot(),blank:blankForm(tool.program,action.labels)}
    }
    if(action?.kind==='bind'){
      shape(action,'id,kind,message')
      const next=structuredClone(prior)
      const tool=slots(next?.software).find(s=>s.active?.id===action.id)?.active
      requireThat(tool&&!tool.disabled&&!tool.restored&&!tool.routine&&!tool.origin&&
        tool.program.runtime!=='records-1'&&tool.fingerprint===digest(tool.program)&&
        !Object.keys(tool.result?.state??{}).length&&typeof action.message==='string'&&action.message.length<=240)
      const example=splitRequest(action.message)
      const keys=Object.keys(tool.program.fields)
      requireThat(example&&keys.length===example.numbers.length&&keys.every(k=>tool.program.fields[k]==='number'))
      const input=Object.fromEntries(keys.map((k,i)=>[k,example.numbers[i]]))
      const tested=await previewBlank(tool.program.code,tool.program.name,input,undefined,tool.program.runtime)
      const result=await execute(tool.program,input,{})
      requireThat(!Object.keys(result.state).length&&tested.text===result.text&&!closed&&current()&&
        snapshot().token===cmd.token&&now()>=time&&now()<Math.min(scope.until,tool.until))
      tool.routine={pattern:{parts:example.words,keys},formula:'Owner example'}
      storeShelf(cmd.project,next)
      return snapshot()
    }
    if(action?.kind==='connectView'||action?.kind==='disconnectView'){
      shape(action,action.kind==='connectView'?'id,kind,source,view':'id,kind')
      const next=structuredClone(prior),book=next?.software
      const tool=slots(book).find(s=>s.active?.id===action.id)?.active
      requireThat(book&&tool)
      if(action.kind==='connectView')connectService(book,tool,action.source,action.view,time,scope.until)
      else delete tool.service
      storeShelf(cmd.project,next)
      return snapshot()
    }
    if(action?.kind==='range'){
      shape(action,'id,kind,message')
      requireThat(typeof action.message==='string'&&action.message.length<=16384&&prior)
      const next=structuredClone(prior)
      const matches=slots(next.software).flatMap(({active:t})=>{
        if(!t||t.disabled||t.restored||t.until<=time||t.fingerprint!==digest(t.program))return []
        const rows=matchRange(t.program,action.message)
        return rows?[{t,rows}]:[]
      })
      requireThat(matches.length===1&&matches[0].t.id===action.id)
      const {t,rows}=matches[0]
      const start=performance.now()
      const localResult=projectRows(t.program,{rows}).map(view=>view.title+' · '+view.rows.length+
        view.rows.map(row=>'\n'+Object.values(row).join(' · ')).join('')).join('\n\n')
      requireThat(Buffer.byteLength(localResult)<=16384&&!closed&&current()&&snapshot().token===cmd.token&&now()<scope.until)
      t.runs++
      t.ms=(t.ms??0)+performance.now()-start
      storeShelf(cmd.project,next)
      return {...snapshot(),localResult}
    }
    if(action?.kind==='replay'){
      shape(action,'id,input,kind')
      const target=slots(prior?.software).find(s=>s.active?.id===action.id)?.active
      requireThat(target?.restored&&target.disabled&&target.program.runtime!=='records-1'&&target.fingerprint===digest(target.program))
      replay=undefined
      const app=target.program.runtime==='app-1'
      if(app)await previewBlank(target.program.code,target.program.name,startInput,undefined,'app-1')
      const state=app?{}:target.result?.state??{}
      const a=await execute(target.program,action.input,state)
      const b=await execute(target.program,action.input,state)
      requireThat(!closed&&current()&&snapshot().token===cmd.token&&now()>=time&&now()<scope.until&&now()<target.until)
      requireThat(digest(a)===digest(b)&&(app||!target.learnedFrom||!Object.keys(a.state).length),
        'The two test results did not agree or tried to save unexpected state. This tool is still paused.')
      replay={project:cmd.project,id:target.id,text:a.text,hash:digest(target),until:Math.min(target.until,time+120000)}
      version=randomUUID()
      return snapshot()
    }
    if(action?.kind==='keepYear'){
      shape(action,'id,kind')
      requireThat(prior&&canKeep(host.state(),cmd.project,prior))
      const copy=structuredClone(prior),offer=copy.software?.offer
      requireThat(offer?.year&&offer.id===action.id&&offer.year<=time+365*24*hour)
      offer.until=offer.year
      offer.kept=true
      const {next}=await modify(copy,cmd.project,{kind:'adopt',id:action.id})
      requireThat(!closed&&current()&&snapshot().token===cmd.token&&now()>=time&&now()<scope.until)
      storeShelf(cmd.project,next)
      return snapshot()
    }
    if(action&&['watch','unwatch','ignoreUpdate','applyUpdate'].includes(action.kind)){
      shape(action,'id,kind')
      const chat=assist.inspect(cmd.project,host.roles(),prior?.software,scope.view.current?.thread??[],time)
      if(action.kind==='watch'){
        requireThat(!guest&&chat.route&&chat.view.eligible.includes(action.id)&&!chat.view.id)
        const tool=slots(prior?.software).find(s=>s.active?.id===action.id)!.active!
        assist.listen(cmd.project,action.id,chat.route,Math.min(scope.until,tool.until)-time)
      }else{
        requireThat(action.id===chat.view.id&&chat.active)
        if(action.kind==='unwatch')assist.stop()
        else if(action.kind==='ignoreUpdate')assist.ignore()
        else{
          requireThat(prior&&!guest&&chat.view.pending)
          const next=await assist.apply(prior,cmd.project,action.id,time)
          const live=snapshot()
          requireThat(!closed&&current()&&live.token===cmd.token&&live.project===cmd.project&&
            now()>=time&&now()<scope.until&&now()<chat.active.until,'Check the changed project again.')
          storeShelf(cmd.project,next)
          assist.ignore()
        }
      }
      return snapshot()
    }
    if(action?.kind==='reuse'){
      shape(action,'id,kind,target')
      const target=action.target
      const destination=inspect(host.state(),target,time)
      const other=ledger.shelves?.find(s=>s.project===target)
      const original=slots(prior?.software).find(s=>s.active?.id===action.id)?.active
      requireThat(destination&&target!==cmd.project&&original&&!original.origin&&!original.disabled&&
        original.fingerprint===digest(original.program)&&!other?.software?.offer&&
        (!other?.software||!matching(other.software,original.program.name)))
      let def
      if(original.routine?.derived){
        requireThat(!original.routine.combined)
        // Recreate from the three local sources. Never pass through supplied
        // code, example values, message wording or an automatic binding.
        const sources=[...original.learnedFrom??[],original.source]
        const history=scope.view.current!.thread!.filter(t=>sources.includes(fingerprint(t)))
        requireThat(eligibleSeries(history,time))
        const fresh=await inferCalculation(history,AbortSignal.timeout(6000))
        requireThat(fresh&&fresh.tool.program.code===original.program.code&&
          fresh.routine.formula===original.routine.formula)
        def={...fresh.tool.program,name:'Calculate '+fresh.routine.formula}
      }else def=blankProgram(original.program)
      requireThat(!other?.software||!matching(other.software,def.name))
      const example=Object.fromEntries(Object.entries(def.fields).map(([k,t])=>[k,t==='string'?'Example':t==='boolean'?false:1]))
      const candidate=await previewBlank(def.code,def.name,example,undefined,def.runtime)
      const until=Math.min(original.until,destination.until,scope.until)
      const revised=propose(other,target,original.id,time,candidate,until)
      revised.software!.offer!.origin=original.id
      requireThat(current()&&!closed&&snapshot().token===cmd.token&&host.state().selected===cmd.project&&now()>=time&&now()<until&&
        inspect(host.state(),target,now())?.seal===destination.seal)
      storeShelf(target,revised)
      return snapshot()
    }
    if(action?.kind==='invite'){
      requireThat(!snapshot().software?.chat?.id,'Stop chat suggestions before inviting a guest.')
      const active=slots(prior?.software).find(s=>s.active?.id===action.id)?.active
      requireThat(!guest&&active&&!active.disabled&&active.fingerprint===digest(active.program),
        'Close the previous invitation before starting another.')
      const valid=()=>{
        if(closed)return false
        reconcile()
        const state=host.state(),time=now()
        const scopeNow=inspect(state,cmd.project,time)
        return !closed&&host.available()&&state.selected===cmd.project&&time>=ledger.stamp&&
          scopeNow?.seal===scope.seal&&time<scopeNow.until&&
          slots(ledger.shelves?.find(s=>s.project===cmd.project)?.software).some(s=>s.active?.id===active.id&&
            !s.active.disabled&&s.active.runs===active.runs&&s.active.fingerprint===active.fingerprint)
      }
      requireThat(valid())
      const nextGuest=await invite(active.program,action,{now,valid,changed:()=>{version=randomUUID()},until:Math.min(scope.until,active.until)})
      if(!current()||snapshot().token!==cmd.token||!nextGuest.valid()){
        nextGuest.close()
        throw Error('This invitation changed.')
      }
      guest={...nextGuest,project:cmd.project,seal:scope.seal}
      version=randomUUID()
      return snapshot()
    }
    if(action?.kind==='reply'||action?.kind==='revoke'){
      shape(action,action.kind==='reply'?'id,kind,raw':'id,kind')
      requireThat(guest&&guest.view.id===action.id)
      if(action.kind==='revoke')revokeGuest()
      else await guest.mail(action.raw,()=>current()&&snapshot().token===cmd.token)
      return snapshot()
    }
    if(action?.kind==='repeat'){
      shape(action,'id,kind,message')
      requireThat(typeof action.message==='string'&&action.message.length<=1200)
      const match=matchRoutine(shortcuts(prior?.software),action.message,time)
      requireThat(match&&match.id===action.id,'No unique active shortcut. Nothing was sent.')
      const next=structuredClone(prior)
      const tool=slots(next?.software).find(s=>s.active?.id===action.id)?.active
      requireThat(tool)
      const start=performance.now()
      const result=await execute(tool.program,match.input,{})
      requireThat(!Object.keys(result.state).length&&!closed&&current()&&snapshot().token===cmd.token&&
        now()>=time&&now()<Math.min(scope.until,tool.until))
      tool.runs++
      tool.ms=(tool.ms??0)+performance.now()-start
      storeShelf(cmd.project,next)
      const outside=tool.routine?.bounds?.some(([low,high],i)=>{
        const value=Number(match.input[tool.routine!.pattern.keys[i]])
        return value<low||value>high
      })
      return {...snapshot(),localResult:result.text,outside}
    }
    const {next,blank}=cmd.op==='software'?await modify(prior,cmd.project,action!,replay?.hash):
      await sheetChange(prior,cmd.project,cmd.sheet!,scope.until,time)
    const live=snapshot()
    requireThat(!closed&&current()&&live.token===cmd.token&&live.project===cmd.project&&
      now()>=time&&now()<scope.until,'The project changed. Check the tool again.')
    if(blank&&cmd.sheet?.kind==='export')return {...live,blank}
    if(cmd.sheet?.kind==='receive')requireThat(next?.offer&&now()<next.offer.until)
    if(guest&&action?.id===guest.view.id)revokeGuest()
    if(action&&action.id===live.software?.chat?.id)assist.stop()
    storeShelf(cmd.project,next)
    return blank?{...snapshot(),blank}:snapshot()
  }
  function change(cmd:Command,current:()=>boolean=()=>true){
    const status=snapshot(),time=now()
    requireThat(!closed&&cmd.project&&cmd.project===status.project&&cmd.token===status.token,'Work changed. Review it again.')
    if(cmd.op==='sheet'||cmd.op==='software')return sheet(cmd,current)
    if(cmd.op==='scanFollow'){
      shape(cmd,cmd.target==='draft'?'approved,draft,op,project,target,token':'approved,op,project,target,token')
      const state=host.state()
      requireThat(cmd.approved===true&&current()&&state.personal&&inspect(state,cmd.project,time)&&typeof cmd.target==='string')
      const result=scan(ledger.books?.find(b=>b.project===cmd.project),references(state,cmd.project,ledger.jobs,time),cmd.target,cmd.draft)
      const live=snapshot()
      requireThat(current()&&live.token===cmd.token&&live.project===cmd.project)
      return {...live,scan:result}
    }
    if(cmd.op==='exportFollow'){
      shape(cmd,'approved,id,op,project,token')
      const book=ledger.books?.find(b=>b.project===cmd.project)
      requireThat(cmd.approved===true&&current()&&host.state().personal&&inspect(host.state(),cmd.project,time)&&
        book&&book.active&&cmd.id===book.active.id)
      return {...status,blank:approvedCopy(book,time)}
    }
    if(cmd.op==='follow')return follow(cmd,current)
    if(cmd.op==='quickReplies'){
      shape(cmd,'approved,enabled,op,project,token')
      const route=host.chatRoute?.(),scope=inspect(host.state(),cmd.project,time)
      requireThat(current()&&host.available()&&cmd.approved===true&&typeof cmd.enabled==='boolean'&&
        route&&scope&&scope.until>time&&status.quick&&cmd.enabled!==status.quick.enabled,
        'Finish the current reply and check the project settings again.')
      ledger.quick=(ledger.quick??[]).filter(e=>e.project!==cmd.project)
      if(cmd.enabled)ledger.quick.push({project:cmd.project,route,until:scope.until})
    }else if(cmd.op==='negotiation'){
      shape(cmd,'approved,mode,op,project,token,version')
      const mode=cmd.mode,scope=inspect(host.state(),cmd.project,time)
      const prior=ledger.learning?.find(e=>e.project===cmd.project)
      requireThat(cmd.approved===true&&cmd.version===adviceVersion&&
        (mode==='off'||mode==='observe'||mode==='counts'||mode==='reserve'&&prior&&prior.risks>=2)&&
        mode!==(prior?.mode??'off'))
      // Owners can always forget, including while project work is on hold.
      if(mode!=='off')requireThat(scope&&scope.until>time)
      ledger.learning=(ledger.learning??[]).filter(e=>e.project!==cmd.project)
      if(mode!=='off')ledger.learning.push({project:cmd.project,mode,previous:prior?.mode,version:adviceVersion,
        checks:prior?.checks??0,risks:prior?.risks??0,until:Math.min(prior?.until??Infinity,scope!.until)})
    }else if(cmd.op==='limits'){
      shape(cmd,'approved,limits,op,project,token')
      requireThat(cmd.approved===true&&cmd.limits&&host.state().goals.some(g=>g.id===cmd.project&&!g.closed))
      resources.configure(cmd.project,cmd.limits)
    }else if(cmd.op==='add'){
      shape(cmd,'approved,due,op,project,task,token')
      const scope=inspect(host.state(),cmd.project,time)
      const due=cmd.due===0?time:cmd.due
      requireThat(scope&&cmd.approved===true&&cmd.task&&typeof due==='number'&&Number.isSafeInteger(due)&&
        due>=time&&due<scope.until&&ledger.jobs.length<50,'Choose a future time before sources expire, within seven days. Remove old work if the list is full.')
      const box=cmd.task.kind==='outreach'?host.outbox?.():undefined
      if(box)requireThat(revision(scope.seal,status.local,box.version,
        references(host.state(),cmd.project,ledger.jobs,now()))===status.token)
      const task=taskSpec(cmd.task,box)
      requireThat(task.kind!=='schedule'||status.local,'Choose an available local model for all roles to schedule work.')
      let receipt:Receipt|undefined,until=scope.until
      if(task.kind==='outreach'){
        requireThat(box&&!ledger.holds?.some(h=>h.key===keyOf(cmd.project,task.to)),
          'This contact has ended participation in this project.')
        const related=ledger.jobs.filter(j=>sameContact(j,cmd.project,task.to))
        const ancestors:string[]=[]
        if(task.replyTo){
          const parent=related.find(j=>j.id===task.replyTo)
          requireThat(parent?.receipt?.reply?.followup&&parent.receipt.from===box.from&&
            parent.phase==='accepted'&&parent.until>due&&parent.task.kind==='outreach'&&parent.task.to===task.to,
            'Ask only when the participant has invited a follow-up.')
          ancestors.push(...parent.receipt.ancestors,wireId(parent.id,box.from),parent.receipt.reply.mid)
          until=Math.min(until,parent.until)
        }else requireThat(!related.some(j=>j.receipt?.reply),'Use the invitation to follow up on the original reply.')
        receipt={from:box.from,ancestors,seen:[]}
        requireThat(box?.from===status.sender?.from&&ledger.jobs.every(j=>j.task.kind!=='outreach'||
          !(j.phase==='uncertain'||j.task.to===task.to&&j.task.body===task.body&&j.phase!=='cancelled'&&j.phase!=='expired')),
          'Check prior delivery before authorizing another message.')
        const previous=related.find(j=>j.id===task.replyTo)?.receipt?.reply
        if(previous)previous.followup=false
      }
      ledger.jobs.push({project:cmd.project,id:randomUUID(),phase:'queued',task,steps:[],at:time,due,
        roles:task.kind==='schedule'?status.local:undefined,mail:box?.version,calls:0,threadSize:scope.threadSize,
        seal:scope.seal,receipt,deadline:Math.min(until,due+hour),until})
    }else{
      const j=ledger.jobs.find(j=>j.project===cmd.project&&j.id===cmd.id)
      requireThat(j)
      if(cmd.op==='previewReply'||cmd.op==='importReply'){
        requireThat(j.phase==='accepted')
        return importReply(cmd,j,current)
      }
      shape(cmd,'id,op,project,token')
      if(cmd.op==='stopMail'&&j.phase==='accepted'&&j.receipt&&!j.receipt.ended)closeContact(j,'withdrawn')
      else if(cmd.op==='remove'&&!pending(j)){
        if(j.receipt?.reply)closeContact(j,'withdrawn')
        ledger.jobs=ledger.jobs.filter(row=>row!==j)
      }
      else if(cmd.op==='cancel'&&pending(j))stop(j,'cancelled')
      else if(cmd.op==='pause'&&j.task.kind==='schedule'&&['queued','running'].includes(j.phase))stop(j,'paused')
      else if(cmd.op==='resume'&&j.phase==='paused'){delete j.reason;j.phase='queued'}
      else requireThat(false)
    }
    save()
    return snapshot()
  }
  async function run(j:Job){
    const control=new AbortController()
    active={control,id:j.id}
    const duration=Math.min(j.deadline-now(),j.task.kind==='schedule'?Infinity:30000)
    if(duration<=0){stop(j,'expired');save();active=undefined;return}
    const signal=AbortSignal.any([control.signal,AbortSignal.timeout(duration)])
    const valid=()=>!closed&&!signal.aborted&&j.phase==='running'&&now()>=ledger.stamp&&now()<j.deadline&&
      inspect(host.state(),j.project,now())?.seal===j.seal
    j.phase='running'
    // Commit before any I/O. There is deliberately no retry after handoff.
    save()
    try{
      requireThat(valid())
      const task=j.task
      if(task.kind==='outreach'){
        const box=host.outbox?.()
        requireThat(box&&box.version===j.mail&&box.recipients.includes(task.to))
        const thread=j.receipt?.ancestors
        await resources.run(j.project,'email',signal,s=>
          box.send({to:task.to,subject:task.subject,body:task.body,...(thread?.length&&{thread})},j.id,s,valid),{to:task.to,until:j.until})
        requireThat(valid())
        j.phase='accepted'
      }else if(task.kind==='research'){
        const results=await resources.run(j.project,'search',signal,s=>lookup(task.catalog,task.query,s))
        requireThat(valid())
        j.sources=results
        j.phase=results.length?'done':'attention'
      }else{
        const {view}=inspect(host.state(),j.project,now())!
        const last=j.steps.at(-1)
        const message=last?.work?.next?
          'Delegated goal: '+task.instruction+' · Current step: '+last.work.next+' · Set next to none when the goal is satisfied.':
          task.instruction
        requireThat(j.roles&&!hybrid(j.roles)&&view.current)
        view.current.thread=[...view.current.thread??[],...j.steps]
        const agent=host.worker?.()??nodeAgent()
        const abort=()=>agent.discard()
        signal.addEventListener('abort',abort,{once:true})
        try{
          let result:ProjectTurn|undefined
          agent.submit({kind:'ask',approved:true,previous:null,project:j.project,message},view,
            ()=>valid()&&hash([host.roles()])===hash([j.roles]),j.roles,(_,turn)=>{result=turn},resources.run,undefined,'scheduled')
          await agent.whenIdle()
          requireThat(valid()&&hash([host.roles()])===hash([j.roles]))
          j.calls+=agent.status()?.usage.completed??0
          if(agent.status()?.limited)throw new ProjectLimit(agent.status()?.error)
          requireThat(result)
          j.steps.push(result)
          const completed=result
          const next=completed.work?.next
          if(!result.work?.actions.includes('reviewed')||result.work.propose||agent.status()?.outcome?.question)j.phase='attention'
          else if(!next)j.phase='done'
          else if(j.steps.some(step=>step.message.toLowerCase()===next.toLowerCase()||step!==completed&&(step.answer===completed.answer||step.work?.next?.toLowerCase()===next.toLowerCase())))j.phase='attention'
          else if(resources.status(j.project).limits.review){j.phase='paused';j.reason='Review this step before continuing.'}
          else j.phase='queued'
        }finally{signal.removeEventListener('abort',abort);await agent.close()}
      }
    }catch(error){
      if(j.phase==='running'&&error instanceof ProjectLimit){j.phase='paused';j.reason=error.message}
      else if(j.phase==='running'&&error instanceof BeforeHandoff)j.phase='failed'
      else if(j.phase==='running')stop(j,'failed')
    }finally{
      active=undefined
      if(!closed){reconcile();save()}
    }
  }
  async function runService(project:string,book:NonNullable<Shelf['software']>,tool:import('./software.ts').Instance){
    const stamp=version,control=new AbortController(),time=now(),start=performance.now()
    const service=tool.service!
    refreshing=control
    let result
    try{result=await refreshService(book,tool,control.signal)}
    catch{/* Pause on the first failure. Never retry or escalate automatically. */}
    finally{refreshing=undefined}
    reconcile()
    if(closed||control.signal.aborted||version!==stamp||time>now()||now()>=service.until||
      !host.available()||!inspect(host.state(),project,now())||tool.service!==service)return
    service.runs++
    tool.ms=(tool.ms??0)+performance.now()-start
    if(result){
      tool.runs++
      service.last={...result,at:now()}
    }else service.failed=true
    save()
  }
  function tick(){
    if(closed||busy)return busy
    reconcile()
    if(!host.available())return
    const j=ledger.jobs.filter(j=>j.phase==='queued'&&j.due<=now()).sort((a,b)=>a.due-b.due)[0]
    if(j)busy=run(j).finally(()=>{busy=undefined})
    else for(const {project,software} of ledger.shelves??[]){
      if(!software)continue
      const target=pendingService(software)
      if(!target||!inspect(host.state(),project,now()))continue
      busy=runService(project,software,target).finally(()=>{busy=undefined})
      break
    }
    return busy
  }
  function start(){
    timer=setInterval(()=>{try{void tick()?.catch(()=>{closed=true})}catch{closed=true}},2000).unref()
  }
  // The host binds a single foreground turn to the current choice. No
  // messages, aliases, timings, prices or recipient replies enter learning.
  function negotiation(project:string){
    reconcile()
    const entry=ledger.learning?.find(e=>e.project===project)
    if(!entry||host.state().selected!==project||!inspect(host.state(),project,now()))return
    let recorded=false
    const valid=()=>!closed&&now()>=ledger.stamp&&now()<entry.until&&ledger.learning?.includes(entry)===true
    return {mode:entry.mode,valid,record(result:Estimate){
      requireThat(!recorded&&valid()&&result.mode===entry.mode&&host.state().selected===project)
      recorded=true
      entry.checks++
      if(result.needed>0&&result.needed>=result.remaining)entry.risks++
      save()
    }}
  }
  return {change,library,discover,describe,localReport,observe,quickReplies,chatChannel,stopWatching:assist.stop,revokeGuest,findPrograms,occupied,proposeTool,proposeSheet:proposeTool,snapshot,tick,start,reconcile,meter:resources.run,negotiation,
    forgetNegotiation(project:string){
      if(!ledger.learning?.some(e=>e.project===project))return
      ledger.learning=ledger.learning.filter(e=>e.project!==project)
      save()
    },
    reloadRestored(){
      const replacement=host.storage.read()
      requireThat(replacement&&!replacement.jobs.length&&!busy)
      assist.stop()
      revokeGuest()
      for(const field of Object.keys(ledger))Reflect.deleteProperty(ledger,field)
      Object.assign(ledger,replacement)
      version=randomUUID()
      reconcile()
    },
    clear(){assist.stop();revokeGuest();refreshing?.abort();active?.control.abort();ledger.jobs=[];delete ledger.assets;delete ledger.quick;delete ledger.holds;delete ledger.shelves;delete ledger.books;delete ledger.learning;delete ledger.budgets;save()},
    async close(){assist.stop();revokeGuest();closed=true;clearInterval(timer);refreshing?.abort();active?.control.abort();await busy}}
}
