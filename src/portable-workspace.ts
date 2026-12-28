import {randomUUID} from 'node:crypto'
import {Blocked,hour,requireThat} from './policy.ts'
import {isOrder} from './objective/learning.ts'
import {display,forBackup,pruned,type Workspace} from './objective/workspace.ts'
import {openSnapshot,publicSnapshot} from './owner-recovery.ts'
import {fingerprint,pruneShelf,type Shelf} from './eight/sheets.ts'
import {pack,slots,type Instance} from './eight/software.ts'
import {digest} from './tools/runner.ts'
import {layout,records} from './tools/record-view.ts'
import {summarize} from './tools/records.ts'
import {portableLimits,type Accounts} from './eight/project-budget.ts'
import {checkStored} from './tools/software.ts'

type Content={workspace:Workspace,shelves:Shelf[],limits:ReturnType<typeof portableLimits>}
type Ledger=Accounts&{shelves?:Shelf[]}
type Stamp={issued:number,hash:string}
const week=168*hour
const id=(x:string)=>typeof x==='string'&&/^[a-z0-9_-]{1,128}$/i.test(x)&&!(x in Object.prototype)
const number=(n:number)=>Number.isSafeInteger(n)&&n>=0
const strings=(xs:string[])=>Array.isArray(xs)&&xs.every(x=>typeof x==='string')

// Allowlist data both on export and on import. Provider routes are grants,
// even when embedded in individual turns. Preserve text and citation links.
function ownerOnly(source:Workspace,now:number){
  requireThat(source.personal===true&&number(source.created)&&source.created<=now&&
    source.goals.length<=48&&source.notes.length<=60)
  const {created,selected,goals,notes,headings,methods}=forBackup(source,source.notes.filter(n=>n.claim).map(n=>n.id))
  const projects=new Set(goals.map(g=>g.id))
  requireThat(projects.size===goals.length&&(selected===undefined||projects.has(selected)))
  const result:Workspace={personal:true,created,selected,known:[],goals:[],notes:[]}
  for(const n of notes){
    const {id:key,project,text,source,topic,category,state,at,until,validUntil}=n
    requireThat(id(key)&&!result.notes.some(row=>row.id===key)&&(project===undefined||projects.has(project))&&
      typeof text==='string'&&typeof source==='string'&&(!topic||typeof topic==='string')&&number(until)&&
      (at===undefined||number(at))&&(validUntil===undefined||number(validUntil))&&
      (category===undefined||['fact','preference','observation','opinion'].includes(category))&&
      ['confirmed','unverified','disputed','outdated'].includes(state))
    result.notes.push({id:key,project,text,source,topic,category,state,at,until,validUntil})
    if(headings&&typeof headings[key]==='string')(result.headings??={})[key]=headings[key]
  }
  for(const g of goals){
    requireThat(id(g.id)&&typeof g.goal==='string'&&typeof g.criterion==='string'&&typeof g.confirmed==='boolean'&&
      number(g.created)&&g.created<=now&&strings(g.completed)&&strings(g.extra)&&
      (g.need===undefined||['outside','solo','unclear'].includes(g.need))&&(!g.manual||isOrder(g.manual)))
    const {id:key,goal,criterion,confirmed,created,need,manual,completed,extra,closed,localDraft}=g
    const row:Workspace['goals'][number]={id:key,goal,criterion,confirmed,created,need,manual,extra,
      completed:g.ai?completed.filter(x=>extra.includes(x)):completed,answers:[]}
    if(closed){
      requireThat(typeof closed.success==='boolean'&&typeof closed.outcome==='string')
      row.closed={success:closed.success,outcome:closed.outcome}
    }
    if(localDraft){
      const {at,until,sources,text}=localDraft
      requireThat(number(at)&&number(until)&&until<=at+week&&strings(sources)&&typeof text==='string')
      row.localDraft={at,until,sources,text}
    }
    if(g.documents)row.documents=g.documents.map(({id:key,name,text})=>{
      requireThat(id(key)&&typeof name==='string'&&typeof text==='string'&&Buffer.byteLength(text)<=32768)
      return {id:key,name,text}
    })
    if(g.thread)row.thread=g.thread.map(({at,message,answer,source,sources,draftAt,paused,work})=>{
      requireThat(number(at)&&at<=now&&typeof message==='string'&&typeof answer==='string'&&
        (source==='chatgpt'||source==='local')&&(!sources||strings(sources))&&(draftAt===undefined||number(draftAt)))
      return {at,message,answer,source,sources,draftAt,...(paused===true&&{paused}),
        ...(work&&{work:{kind:work.kind==='draft'?'draft' as const:'answer' as const,actions:[],
          ...(typeof work.next==='string'&&{next:work.next})}})}
    })
    if(g.planTurn!==undefined&&number(g.planTurn))row.planTurn=g.planTurn
    result.goals.push(row)
  }
  // Old learning is evidence only. Neither approval flags, trial keys nor
  // hidden training examples leave the original node.
  if(methods){
    requireThat(methods.length<=2)
    result.methods=methods.map(({text,until})=>{
      requireThat(typeof text==='string'&&text.length<=1000&&number(until)&&until<=now+week)
      return {text,until}
    })
  }
  return pruned(result,now)
}

function portableTool(t:Instance,time:number):Instance{
  const {id:key,fingerprint:signature,program,source,until,runs,ms,edition,ancestors,learnedFrom,origin,rowSources,link}=t
  requireThat(id(key)&&signature===digest(program)&&id(source)&&number(until)&&until<=time+(t.kept===true&&!origin?365*24*hour:week)&&number(runs)&&
    (ms===undefined||Number.isFinite(ms)&&ms>=0)&&(edition===undefined||number(edition))&&
    (!ancestors||strings(ancestors)&&ancestors.every(id))&&(!learnedFrom||strings(learnedFrom)&&learnedFrom.every(id))&&
    (!origin||id(origin))&&(!rowSources||Array.isArray(rowSources)&&rowSources.every(strings)))
  checkStored(program,t.result)
  let result=t.result
  if(program.runtime==='records-1'){
    layout(program)
    if(result)result=summarize(program,records(program,result.state))
  }else requireThat(!rowSources&&!link&&!origin)
  const copy:Instance={id:key,fingerprint:signature,program,source,until,runs,ms,edition,ancestors,learnedFrom,origin,
    result,rowSources,...(t.kept===true&&{kept:true as const}),disabled:true,restored:true}
  if(link&&id(link.query)&&id(link.fingerprint)&&number(link.first)&&number(link.second)){
    const {query,fingerprint,first,second}=link
    copy.link={query,fingerprint,first,second}
  }
  return copy
}
function project(state:Workspace,all:Shelf[],limits:Content['limits'],time:number):Content{
  const workspace=ownerOnly(state,time)
  const shelves:Shelf[]=[]
  const origins=new Set<string>()
  for(const s of all){
    const g=workspace.goals.find(g=>g.id===s.project&&!g.closed)
    if(!g||!s.software)continue
    requireThat(!shelves.some(x=>x.project===g.id))
    const list=slots(s.software)
    requireThat(list.length<=8)
    const software=pack(list.map(({active,previous})=>({active:portableTool(active!,time),
      previous:previous&&portableTool(previous,time)})))
    if(!software)continue
    const live=new Set(g.thread?.map(fingerprint))
    for(const {active:t} of slots(software)){
      if(t&&!t.origin&&t.until>time&&live.has(t.source)&&t.learnedFrom?.every(k=>live.has(k))!==false){
        origins.add(t.id)
        for(const a of t.ancestors??[])origins.add(a)
      }
    }
    shelves.push({project:g.id,software})
  }
  for(const s of shelves){
    const g=workspace.goals.find(g=>g.id===s.project)!
    pruneShelf(s,g.thread??[],time,origins)
    const list=slots(s.software)
    for(const {active:t} of list)if(t?.link&&!list.some(({active:q})=>q?.id===t.link!.query&&q?.fingerprint===t.link!.fingerprint))delete t.link
  }
  return {workspace,shelves:shelves.filter(s=>s.software),limits:portableLimits(new Set(workspace.goals.map(g=>g.id)),limits)}
}

function capture(state:Workspace,ledger:Ledger,now:number){
  const copy=pruned(state,now),{procedure,learning}=display(copy,now)
  const methods=[...copy.methods??[]]
  const p=procedure?.candidate,l=learning?.candidate
  if(procedure&&p)methods.push({text:'Check v'+p.version+' · '+p.prefix+'[criterion]'+p.suffix+' · '+p.checks+' checks',until:procedure.until})
  if(learning&&l)methods.push({text:'Order v'+l.version+' · '+l.when+' · '+l.order.join(', ')+' · '+l.checks+' checks',until:learning.until})
  if(methods.length)copy.methods=methods.slice(-2)
  const limits=(ledger.budgets??[]).filter(row=>copy.goals.some(g=>g.id===row.project))
  requireThat(!limits.some(row=>row.model||row.active),'Finish or cancel the current operation before backing up.')
  return project(copy,ledger.shelves??[],limits,now)
}

export function portableRecovery(clock:()=>number){
  let pending:{review:string,hash:string,expires:number}|undefined
  function read(archive:string,code:string){
    const now=clock()
    try{
      const data=openSnapshot(archive,code) as Content&{version:1,issued:number}
      requireThat(data.version===1&&number(data.issued)&&data.issued<=now)
      const content=project(data.workspace,data.shelves,data.limits,now)
      // Check the complete projection against the installed reader before
      // either the workspace or the execution ledger can become visible.
      display(content.workspace,now)
      return {...content,issued:data.issued,hash:digest([archive,content])}
    }catch(error){
      if(error instanceof Blocked&&error.message.startsWith('Cannot verify'))throw error
      throw new Blocked('Incompatible backup or incorrect device clock. Your workspace is unchanged.')
    }
  }
  return {
    status(state:Workspace,all:Ledger,stamp?:Stamp){
      if(!stamp?.issued)return {}
      try{return {issued:stamp.issued,edited:digest(capture(state,all,clock()))!==stamp.hash}}
      catch{return {issued:stamp.issued,edited:true}}
    },
    create(state:Workspace,all:Ledger,save:(stamp:Stamp)=>void){
      const issued=clock(),content=capture(state,all,issued)
      const delivery=publicSnapshot({version:1,issued,...content})
      const verified=read(delivery.archive,delivery.code)
      requireThat(digest(content)===digest({workspace:verified.workspace,shelves:verified.shelves,limits:verified.limits}),
        'The workspace changed during verification. Try again.')
      save({issued,hash:digest(content)})
      return delivery
    },
    review(archive:string,code:string,verifyOnly=false){
      pending=undefined
      const {issued,workspace,shelves,hash}=read(archive,code)
      const review=randomUUID()
      if(!verifyOnly)pending={review,hash,expires:clock()+120000}
      return {portable:true,verifyOnly,edited:false,progress:false,updated:issued,review,issued,projects:workspace.goals.length,notes:workspace.notes.length,
        documents:workspace.goals.flatMap(g=>g.documents??[]).length,turns:workspace.goals.flatMap(g=>g.thread??[]).length,
        tools:shelves.flatMap(s=>slots(s.software)).length}
    },
    restore(archive:string,code:string,review?:string){
      const approved=pending
      pending=undefined
      const data=read(archive,code)
      requireThat(approved&&approved.review===review&&approved.hash===data.hash&&clock()<approved.expires,
        'Review this file again. The preview has changed or expired.')
      return data
    }
  }
}
