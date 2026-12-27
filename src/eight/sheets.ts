import {records} from '../tools/record-view.ts'
import {summarize} from '../tools/records.ts'
import {pack,slots,type Instance} from './software.ts'
import {admit,checkAnswers,inspectFile,lifetime,permitted,pruneGuard,publish,remember,type Guard,type Seal} from '../tools/guardian.ts'
import {randomUUID} from 'node:crypto'
import {requireThat,hour} from '../policy.ts'
import {shape} from '../tools/contract.ts'
import {analyze,digest} from '../tools/runner.ts'
import {blankOf,parseBlank,parseCSV,tableIn,type Analysis} from '../tools/sheet.ts'
import type {ProjectTurn} from './mac-roles.ts'

export type Card=Analysis&{restored?:true,seal?:Seal,id:string,runs:number,initialRows:number,rows:number,origin:'agent'|'import',until:number}
export type SheetView={publisher?:string,signedUntil?:number,blockedUntil?:number,active?:Card,offer?:Card,previous?:Card}
export type SheetAction={kind:'adopt'|'publish'|'restore'|'block'|'undo'|'forget'|'export'|'dismiss',id:string}|
  {kind:'run',id:string,csv:string}|{kind:'testRecovered',id:string,csv:string,expected:number[][]}|{kind:'receive',file:string,pin:string,csv:string,expected:number[][]}|{kind:'import',blank:string,csv:string}
type Stored=Card&{source?:string,file?:string}
export type Shelf={project:string,guard?:Guard,software?:import('./software.ts').SoftwareBook,active?:Stored,offer?:Stored,previous?:Stored}

export const fingerprint=(turn:ProjectTurn)=>digest([turn.at,turn.source,turn.message,turn.answer])
export function stage(prior:Shelf|undefined,project:string,turn:ProjectTurn,analysis:Analysis,until:number):Shelf{
  const table=tableIn(turn.message)
  requireThat(table&&JSON.stringify(table.columns)===JSON.stringify(analysis.program.columns))
  const rows=table.rows.length
  return {...prior,project,offer:{...structuredClone(analysis),id:randomUUID(),origin:'agent',
    rows,initialRows:rows,runs:1,until:Math.min(turn.at+168*hour,until),source:fingerprint(turn)}}
}

export function pruneShelf(shelf:Shelf,thread:ProjectTurn[],time:number,origins=new Set<string>()){
  let changed=false
  if(shelf.guard){
    const before=JSON.stringify(shelf.guard)
    if(!pruneGuard(shelf.guard,time))delete shelf.guard
    changed=before!==JSON.stringify(shelf.guard)
  }
  for(const key of ['active','previous','offer'] as const){
    const c=shelf[key]
    if(c&&(c.until<=time||c.origin==='agent'&&!thread.some(t=>fingerprint(t)===c.source))){
      delete shelf[key]
      changed=true
    }
  }
  if(shelf.software){
    const retained=new Set(thread.map(fingerprint))
    const live=(tool?:Instance)=>{
      if(!tool)return false
      if(tool.until>time&&(!tool.origin||origins.has(tool.origin))&&[tool.source,...tool.learnedFrom??[]].every(id=>id===tool.origin||retained.has(id)))return true
      changed=true
      return false
    }
    // Record evidence only governs the row it contributed to. An edit
    // inherits the original sources so deleting evidence never restores it.
    const list=slots(shelf.software).filter(({active})=>{
      if(!active||!live(active))return false
      const sources=active.rowSources
      if(!sources)return true
      const rows=records(active.program,active.result?.state??{})
      if(rows.length!==sources.length){changed=true;return false}
      const keep=sources.map(set=>set.every(id=>retained.has(id)))
      if(keep.includes(false)){
        active.result=summarize(active.program,rows.filter((_,i)=>keep[i]))
        active.rowSources=sources.filter((_,i)=>keep[i])
        changed=true
      }
      return true
    })
    for(const slot of list)if(!live(slot.previous))delete slot.previous
    const offer=shelf.software.offer
    const stale=offer?.repairOf&&!list.some(s=>digest(s.active)===offer.repairOf)
    if(stale)changed=true
    shelf.software=pack(list,!stale&&live(offer)?offer:undefined)
  }
  return changed
}

export function sheetView(shelf?:Shelf):SheetView{
  const result:SheetView={}
  if(shelf?.guard?.seen?.length)result.signedUntil=Math.max(...shelf.guard.seen.map(s=>s.until))
  if(shelf?.guard?.blocked?.length)result.blockedUntil=Math.max(...shelf.guard.blocked.map(s=>s.until))
  if(shelf?.guard?.issuer)result.publisher=shelf.guard.issuer.pin
  for(const key of ['active','previous','offer'] as const){
    const card=shelf?.[key]
    if(card){
      const {source,file,...visible}=card
      result[key]=structuredClone(visible)
    }
  }
  return result
}

function recheck(shelf:Shelf,c:Stored,now:number){
  requireThat(now<c.until)
  const blank=blankOf(c.program)
  permitted(shelf.guard,blank)
  if(c.seal||c.file){
    requireThat(c.seal&&c.file&&c.origin==='import')
    const issued=inspectFile(c.file,now,c.seal.pin)
    requireThat(issued.seal.hash===digest(blank)&&issued.seal.edition===c.seal.edition&&
      issued.seal.hash===c.seal.hash&&c.until<=issued.until)
  }
}

// The outer execution service checks the session, exact project, consent,
// expiry and unchanged revision again after a worker returns.
export async function sheetChange(prior:Shelf|undefined,project:string,action:SheetAction,until:number,now=Date.now()){
  const next:Shelf=structuredClone(prior??{project})
  requireThat(next.project===project&&action)
  const {active,offer}=next
  if(action.kind==='import'||action.kind==='receive'){
    shape(action,action.kind==='receive'?'csv,expected,file,kind,pin':'blank,csv,kind')
    const incoming=action.kind==='receive'?admit(next.guard,action.file,action.pin,now):undefined
    const blank=action.kind==='import'?parseBlank(action.blank):incoming!.blank
    permitted(next.guard,blank)
    if(!incoming)requireThat(!active?.seal&&!next.previous?.seal&&!offer?.seal&&!next.guard?.seen?.length,
      'This project requires a signed update.')
    const table=parseCSV(action.csv)
    requireThat(table.columns.length===blank.width)
    const program={columns:table.columns,formulas:blank.formulas,labels:blank.formulas.map((_,i)=>'Result '+(i+1))}
    const trial=await analyze(program,table)
    if(action.kind==='receive'){
      requireThat(new Set(table.rows.map(row=>JSON.stringify(row))).size>=2,'Use at least two different rows.')
      checkAnswers(trial.results,action.expected)
    }
    next.offer={...trial,id:randomUUID(),origin:'import',runs:1,rows:table.rows.length,initialRows:table.rows.length,
      until:Math.min(incoming?.until??until,until),
      ...(action.kind==='receive'&&{seal:incoming!.seal,file:action.file})}
    return {next}
  }
  if(action.kind==='testRecovered'){
    shape(action,'csv,expected,id,kind')
    requireThat(!active&&offer?.restored&&offer.id===action.id&&offer.origin==='agent'&&offer.source)
    recheck(next,offer,now)
    const table=parseCSV(action.csv)
    requireThat(new Set(table.rows.map(row=>JSON.stringify(row))).size>=2,'Use at least two different rows.')
    const trial=await analyze(offer.program,table)
    checkAnswers(trial.results,action.expected)
    next.offer={...offer,id:randomUUID(),rows:table.rows.length,results:trial.results,runs:offer.runs+1,
      until:Math.min(offer.until,until)}
    delete next.offer.restored
    return {next}
  }
  shape(action,action.kind==='run'?'csv,id,kind':'id,kind')
  requireThat(typeof action.id==='string')
  if(action.kind==='forget'){
    requireThat((active??offer??next.previous)?.id===action.id)
    if(next.guard)delete next.guard.issuer
    return {next:next.software||next.guard?{project,software:next.software,guard:next.guard}:undefined}
  }
  if(action.kind==='block'){
    const target=[offer,active,next.previous].find(c=>c?.id===action.id)
    requireThat(target?.origin==='import')
    const hash=digest(blankOf(target.program))
    const blocked=(next.guard??={}).blocked??=[]
    requireThat(blocked.length<64)
    blocked.push({hash,until:now+lifetime})
    for(const key of ['offer','active','previous'] as const){
      const c=next[key]
      if(c&&digest(blankOf(c.program))===hash)delete next[key]
    }
    return {next}
  }
  if(action.kind==='restore'){
    requireThat(!active&&!offer&&next.previous&&next.previous.id===action.id)
    recheck(next,next.previous,now)
    next.active=next.previous
    delete next.previous
    return {next}
  }
  if(action.kind==='adopt'||action.kind==='dismiss'){
    requireThat(offer&&offer.id===action.id)
    if(action.kind==='adopt'){
      requireThat(!offer.restored,'Check the recovered formulas with a known example first.')
      recheck(next,offer,now)
      if(offer.seal){
        admit(next.guard,offer.file!,offer.seal.pin,now)
        remember(next.guard??={},offer.seal,now)
      }
      next.previous=active
      next.active=offer
    }
    delete next.offer
  }else{
    requireThat(!offer&&active&&active.id===action.id)
    if(action.kind==='undo'){
      if(next.previous)recheck(next,next.previous,now)
      next.active=next.previous
      delete next.previous
    }else if(action.kind==='publish'){
      recheck(next,active,now)
      requireThat(active.origin==='agent'&&active.source&&!active.seal)
      const blank=await publish(next.guard??={},active.program,now,Math.min(active.until,until))
      return {next,blank}
    }else if(action.kind==='export'){
      recheck(next,active,now)
      requireThat(!active.seal,'A signed import cannot be reissued as an unsigned copy.')
      return {next,blank:JSON.stringify(blankOf(active.program))}
    }else{
      requireThat(action.kind==='run')
      recheck(next,active,now)
      const table=parseCSV(action.csv)
      const result=await analyze(active.program,table)
      active.rows=table.rows.length
      active.results=result.results
      active.runs++
    }
  }
  return {next:next.active||next.previous||next.offer||next.software||next.guard?next:undefined}
}
