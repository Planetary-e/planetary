import {composed,type Link} from './related.ts'
import {randomUUID} from 'node:crypto'
import {hour,requireThat} from '../policy.ts'
import {shape} from '../tools/contract.ts'
import {digest} from '../tools/runner.ts'
import {checkStored,execute,transition,type Definition,type Inputs,type Preview,type Result} from '../tools/software.ts'
import {layout,records,checkedInput,sameFields} from '../tools/record-view.ts'
import {summarize} from '../tools/records.ts'
import type {Shelf} from './sheets.ts'

export type Instance={created?:number,modified?:number,lineage?:string,skill?:import('./skills.ts').ReportSkill,eligible?:boolean,personal?:string,questions?:string[],reportUntil?:number,conflict?:true,service?:import('./tool-service.ts').Service,routine?:import('./induction.ts').Routine,automatic?:true,rowSources?:string[][],learnedFrom?:string[],id:string,fingerprint:string,program:Definition,source:string,until:number,runs:number,result?:Result,
  kept?:true,restored?:true,disabled?:boolean,ms?:number,edition?:number,ancestors?:string[],link?:Link,origin?:string}
type Slot={active?:Instance,previous?:Instance}
export type SoftwareBook=Slot&{personal?:import('./personal.ts').PersonalSummary[],replay?:{id:string,text:string},chat?:import('./record-assist.ts').AssistView,targets?:{id:string,goal:string}[],offer?:(Instance&{year?:number,repairOf?:string,example:Inputs,text:string}),others?:Slot[]}
export type GuestAction={kind:'invite',id:string,to:string,question:string,blank:boolean}|{kind:'reply',id:string,raw:string}|{kind:'revoke',id:string}
export type SoftwareAction=import('./skills.ts').SkillAction|import('./personal.ts').PersonalAction|{kind:'exportApp',id:string}|{kind:'launchApp',id:string,timed:boolean}|{kind:'blankForm',id:string,labels:string[]}|{kind:'bind',id:string,message:string}|{kind:'connectView',id:string,source:string,view:number}|{kind:'disconnectView',id:string}|{kind:'repeat'|'range',id:string,message:string}|{kind:'automate'|'manual',id:string}|import('./record-assist.ts').AssistAction|GuestAction|{kind:'reuse',id:string,target:string}|{kind:'link',id:string,query:string,first:number,second:number}|{kind:'unlink',id:string}|{kind:'keepYear'|'adopt'|'undo'|'forget'|'dismiss'|'reset'|'toggle',id:string}|
  {kind:'replay'|'run',id:string,input:Inputs}|{kind:'edit',id:string,index:number,input:Inputs}|{kind:'remove',id:string,index:number}

// The primary slot stays readable by Alpha 10. Only the book has a pending review.
export function slots(book?:SoftwareBook):Slot[]{
  return book?[{active:book.active,previous:book.previous},...book.others??[]].filter(s=>s.active):[]
}
export function pack(list:Slot[],offer?:SoftwareBook['offer']):SoftwareBook|undefined{
  const [first,...others]=list.filter(s=>s.active)
  return first||offer?{...first,...(others.length&&{others}),...(offer&&{offer})}:undefined
}
export const toolKey=(name:string)=>name.normalize('NFKC').trim().toLowerCase()
export const matching=(book:SoftwareBook,name:string)=>slots(book).find(s=>toolKey(s.active!.program.name)===toolKey(name))
export function propose(prior:Shelf|undefined,project:string,source:string,at:number,tool:Preview,until:number):Shelf{
  const {program,example,text,learnedFrom,routine}=structuredClone(tool)
  return {...prior,project,software:{...prior?.software,offer:{program,example,text,...(learnedFrom&&{learnedFrom}),...(routine&&{routine}),
    id:randomUUID(),created:at,modified:at,fingerprint:digest(program),
    source,runs:0,until:Math.min(at+168*hour,until)}}}
}
async function moveData(from:Instance,to:Instance){
  if(from.program.runtime==='app-1'||to.program.runtime==='app-1'){
    requireThat(!from.disabled&&!to.disabled&&from.program.runtime===to.program.runtime,
      'Keep the same app type and resume before updating, or choose another name.')
    if(from.result)to.result=await transition(to.program,from.result.state,'resume')
    else delete to.result
    to.until=Math.min(from.until,to.until)
    to.learnedFrom=[...new Set([from.source,...from.learnedFrom??[],...to.learnedFrom??[]])].filter(s=>s!==to.source)
    // Keep a single live copy. Undo must redraw the latest data too.
    delete from.result
    return
  }
  if(from.program.runtime!=='records-1'&&to.program.runtime!=='records-1')return
  requireThat(!from.disabled,'Resume the tool before updating its view.')
  requireThat(sameFields(from.program,to.program),
    'Keep the same fields to update this view, or use another name for a separate tool.')
  if(from.result)to.result=summarize(to.program,records(from.program,from.result.state))
  else delete to.result
  if(from.rowSources)to.rowSources=structuredClone(from.rowSources)
  else delete to.rowSources
  to.until=Math.min(from.until,to.until)
  if(from.learnedFrom?.length)to.learnedFrom=[...new Set([...to.learnedFrom??[],...from.learnedFrom])]
}
export async function modify(prior:Shelf|undefined,project:string,action:SoftwareAction,replayed?:string):Promise<{next?:Shelf,blank?:never}>{
  requireThat(prior&&prior.project===project&&action)
  shape(action,action.kind==='link'?'first,id,kind,query,second':action.kind==='edit'?'id,index,input,kind':action.kind==='remove'?'id,index,kind':action.kind==='run'?'id,input,kind':'id,kind')
  const next=structuredClone(prior),book=next.software
  requireThat(book&&typeof action.id==='string')
  const list=slots(book)
  let {offer}=book
  if(action.kind==='adopt'||action.kind==='dismiss'){
    requireThat(offer&&offer.id===action.id)
    if(action.kind==='adopt'){
      requireThat(offer.fingerprint===digest(offer.program))
      const {example,text,repairOf,year,...fresh}=offer
      const slot=list.find(s=>toolKey(s.active!.program.name)===toolKey(fresh.program.name))
      if(repairOf)requireThat(slot?.active&&digest(slot.active)===repairOf,'These entries changed. Review the rule again.')
      if(slot?.active){
        const old=slot.active
        requireThat(!fresh.origin,'Choose a distinct name for this copy.')
        requireThat(old.fingerprint===digest(old.program))
        requireThat(!old.origin||old.program.runtime==='records-1','Use a different name for an independent calculation.')
        await moveData(old,fresh)
        if(fresh.program.runtime==='records-1'){
          fresh.origin=old.origin
          fresh.ancestors=[...old.ancestors??[],old.id]
          fresh.learnedFrom=[...new Set([old.source,...old.learnedFrom??[]].filter(id=>id!==old.origin))]
          // A view change never snapshots a second copy of deleted rows.
          delete old.result
          delete old.rowSources
        }
        fresh.lineage=old.lineage??old.id
        fresh.created=old.created??fresh.created
        fresh.edition=(old.edition??1)+1
        delete old.service
        delete old.automatic
        delete old.skill
        delete old.questions
        delete old.reportUntil
        slot.previous=old
        slot.active=fresh
      }else{
        requireThat(list.length<8,'Remove an unused tool before adding another.')
        list.unshift({active:fresh})
      }
    }
    offer=undefined
  }else{
    const slot=list.find(s=>s.active?.id===action.id),active=slot?.active
    requireThat(slot&&active&&active.fingerprint===digest(active.program),'This tool changed. Review it again.')
    if(action.kind==='automate'||action.kind==='manual'){
      requireThat(active.routine&&!active.restored&&!active.disabled&&!active.origin)
      if(action.kind==='automate')requireThat(!list.some(({active:t})=>t?.automatic&&t.id!==active.id&&
        digest(t.routine!.pattern.parts)===digest(active.routine!.pattern.parts)),'Another tool uses this phrase. Stop it first.')
      if(action.kind==='automate'){active.automatic=true;delete active.conflict}
      else delete active.automatic
    }else if(action.kind==='link'){
      const query=list.find(s=>s.active?.id===action.query)?.active
      requireThat(query&&digest(query.program)===query.fingerprint&&!list.some(s=>s.active?.link?.query===action.id))
      const link={query:query.id,fingerprint:query.fingerprint,first:action.first,second:action.second}
      composed(active,query,link)
      active.link=link
    }else if(action.kind==='unlink'){
      delete active.link
    }else if(action.kind==='forget'){
      if(offer&&toolKey(offer.program.name)===toolKey(active.program.name))offer=undefined
      delete slot.active
    }else if(action.kind==='undo'){
      if(slot.previous){
        requireThat(slot.previous.fingerprint===digest(slot.previous.program))
        await moveData(active,slot.previous)
      }
      if(slot.previous)delete slot.previous.automatic
      slot.active=slot.previous
      delete slot.previous
    }else if(action.kind==='toggle'){
      if(active.restored){
        requireThat(active.disabled)
        checkStored(active.program,active.result)
        if(active.program.runtime!=='records-1')requireThat(replayed===digest(active),'Test the restored tool first.')
        else{
          layout(active.program)
          records(active.program,active.result?.state??{})
        }
        delete active.restored
      }
      delete active.automatic
      active.disabled=!active.disabled
    }else if(action.kind==='reset'){
      delete active.service
      delete active.automatic
      delete active.result
      delete active.rowSources
      delete slot.previous
    }else{
      requireThat(!active.disabled)
      const start=performance.now()
      if(action.kind==='edit'||action.kind==='remove'){
        requireThat(active.program.runtime==='records-1'&&active.result)
        const rows=records(active.program,active.result.state)
        requireThat(Number.isSafeInteger(action.index)&&action.index>=0&&action.index<rows.length)
        if(action.kind==='edit'){
          checkedInput(active.program.fields,action.input)
          rows[action.index]=structuredClone(action.input)
        }else{
          rows.splice(action.index,1)
          active.rowSources?.splice(action.index,1)
        }
        active.result=summarize(active.program,rows)
      }else{
        requireThat(action.kind==='run')
        const result=await execute(active.program,action.input,active.result?.state??{})
        requireThat(['records-1','app-1'].includes(active.program.runtime)||!active.learnedFrom||!Object.keys(result.state).length,
          'This tool tried to retain unexpected data. Nothing was saved.')
        if(active.program.runtime==='records-1')active.rowSources?.push([])
        active.result=result
      }
      active.runs++
      active.ms=(active.ms??0)+performance.now()-start
    }
  }
  for(const {active} of list)if(active?.link&&!list.some(s=>s.active?.id===active.link!.query))delete active.link
  if(offer?.repairOf&&!list.some(s=>s.active&&digest(s.active)===offer!.repairOf))offer=undefined
  next.software=pack(list,offer)
  return {next:next.active||next.previous||next.offer||next.software||next.guard?next:undefined}
}
