import {randomUUID,createHash} from 'node:crypto'
import {Blocked,hour,requireThat} from '../policy.ts'

// A limit can only veto an already authorized operation. No entries grant
// model access, consent to share, or permission to schedule an action.
export type Limits=Partial<Record<'calls'|'tokens'|'minutes'|'searches'|'emails'|'people',number> &
  {serial:true,localAI:true,review:true}>
type Usage={calls:number,tokens:number,ms:number,searches:number,emails:number,people:number,unknown:number,interrupted:number}
type Entry={project:string,limits:Limits,usage:Usage,active:number,model:number,salt:string,contacts:{key:string,until:number}[]}
export type Accounts={budgets?:Entry[]}
export class ProjectLimit extends Blocked {}
const zero=():Usage=>({calls:0,tokens:0,ms:0,searches:0,emails:0,people:0,unknown:0,interrupted:0})
const metrics=['calls','tokens','minutes','searches','emails','people']
export function budget(accounts:Accounts,clock:()=>number,persist:()=>void){
  for(const entry of accounts.budgets??[]){
    // A restart cannot establish usage for an interrupted provider call.
    entry.usage.unknown+=entry.model
    entry.usage.interrupted+=entry.active
    if(entry.active&&entry.limits.minutes!==undefined){
      entry.usage.ms=Math.max(entry.usage.ms,entry.limits.minutes*60000)
    }
    entry.model=entry.active=0
  }
  const get=(project:string)=>accounts.budgets?.find(e=>e.project===project)
  function entry(project:string){
    const found=get(project)
    if(found)return found
    const row:Entry={project,limits:{},usage:zero(),active:0,model:0,salt:randomUUID(),contacts:[]}
    accounts.budgets??=[]
    accounts.budgets.push(row)
    return row
  }
  function prune(projects:string[]){
    let changed=false
    if(accounts.budgets)accounts.budgets=accounts.budgets.filter(e=>{
      const count=e.contacts.length,keep=projects.includes(e.project)
      e.contacts=e.contacts.filter(c=>clock()<c.until)
      if(!keep||e.contacts.length<count)changed=true
      return keep
    })
    return changed
  }
  function configure(project:string,limits:Limits){
    requireThat(limits&&typeof limits==='object'&&!Array.isArray(limits))
    for(const [key,value] of Object.entries(limits)){
      requireThat(metrics.includes(key)?typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&
        (key!=='minutes'||Number.isSafeInteger(value*60000)):
        ['serial','localAI','review'].includes(key)&&value===true,'Use whole numbers or leave the limit blank.')
    }
    entry(project).limits={...limits}
  }
  function status(project:string){
    const row=get(project)
    return {limits:{...(row?.limits??{})},usage:{...(row?.usage??zero())},active:row?.active??0}
  }
  type Action='local'|'external'|'search'|'email'
  async function run<T>(project:string,action:Action,signal:AbortSignal,
    work:(signal:AbortSignal,report:(input?:number,output?:number)=>void)=>Promise<T>,contact?:{to:string,until:number}){
    signal.throwIfAborted()
    const row=entry(project),{limits,usage}=row
    const model=action==='local'||action==='external'
    const stop=(reason:string)=>{throw new ProjectLimit(reason+' Check Actions → Project limits.')}
    const start=clock()
    const remaining=limits.minutes===undefined?Infinity:limits.minutes*60000-usage.ms
    if(remaining<=0)stop('Time limit reached.')
    if(row.active&&(limits.serial||limits.minutes!==undefined||limits.tokens!==undefined))stop('Another operation is in progress.')
    if(action==='external'&&limits.localAI)stop('This project only allows on-device AI.')
    if(model){
      if(usage.calls>=(limits.calls??Infinity))stop('Model call limit reached.')
      if(limits.tokens!==undefined&&usage.unknown)stop('Some token usage is unavailable.')
      if(usage.tokens>=(limits.tokens??Infinity))stop('Token threshold reached.')
      usage.calls++
      row.model++
    }else if(action==='email'){
      requireThat(contact&&contact.until>start)
      if(usage.emails>=(limits.emails??Infinity))stop('Email limit reached.')
      const key=createHash('sha256').update(row.salt+contact.to.toLowerCase()).digest('hex')
      if(!row.contacts.some(c=>c.key===key&&start<c.until)){
        if(usage.people>=(limits.people??Infinity))stop('Contact limit reached.')
        usage.people++
        // A forgotten address counts as new next time. Never extend retention.
        row.contacts.push({key,until:Math.min(contact.until,start+168*hour)})
      }
      usage.emails++
    }else{
      if(usage.searches>=(limits.searches??Infinity))stop('Web search limit reached.')
      usage.searches++
    }
    row.active++
    let measured=false
    const report=(input?:number,output?:number)=>{
      if(model&&!measured&&typeof input==='number'&&typeof output==='number'&&
        Number.isSafeInteger(input)&&Number.isSafeInteger(output)&&input>=0&&output>=0){
        measured=true
        usage.tokens+=input+output
      }
    }
    const timer=remaining<=2147483647?AbortSignal.timeout(remaining):undefined
    const active=timer?AbortSignal.any([signal,timer]):signal
    try{
      persist() // Reserve before handing off anything, including a retry.
      const result=await work(active,report)
      active.throwIfAborted()
      return result
    }catch(error){
      if(timer?.aborted&&!signal.aborted&&action!=='email')stop('Time limit reached.')
      throw error
    }finally{
      row.active--
      if(model){row.model--;if(!measured)usage.unknown++}
      usage.ms+=Math.max(0,clock()-start)
      if(get(project)===row)persist()
    }
  }
  return {run,prune,configure,status}
}
export type Meter=ReturnType<typeof budget>['run']

// A ceiling is a restriction, never a grant. Carry the counters as of the
// snapshot so restoring cannot turn a spent budget into a fresh allowance.
// No contact hashes, device salts or reservations travel with them.
type SavedBudget=Pick<Entry,'project'|'limits'|'usage'>
export function portableLimits(projects:Set<string>,rows:SavedBudget[]){
  const checked:Accounts={}
  const verifier=budget(checked,Date.now,()=>{})
  const seen=new Set<string>()
  const keys=Object.keys(zero()) as (keyof Usage)[]
  return rows.map(({project,limits,usage})=>{
    requireThat(projects.has(project)&&!seen.has(project))
    seen.add(project)
    verifier.configure(project,limits)
    const counts=zero()
    for(const key of keys){
      requireThat(Number.isSafeInteger(usage[key])&&usage[key]>=0)
      counts[key]=usage[key]
    }
    return {project,limits:verifier.status(project).limits,usage:counts}
  })
}
export function localAccounts(rows:SavedBudget[]):Accounts{
  return rows.length?{budgets:rows.map(r=>({...r,salt:randomUUID(),contacts:[],active:0,model:0}))}:{}
}
