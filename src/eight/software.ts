import {randomUUID} from 'node:crypto'
import {hour,requireThat} from '../policy.ts'
import {shape} from '../tools/contract.ts'
import {digest} from '../tools/runner.ts'
import {execute,type Definition,type Inputs,type Preview,type Result} from '../tools/software.ts'
import type {Shelf} from './sheets.ts'

type Instance={learnedFrom?:string[],id:string,fingerprint:string,program:Definition,source:string,until:number,runs:number,result?:Result}
export type SoftwareBook={offer?:(Instance&{example:Inputs,text:string}),active?:Instance,previous?:Instance}
export type SoftwareAction={kind:'adopt'|'undo'|'forget'|'dismiss'|'reset',id:string}|{kind:'run',id:string,input:Inputs}

export function propose(prior:Shelf|undefined,project:string,source:string,at:number,tool:Preview,until:number):Shelf{
  return {...prior,project,software:{...prior?.software,offer:{...structuredClone(tool),id:randomUUID(),fingerprint:digest(tool.program),
    source,runs:0,until:Math.min(at+168*hour,until)}}}
}
export async function modify(prior:Shelf|undefined,project:string,action:SoftwareAction):Promise<{next?:Shelf,blank?:never}>{
  requireThat(prior&&prior.project===project&&action)
  shape(action,action.kind==='run'?'id,input,kind':'id,kind')
  const next=structuredClone(prior)
  const book=next.software
  requireThat(book&&typeof action.id==='string')
  const {active,offer}=book
  if(action.kind==='adopt'||action.kind==='dismiss'){
    requireThat(offer&&offer.id===action.id)
    if(action.kind==='adopt'){
      requireThat(offer.fingerprint===digest(offer.program))
      const {example,text,...fresh}=offer
      book.previous=active
      book.active=fresh
    }
    delete book.offer
  }else if(action.kind==='forget'){
    requireThat((active??offer)?.id===action.id)
    delete next.software
  }else{
    requireThat(active&&active.id===action.id)
    if(action.kind==='undo'){
      if(book.previous)requireThat(book.previous.fingerprint===digest(book.previous.program))
      book.active=book.previous
      delete book.previous
    }else if(action.kind==='reset'){
      delete active.result
      delete book.previous
    }else{
      requireThat(action.kind==='run'&&active.fingerprint===digest(active.program),'This tool changed. Review a new version.')
      const result=await execute(active.program,action.input,active.result?.state??{})
      requireThat(!active.learnedFrom||!Object.keys(result.state).length,'This tool tried to retain unexpected data. Nothing was saved.')
      active.result=result
      active.runs++
    }
  }
  if(!book.offer&&!book.active)delete next.software
  return {next:next.active||next.previous||next.offer||next.software||next.guard?next:undefined}
}
