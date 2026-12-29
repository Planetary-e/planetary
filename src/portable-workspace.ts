import {checkedSkill,normalizeSkills} from './eight/skills.ts'
import {portableAssets,type Asset} from './eight/personal.ts'
import {randomUUID} from 'node:crypto'
import {listingById} from './objective/owner.ts'
import {references,type Book} from './eight/follow.ts'
import {checked,parseMethod} from './tools/follow-program.ts'
import {Blocked,hour,line,requireThat} from './policy.ts'
import {isOrder} from './objective/learning.ts'
import {display,forBackup,pruned,type Workspace} from './objective/workspace.ts'
import {openSnapshot,publicSnapshot} from './owner-recovery.ts'
import {fingerprint,pruneShelf,type Shelf} from './eight/sheets.ts'
import {pack,slots,type Instance} from './eight/software.ts'
import {digest} from './tools/runner.ts'
import {blankOf,sheetFor,tableIn} from './tools/sheet.ts'
import {layout,records} from './tools/record-view.ts'
import {summarize} from './tools/records.ts'
import {portableLimits,type Accounts} from './eight/project-budget.ts'
import {checkStored} from './tools/software.ts'

type Content={assets?:Asset[],workspace:Workspace,shelves:Shelf[],books:Book[],limits:ReturnType<typeof portableLimits>}
type Ledger=Accounts&{assets?:Asset[],shelves?:Shelf[],books?:Book[]}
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
    requireThat(Array.isArray(methods)&&methods.length<=32)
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
  }else requireThat(!rowSources&&!link&&(!origin||source===origin&&!t.kept&&!ancestors&&!learnedFrom&&program.runtime==='quickjs-1'))
  const copy:Instance={id:key,fingerprint:signature,program,source,until,runs,ms,edition,ancestors,learnedFrom,origin,
    result,rowSources,...(t.kept===true&&{kept:true as const}),disabled:true,restored:true}
  if(t.created!==undefined||t.modified!==undefined){
    requireThat(number(t.created!)&&number(t.modified!)&&t.created!<=t.modified!&&t.modified!<=time)
    copy.created=t.created
    copy.modified=t.modified
  }
  if(t.lineage!==undefined){requireThat(id(t.lineage));copy.lineage=t.lineage}
  if(t.skill&&program.runtime==='app-1'&&!origin)copy.skill=checkedSkill(t.skill)
  if(link&&id(link.query)&&id(link.fingerprint)&&number(link.first)&&number(link.second)){
    const {query,fingerprint,first,second}=link
    copy.link={query,fingerprint,first,second}
  }
  return copy
}
// A book can include owner decisions, inferred labels and external replies.
// Keep only owner records. Rebuild provenance from live project sources both
// before and after projection. A stale or foreign link cannot become manual.
function projectBooks(input:Book[],state:Workspace,workspace:Workspace,time:number){
  requireThat(Array.isArray(input)&&input.length<=48)
  const books:Book[]=[]
  for(const book of input){
    const {project,until,serial,runs}=book
    if(!workspace.goals.some(g=>g.id===project&&!g.closed)||until<=time)continue
    requireThat(!books.some(b=>b.project===project)&&number(until)&&until<=time+week&&
      number(serial)&&number(runs)&&Array.isArray(book.rows)&&book.rows.length<=128)
    const original=references(state,project,[],time)
    const retained=references(workspace,project,[],time)
    const rows:Book['rows']=[]
    for(const row of book.rows){
      const {id:key,at,direction,person,item,manual,linked,link,signal}=row
      if(linked||link!==undefined){
        if(!linked||!link||!link.startsWith('doc-')&&!link.startsWith('note-'))continue
        if(!original.some(s=>s.id===link&&s.fingerprint===row.fingerprint))continue
      }
      const source=linked?retained.find(s=>s.id===link):undefined
      if(linked&&!source)continue
      requireThat(id(key)&&number(at)&&at<=time&&until<=at+week&&
        (direction==='me'||direction==='them')&&typeof manual==='boolean'&&typeof linked==='boolean'&&
        line(person,80)===person&&line(item,240)===item&&Buffer.byteLength(person)<=80&&Buffer.byteLength(item)<=240&&
        !/[\p{Cf}\u2028\u2029]/u.test(person+item)&&!rows.some(r=>r.id===key||r.person===person&&r.item===item))
      // Only a human decision can close an item after recovery.
      const {label}=checked({signal,label:manual?row.label:'review'})
      rows.push({id:key,person,item,direction,signal,label,at,manual,linked,source:source?.title??'Owner note',
        ...(source&&{link:source.id,fingerprint:source.fingerprint}),
        ...(row.judged===true&&manual&&!linked&&{judged:true as const})})
    }
    if(!rows.length)continue
    const copy:Book={project,until,serial,runs,rows,enabled:false,learning:false}
    const prior=book.active??book.recovered
    if(prior&&rows.some(r=>r.judged)){
      requireThat(number(prior.number)&&prior.number<=serial&&number(prior.checks))
      const {rules}=parseMethod({format:'planetary.case.1',rules:prior.rules})
      copy.recovered={number:prior.number,checks:prior.checks,rules}
    }
    books.push(copy)
  }
  return books
}

// Export an owned formula, never an executed result or authority. On read
// reconstruct the inert offer from its original, surviving conversation.
function portableSheet(s:Shelf,g:Workspace['goals'][number],time:number,reading:boolean){
  // A second device loss before review must not silently erase the
  // recovered definition. New, unapproved proposals are never eligible.
  const card=reading?s.offer:s.active??(s.offer?.restored?s.offer:undefined)
  if(!card||card.origin!=='agent'||card.seal||card.file||card.until<=time||reading&&!card.restored)return
  const turn=g.thread?.find(t=>fingerprint(t)===card.source)
  if(!turn)return
  const table=tableIn(turn.message)
  requireThat(table&&id(card.id)&&number(card.until)&&card.until<=turn.at+week&&
    number(card.runs)&&card.runs>0&&card.initialRows===table.rows.length)
  const {labels,formulas,columns}=card.program
  requireThat(Array.isArray(labels)&&Array.isArray(formulas)&&labels.length===formulas.length&&labels.length<=10&&
    JSON.stringify(columns)===JSON.stringify(table.columns))
  const program=sheetFor(JSON.stringify(labels.map((label,i)=>[label,formulas[i]])),table)
  if(s.guard?.blocked?.some(b=>b.hash===digest(blankOf(program))))return
  return {id:card.id,origin:'agent' as const,source:fingerprint(turn),program,runs:card.runs,initialRows:table.rows.length,
    until:card.until,rows:table.rows.length,results:[],restored:true as const}
}

function project(state:Workspace,all:Shelf[],limits:Content['limits'],time:number,books:Book[],format?:number,assets?:Asset[]):Content{
  const workspace=ownerOnly(state,time)
  const shelves:Shelf[]=[]
  const origins=new Set<string>()
  for(const s of all){
    const g=workspace.goals.find(g=>g.id===s.project&&!g.closed)
    if(!g)continue
    requireThat(!shelves.some(x=>x.project===g.id))
    const list=slots(s.software)
    requireThat(list.length<=8)
    const software=pack(list.map(({active,previous})=>({active:portableTool(active!,time),
      previous:previous&&portableTool(previous,time)})))
    const offer=format===1?undefined:portableSheet(s,g,time,format!==undefined)
    if(!software&&!offer)continue
    const live=new Set(g.thread?.map(fingerprint))
    for(const {active:t} of slots(software)){
      if(t&&!t.origin&&t.until>time&&live.has(t.source)&&t.learnedFrom?.every(k=>live.has(k))!==false){
        origins.add(t.id)
        for(const a of t.ancestors??[])origins.add(a)
      }
    }
    shelves.push({project:g.id,software,offer})
  }
  for(const s of shelves){
    const g=workspace.goals.find(g=>g.id===s.project)!
    pruneShelf(s,g.thread??[],time,origins)
    if(s.software)normalizeSkills(s.software,time)
    const list=slots(s.software)
    for(const {active:t} of list)if(t?.link&&!list.some(({active:q})=>q?.id===t.link!.query&&q?.fingerprint===t.link!.fingerprint))delete t.link
  }
  const occupied=new Set(shelves.flatMap(s=>slots(s.software).flatMap(slot=>[slot.active!.id,slot.previous?.id??''])))
  const hasSkills=shelves.some(s=>slots(s.software).some(slot=>slot.active?.skill))
  requireThat(!hasSkills||format===undefined||format===3)
  const personal=assets?.length||hasSkills?portableAssets(assets??[],new Set(workspace.goals.filter(g=>!g.closed).map(g=>g.id)),time,occupied):undefined
  return {...(personal&&{assets:personal}),workspace,shelves:shelves.filter(s=>s.software||s.offer),books:projectBooks(books,state,workspace,time),limits:portableLimits(new Set(workspace.goals.map(g=>g.id)),limits)}
}

function capture(state:Workspace,ledger:Ledger,now:number){
  const copy=pruned(state,now),{procedure,learning}=display(copy,now)
  const methods=[...copy.methods??[]]
  const p=procedure?.candidate,l=learning?.candidate
  if(procedure){
    const check=p?'v'+p.version+' · '+(p.outside?'collaboration':'individual work')+' · '+p.prefix+'[criterion]'+p.suffix+' · '+p.checks+' checks':'no current candidate'
    const failed=procedure.lastFailure
    methods.push({text:'Verification · '+procedure.count+' observations · '+check+
      (failed?' · withdrawn v'+failed.version+' ('+failed.reason+')':''),until:procedure.until})
  }
  if(learning){
    const order=l?'v'+l.version+' · '+l.when+' · '+l.order.join(', ')+' · '+l.checks+' checks, '+l.gains+' gains, '+l.losses+' losses':'no current candidate'
    const failed=learning.lastFailure
    methods.push({text:'Check order · '+learning.count+' observations · '+order+
      (failed?' · withdrawn v'+failed.version+' ('+failed.reason+')':''),until:learning.until})
  }
  for(const saved of copy.known){
    const listing=listingById(saved.id)
    if(listing)methods.push({text:'Previously saved fictional contact · '+listing.name+' · '+listing.skill,until:saved.until})
  }
  if(methods.length)copy.methods=methods.slice(-32)
  const limits=(ledger.budgets??[]).filter(row=>copy.goals.some(g=>g.id===row.project))
  requireThat(!limits.some(row=>row.model||row.active),'Finish or cancel the current operation before backing up.')
  return project(copy,ledger.shelves??[],limits,now,ledger.books??[],undefined,ledger.assets)
}

export function portableRecovery(clock:()=>number){
  let pending:{review:string,hash:string,expires:number}|undefined
  function read(archive:string,code:string){
    const now=clock()
    try{
      const data=openSnapshot(archive,code) as Content&{version:number,issued:number}
      // Public v1 never had books. Migrate the decrypted copy only and
      // reject ambiguous shapes before preview or storage.
      requireThat(((data.version===1&&data.books===undefined||data.version===2&&Array.isArray(data.books))&&data.assets===undefined||
        data.version===3&&Array.isArray(data.books)&&Array.isArray(data.assets))&&
        number(data.issued)&&data.issued<=now)
      const content=project(data.workspace,data.shelves,data.limits,now,data.books??[],data.version,data.assets)
      // Check the complete projection against the installed reader before
      // either the workspace or the execution ledger can become visible.
      display(content.workspace,now)
      return {...content,format:data.version,issued:data.issued,hash:digest([archive,content])}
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
      const delivery=publicSnapshot({version:content.assets?3:2,issued,...content})
      const verified=read(delivery.archive,delivery.code)
      requireThat(digest(content)===digest({assets:verified.assets,workspace:verified.workspace,shelves:verified.shelves,books:verified.books,limits:verified.limits}),
        'The workspace changed during verification. Try again.')
      save({issued,hash:digest(content)})
      return delivery
    },
    review(archive:string,code:string,verifyOnly=false){
      pending=undefined
      const {issued,workspace,shelves,books,format,hash,assets}=read(archive,code)
      const review=randomUUID()
      if(!verifyOnly)pending={review,hash,expires:clock()+120000}
      return {portable:true,format,verifyOnly,followUps:books.reduce((n,b)=>n+b.rows.length,0),
        recoveredRules:books.filter(b=>b.recovered).length,history:workspace.methods?.length??0,edited:false,progress:false,updated:issued,review,issued,projects:workspace.goals.length,notes:workspace.notes.length,
        documents:workspace.goals.flatMap(g=>g.documents??[]).length,turns:workspace.goals.flatMap(g=>g.thread??[]).length,
        tools:(assets?.length??0)+shelves.reduce((n,s)=>n+slots(s.software).length+Number(!!s.offer),0)}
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
