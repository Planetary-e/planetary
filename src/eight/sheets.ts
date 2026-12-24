import {randomUUID} from 'node:crypto'
import {requireThat,hour} from '../policy.ts'
import {shape} from '../tools/contract.ts'
import {analyze,digest} from '../tools/runner.ts'
import {blankOf,parseBlank,parseCSV,tableIn,type Analysis} from '../tools/sheet.ts'
import type {ProjectTurn} from './mac-roles.ts'

export type Card=Analysis&{id:string,runs:number,initialRows:number,rows:number,origin:'agent'|'import',until:number}
export type SheetView={active?:Card,offer?:Card,previous?:Card}
export type SheetAction={kind:'adopt'|'undo'|'forget'|'export'|'dismiss',id:string}|
  {kind:'run',id:string,csv:string}|{kind:'import',blank:string,csv:string}
type Stored=Card&{source?:string}
export type Shelf={project:string,software?:import('./software.ts').SoftwareBook,active?:Stored,offer?:Stored,previous?:Stored}

export const fingerprint=(turn:ProjectTurn)=>digest([turn.at,turn.source,turn.message,turn.answer])
export function stage(prior:Shelf|undefined,project:string,turn:ProjectTurn,analysis:Analysis,until:number):Shelf{
  const table=tableIn(turn.message)
  requireThat(table&&JSON.stringify(table.columns)===JSON.stringify(analysis.program.columns))
  const rows=table.rows.length
  return {...prior,project,offer:{...structuredClone(analysis),id:randomUUID(),origin:'agent',
    rows,initialRows:rows,runs:1,until:Math.min(turn.at+168*hour,until),source:fingerprint(turn)}}
}

export function pruneShelf(shelf:Shelf,thread:ProjectTurn[],time:number){
  let changed=false
  for(const key of ['active','previous','offer'] as const){
    const book=shelf.software
    const tool=book?.[key]
    if(book&&tool&&(tool.until<=time||!thread.some(t=>fingerprint(t)===tool.source))){
      delete book[key]
      changed=true
    }
    const c=shelf[key]
    if(c&&(c.until<=time||c.origin==='agent'&&!thread.some(t=>fingerprint(t)===c.source))){
      delete shelf[key]
      changed=true
    }
  }
  if(!shelf.software?.active){
    if(shelf.software?.offer)delete shelf.software.previous
    else delete shelf.software
  }
  if(!shelf.active)delete shelf.previous
  return changed
}

export function sheetView(shelf?:Shelf):SheetView{
  const result:SheetView={}
  for(const key of ['active','previous','offer'] as const){
    const card=shelf?.[key]
    if(card){
      const {source,...visible}=card
      result[key]=structuredClone(visible)
    }
  }
  return result
}

// The outer execution service checks the session, exact project, consent,
// expiry and unchanged revision again after a worker returns.
export async function sheetChange(prior:Shelf|undefined,project:string,action:SheetAction,until:number){
  const next:Shelf=structuredClone(prior??{project})
  requireThat(next.project===project&&action)
  const {active,offer}=next
  if(action.kind==='import'){
    shape(action,'blank,csv,kind')
    const blank=parseBlank(action.blank)
    const table=parseCSV(action.csv)
    requireThat(table.columns.length===blank.width)
    const program={columns:table.columns,formulas:blank.formulas,labels:blank.formulas.map((_,i)=>'Result '+(i+1))}
    next.offer={...await analyze(program,table),id:randomUUID(),origin:'import',runs:1,rows:table.rows.length,initialRows:table.rows.length,until}
    return {next}
  }
  shape(action,action.kind==='run'?'csv,id,kind':'id,kind')
  requireThat(typeof action.id==='string')
  if(action.kind==='forget'){
    requireThat((active??offer)?.id===action.id)
    return {next:next.software?{project,software:next.software}:undefined}
  }
  if(action.kind==='adopt'||action.kind==='dismiss'){
    requireThat(offer&&offer.id===action.id)
    if(action.kind==='adopt'){
      next.previous=active
      next.active=offer
    }
    delete next.offer
  }else{
    requireThat(active&&active.id===action.id)
    if(action.kind==='undo'){
      next.active=next.previous
      delete next.previous
    }else if(action.kind==='export'){
      return {next,blank:JSON.stringify(blankOf(active.program))}
    }else{
      requireThat(action.kind==='run')
      const table=parseCSV(action.csv)
      const result=await analyze(active.program,table)
      active.rows=table.rows.length
      active.results=result.results
      active.runs++
    }
  }
  return {next:next.active||next.offer||next.software?next:undefined}
}
