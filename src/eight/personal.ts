import {randomUUID} from 'node:crypto'
import {hour,requireThat} from '../policy.ts'
import {shape} from '../tools/contract.ts'
import {digest} from '../tools/runner.ts'
import {profile,qualify,repair} from '../tools/qualified-app.ts'
import {question,reportMatch,libraryQuestion} from '../tools/skill-query.ts'
import {eventInput,startInput} from '../tools/application.ts'
import {checkStored,execute,transition,type Definition,type Result} from '../tools/software.ts'
import {slots,type Instance,type SoftwareAction,type SoftwareBook} from './software.ts'

// One definition in the owner's execution ledger. Never store a thread,
// giver, grant from a different project or a snapshot of previous records.
type Copy={id:string,project:string,runs:number,ms:number,result?:Result,custom?:string,reportUntil?:number}
type Status='ready'|'paused'|'retired'|'restored'
export type Asset={
  id:string,program:Definition,previous?:Definition,created:number,modified:number,
  checked?:number,failed?:number,used?:number,status:Status,copies:Copy[],
  runs:number,failures:number,reports:number,ms:number,checks:number,checkMs:number
}
export type PersonalSummary=NonNullable<ReturnType<typeof profile>>&{
  id:string,name:string,created:number,modified:number,runs:number,failures:number,ms:number,
  checked?:number,paused:boolean,retired:boolean,restored:boolean,rollback:boolean,
  installed?:string,previous?:boolean,issue?:string,custom?:string
}
const kinds=['importReviewed','preserve','install','check','pausePersonal','resumePersonal','retirePersonal','deletePersonal',
  'repair','rollbackPersonal','allowReport','stopReport','teachReport','report']
export type PersonalAction={kind:'importReviewed',id:'blank',program:Definition}|{kind:'preserve'|'install'|'check'|'pausePersonal'|'resumePersonal'|'retirePersonal'|
  'deletePersonal'|'repair'|'rollbackPersonal'|'allowReport'|'stopReport',id:string}|
  {kind:'teachReport',id:string,phrase:string}|{kind:'report',id:string,message:string}
export function personalAction(assets:Asset[],project:string,action:SoftwareAction){
  return kinds.includes(action.kind)||assets.some(a=>a.copies.some(c=>c.project===project&&c.id===action.id))
}

export function prunePersonal(assets:Asset[],projects:Set<string>,time:number,rollback:boolean){
  let changed=false
  for(const a of assets){
    a.copies=a.copies.filter(c=>{
      if(!projects.has(c.project)){changed=true;return false}
      if(c.reportUntil!==undefined&&(rollback||c.reportUntil<=time||a.status!=='ready')){
        delete c.reportUntil
        changed=true
      }
      return true
    })
    if((rollback||!profile(a.program))&&a.status==='ready'){a.status='paused';changed=true}
  }
  return changed
}
const phrases=(a:Asset,c:Copy)=>[...profile(a.program)!.phrases,...(c.custom?[c.custom]:[])]
export function personalView(assets:Asset[],project:string,book:SoftwareBook|undefined,time:number){
  const list=slots(book)
  for(const {active:t} of list){
    if(t&&!t.disabled&&!t.restored&&!t.origin&&profile(t.program)&&t.fingerprint===digest(t.program)&&
      !assets.some(a=>profile(a.program)?.key===profile(t.program)?.key))t.eligible=true
  }
  if(!assets.length)return book
  const view:SoftwareBook=book??{}
  view.personal=[]
  for(const a of assets){
    const p=profile(a.program)
    if(!p)continue
    const c=a.copies.find(c=>c.project===project)
    const paused=a.status!=='ready'
    const issue=a.failed?'A check failed. Review the saved data and test again.':
      time-(a.used??a.created)>30*24*hour?'Unused for 30 days. Consider retiring it.':undefined
    view.personal.push({...p,id:a.id,name:a.program.name,created:a.created,modified:a.modified,
      runs:a.runs,failures:a.failures,ms:a.ms,checked:a.checked,paused,retired:a.status==='retired',
      restored:a.status==='restored',rollback:!!a.previous,installed:c?.id,custom:c?.custom,issue})
    if(!c)continue
    const active:Instance={id:c.id,personal:a.id,program:a.program,fingerprint:digest(a.program),source:a.id,
      until:Number.MAX_SAFE_INTEGER,runs:c.runs,ms:c.ms,result:c.result,disabled:paused,
      ...(!paused&&c.reportUntil&&time<c.reportUntil&&{reportUntil:c.reportUntil,questions:phrases(a,c)})}
    if(!view.active)view.active=active
    else (view.others??=[]).push({active})
  }
  return structuredClone(view)
}

function withdraw(a:Asset){for(const c of a.copies)delete c.reportUntil}
function attach(a:Asset,project:string){
  requireThat(a.status==='ready'&&a.copies.length<48&&!a.copies.some(c=>c.project===project))
  a.copies.push({id:randomUUID(),project,runs:0,ms:0})
}
export function teach(phrase:string){
  requireThat(typeof phrase==='string'&&phrase.length<=100&&/^[\p{L}][\p{L} '’\-]{5,98}\??$/u.test(phrase))
  const q=question(phrase)
  requireThat(!libraryQuestion(q)&&q.length>=6&&q.length<=99&&/^[\p{L}][\p{L} '’\-]+$/u.test(q),'Choose a question of 6 to 99 letters and spaces.')
  return q
}

// Always stage a separate candidate, then recheck the session and ledger revision
// in execution.ts before committing. A failed trial cannot partly migrate copies.
export async function maintain(input:Asset[],project:string,book:SoftwareBook|undefined,action:SoftwareAction,
  time:number,until:number,canAccess:(project:string)=>boolean){
  const assets=structuredClone(input)
  const {kind,id}=action
  shape(action,kind==='importReviewed'?'id,kind,program':kind==='run'?'id,input,kind':kind==='report'?'id,kind,message':kind==='teachReport'?'id,kind,phrase':'id,kind')
  requireThat(typeof id==='string')
  if(kind==='preserve'||kind==='importReviewed'){
    const original=slots(book).find(s=>s.active?.id===id)?.active
    let program:Definition
    if(kind==='preserve'){
      requireThat(original&&!original.disabled&&!original.restored&&!original.origin&&original.until>time&&
        original.fingerprint===digest(original.program))
      program=structuredClone(original.program)
    }else{
      requireThat(id==='blank'&&action.kind==='importReviewed')
      program=structuredClone(action.program)
    }
    const p=profile(program)
    requireThat(p&&assets.length<16&&!assets.some(a=>profile(a.program)?.key===p.key),
      'Only an independently reviewed blank definition can be kept.')
    const start=performance.now()
    await qualify(program)
    const asset:Asset={id:randomUUID(),program,created:time,modified:time,checked:time,
      status:'ready',copies:[],runs:0,reports:0,failures:0,ms:0,checks:1,checkMs:performance.now()-start}
    attach(asset,project)
    assets.push(asset)
    return {assets}
  }
  const installation=['run','reset','forget','report'].includes(kind)
  const a=assets.find(a=>installation?a.copies.some(c=>c.project===project&&c.id===id):a.id===id)
  requireThat(a&&profile(a.program))
  const c=a.copies.find(c=>c.project===project)
  if(kind==='deletePersonal')return {assets:assets.filter(other=>other!==a)}
  if(kind==='forget'){
    a.copies=a.copies.filter(x=>x!==c)
  }else if(kind==='install'){
    attach(a,project)
  }else if(kind==='pausePersonal'||kind==='retirePersonal'){
    withdraw(a)
    a.status=kind==='pausePersonal'?'paused':'retired'
  }else if(kind==='check'||kind==='resumePersonal'||kind==='repair'||kind==='rollbackPersonal'){
    const update=kind==='repair'||kind==='rollbackPersonal'
    requireThat(!update||a.status==='ready')
    const candidate=kind==='repair'?repair(a.program):kind==='rollbackPersonal'?a.previous:a.program
    requireThat(candidate&&profile(candidate)?.key===profile(a.program)?.key)
    const start=performance.now()
    const redraw=update||kind==='resumePersonal'
    if(redraw)requireThat(a.copies.every(row=>canAccess(row.project)),'Resolve project restrictions before updating.')
    const copies=structuredClone(a.copies)
    try{
      await qualify(candidate)
      if(redraw)for(const row of copies){
        if(row.result)row.result=await transition(candidate,row.result.state,'resume')
        delete row.reportUntil
      }
    }catch{
      a.failures++
      a.failed=time
      if(!update){a.status='paused';withdraw(a)}
      return {assets,error:true}
    }finally{
      a.checks++
      a.checkMs+=performance.now()-start
    }
    if(redraw){
      a.copies=copies
      a.status='ready'
    }
    if(update){
      a.previous=kind==='repair'?a.program:undefined
      a.program=candidate
    }
    delete a.failed
    a.checked=time
  }else{
    requireThat(c&&a.status==='ready')
    if(kind==='reset'){
      delete c.result
      delete c.reportUntil
    }else if(kind==='teachReport'){
      if(action.phrase==='')delete c.custom
      else c.custom=teach(action.phrase)
      delete c.reportUntil
    }else if(kind==='allowReport'||kind==='stopReport'){
      if(kind==='allowReport'){
        const keys=phrases(a,c)
        requireThat(!slots(book).some(({active:t})=>t?.questions?.some(q=>keys.includes(q))),
          'Another project skill uses that question.')
        requireThat(!assets.some(other=>other!==a&&other.copies.some(copy=>copy.project===project&&
          copy.reportUntil&&copy.reportUntil>time&&phrases(other,copy).some(q=>keys.includes(q)))),
          'That question belongs to another app. Change the question first.')
        c.reportUntil=Math.min(until,time+168*hour)
      }else delete c.reportUntil
    }else{
      requireThat(kind==='run'||kind==='report')
      if(kind==='report'){
        requireThat(typeof action.message==='string'&&action.message.length<=240)
        const match=reportMatch(slots(personalView(assets,project,undefined,time)).map(s=>s.active!),action.message,time)
        requireThat(match&&match.id===id&&c.reportUntil&&c.reportUntil>time,'Review this local question again.')
      }else eventInput(action.input,c.result?.state??{})
      const start=performance.now()
      let result:Result
      try{
        result=kind==='run'?await execute(a.program,action.input,c.result?.state??{}):
          c.result?await transition(a.program,c.result.state,'resume'):await execute(a.program,startInput,{})
      }catch{
        a.failures++
        a.failed=time
        a.status='paused'
        withdraw(a)
        return {assets,error:true}
      }
      const elapsed=performance.now()-start
      a.used=time
      a.runs++;c.runs++;a.ms+=elapsed;c.ms+=elapsed
      if(kind==='report'){
        a.reports++
        return {assets,localResult:result.text,deadline:c.reportUntil}
      }
      c.result=result
    }
  }
  a.modified=time
  return {assets}
}

// Projection in both directions. Never trust a grant, instruction, maintenance
// verdict or dependency carried in the file. The installed host supplies tests.
export function portableAssets(input:Asset[],projects:Set<string>,time:number,occupied:Set<string>):Asset[]{
  requireThat(Array.isArray(input)&&input.length<=16)
  const profiles=new Set<string>()
  const reserve=(id:string)=>{
    requireThat(typeof id==='string'&&/^[a-f0-9-]{36}$/u.test(id)&&!occupied.has(id))
    occupied.add(id)
  }
  const count=(n:number)=>Number.isSafeInteger(n)&&n>=0
  const cost=(n:number)=>Number.isFinite(n)&&n>=0
  return input.map(a=>{
    const {id,program,previous,created,modified,checked,used,failed,runs,failures,ms,reports,checks,checkMs}=a
    reserve(id)
    const p=profile(program)
    requireThat(p&&!profiles.has(p.key)&&[created,modified,checked,used,failed].every(n=>n===undefined||count(n)&&n<=time)&&
      count(created)&&count(modified)&&created<=modified&&count(runs)&&count(reports)&&reports<=runs&&
      count(checks)&&count(failures)&&cost(ms)&&cost(checkMs)&&Array.isArray(a.copies)&&a.copies.length<=48)
    profiles.add(p.key)
    if(previous!==undefined)requireThat(profile(previous)?.key===p.key&&digest(repair(previous))===digest(program))
    const seen=new Set<string>()
    const copies=a.copies.filter(c=>projects.has(c.project)).map(c=>{
      const {id,project,runs,ms,result,custom}=c
      reserve(id)
      requireThat(!seen.has(project)&&count(runs)&&cost(ms)&&
        (custom===undefined||teach(custom)===custom))
      seen.add(project)
      if(result!==undefined)checkStored(program,result)
      return {id,project,runs,ms,result,custom}
    })
    return {id,program,previous,created,modified,checked,used,failed,runs,failures,ms,reports,checks,checkMs,
      copies,status:a.status==='retired'?'retired':'restored'}
  })
}
