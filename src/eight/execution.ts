import {createHash,randomUUID} from 'node:crypto'
import {hour,line,requireThat} from '../policy.ts'
import {shape} from '../tools/contract.ts'
import {display,type Workspace} from '../objective/workspace.ts'
import {isMessageBody} from '../mail.ts'
import {nodeAgent} from './node-agent.ts'
import {hybrid,type Assignments,type ProjectTurn} from './mac-roles.ts'
import {address,searchIndex,type Catalog,type Lookup,type Outbox,type Source} from './project-tools.ts'

export type Task=
  | {kind:'research',catalog:Catalog,query:string}
  | {kind:'outreach',to:string,subject:string,body:string}
  | {kind:'schedule',instruction:string}
type Phase='queued'|'running'|'paused'|'done'|'accepted'|'uncertain'|'failed'|'attention'|'cancelled'|'expired'
type Job={id:string,project:string,task:Task,phase:Phase,at:number,due:number,until:number,deadline:number,
  seal:string,roles?:Assignments,mail?:string,steps:ProjectTurn[],sources?:Source[],calls:number,threadSize:number}
type Ledger={stamp:number,jobs:Job[]}
type Host={state:()=>Workspace,roles:()=>Assignments|undefined,available:()=>boolean,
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
    shape(task,'body,kind,subject,to')
    requireThat(box?.recipients.includes(address(task.to))&&isMessageBody(task.body)&&!/[\p{Cf}]/u.test(task.body))
    return {...task,subject:line(task.subject,160)}
  }
  shape(task,'instruction,kind')
  requireThat(task.kind==='schedule')
  return {...task,instruction:line(task.instruction,800)}
}

export function execution(host:Host){
  const now=host.clock??Date.now,ledger=host.storage.read()??{stamp:now(),jobs:[]}
  const lookup=host.lookup??searchIndex()
  let busy:Promise<void>|undefined,active:{id:string,control:AbortController}|undefined
  let closed=false,version=randomUUID(),timer:NodeJS.Timeout|undefined
  function save(){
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
    if(!ledger.jobs.length)return
    const time=now(),state=host.state()
    let changed=false
    const rollback=time<ledger.stamp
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
    if(changed)save()
  }
  for(const j of ledger.jobs)if(j.phase==='running'){
    // A previous process may have handed off a message before crashing.
    j.phase=j.task.kind==='outreach'?'uncertain':j.task.kind==='schedule'?'paused':'failed'
  }
  reconcile()
  if(ledger.jobs.length)save()
  function snapshot(){
    reconcile()
    const state=host.state(),project=state.selected
    const scope=project&&inspect(state,project,now())
    const roles=host.roles(),box=host.outbox?.()
    const local=roles&&!hybrid(roles)?roles:undefined
    const sender=box&&{from:box.from,recipients:box.recipients}
    return {project,local,sender,token:hash([version,scope&&scope.seal,local,box?.version]),
      jobs:ledger.jobs.filter(j=>j.project===project).map(({seal,mail,roles,...item})=>structuredClone(item)),
      counts:state.goals.map(g=>({id:g.id,n:ledger.jobs.filter(j=>j.project===g.id).length})).filter(c=>c.n)}
  }
  function change(cmd:{op:string,token:string,project:string,approved?:true,task?:Task,due?:number,id?:string}){
    const status=snapshot(),time=now()
    requireThat(!closed&&cmd.project&&cmd.project===status.project&&cmd.token===status.token,'Work changed. Review it again.')
    if(cmd.op==='add'){
      shape(cmd,'approved,due,op,project,task,token')
      const scope=inspect(host.state(),cmd.project,time)
      const due=cmd.due===0?time:cmd.due
      requireThat(scope&&cmd.approved===true&&cmd.task&&typeof due==='number'&&Number.isSafeInteger(due)&&
        due>=time&&due<scope.until&&ledger.jobs.length<50,'Choose a future time before sources expire, within seven days. Remove old work if the list is full.')
      const box=cmd.task.kind==='outreach'?host.outbox?.():undefined
      if(box)requireThat(hash([version,scope.seal,status.local,box.version])===status.token)
      const task=taskSpec(cmd.task,box)
      requireThat(task.kind!=='schedule'||status.local,'Choose an available local model for all roles to schedule work.')
      if(task.kind==='outreach'){
        requireThat(box?.from===status.sender?.from&&ledger.jobs.every(j=>j.task.kind!=='outreach'||
          !(j.phase==='uncertain'||j.task.to===task.to&&j.task.body===task.body&&j.phase!=='cancelled'&&j.phase!=='expired')),
          'Check prior delivery before authorizing another message.')
      }
      ledger.jobs.push({project:cmd.project,id:randomUUID(),phase:'queued',task,steps:[],at:time,due,
        roles:task.kind==='schedule'?status.local:undefined,mail:box?.version,calls:0,threadSize:scope.threadSize,
        seal:scope.seal,deadline:Math.min(scope.until,due+hour),until:scope.until})
    }else{
      shape(cmd,'id,op,project,token')
      const j=ledger.jobs.find(j=>j.project===cmd.project&&j.id===cmd.id)
      requireThat(j)
      if(cmd.op==='remove'&&!pending(j))ledger.jobs=ledger.jobs.filter(row=>row!==j)
      else if(cmd.op==='cancel'&&pending(j))stop(j,'cancelled')
      else if(cmd.op==='pause'&&j.task.kind==='schedule'&&['queued','running'].includes(j.phase))stop(j,'paused')
      else if(cmd.op==='resume'&&j.phase==='paused')j.phase='queued'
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
        await box.send({to:task.to,subject:task.subject,body:task.body},j.id,signal)
        requireThat(valid())
        j.phase='accepted'
      }else if(task.kind==='research'){
        const results=await lookup(task.catalog,task.query,signal)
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
            ()=>valid()&&hash([host.roles()])===hash([j.roles]),j.roles,(_,turn)=>{result=turn})
          await agent.whenIdle()
          requireThat(valid()&&result&&hash([host.roles()])===hash([j.roles]))
          j.calls+=agent.status()?.usage.completed??0
          j.steps.push(result)
          const completed=result
          const next=completed.work?.next
          if(!result.work?.actions.includes('reviewed')||result.work.propose||agent.status()?.outcome?.question)j.phase='attention'
          else if(!next)j.phase='done'
          else if(j.steps.some(step=>step.message.toLowerCase()===next.toLowerCase()||step!==completed&&(step.answer===completed.answer||step.work?.next?.toLowerCase()===next.toLowerCase())))j.phase='attention'
          else j.phase='queued'
        }finally{signal.removeEventListener('abort',abort);await agent.close()}
      }
    }catch{
      if(j.phase==='running')stop(j,'failed')
    }finally{
      active=undefined
      if(!closed){reconcile();save()}
    }
  }
  function tick(){
    if(closed||busy)return busy
    reconcile()
    if(!host.available())return
    const j=ledger.jobs.filter(j=>j.phase==='queued'&&j.due<=now()).sort((a,b)=>a.due-b.due)[0]
    if(j)busy=run(j).finally(()=>{busy=undefined})
    return busy
  }
  function start(){
    timer=setInterval(()=>{try{void tick()?.catch(()=>{closed=true})}catch{closed=true}},2000).unref()
  }
  return {change,snapshot,tick,start,reconcile,
    clear(){active?.control.abort();ledger.jobs=[];save()},
    async close(){closed=true;clearInterval(timer);active?.control.abort();await busy}}
}
