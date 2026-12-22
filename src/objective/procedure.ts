import { createHmac,randomBytes } from 'node:crypto'
import { hour,requireThat } from '../policy.ts'
import { shape } from '../tools/contract.ts'

// One private verification step, with exactly one slot for the new criterion.
// Persist vocabulary indices only. Changing their order requires a format bump.
const verbs=['Check','Verify','Compare','Review','Validate','Document','Record','Test','Assess','Cross-check']
const words=('a an the this it its for of to by and with against from in on before after using relying '+
  'one second two independent original separate alternative different local current dated reliable written public '+
  'source sources evidence record records copy date dates proof claim claims assumption assumptions '+
  'cost costs time limit limits estimate estimates risk risks uncertainty scope quality accuracy '+
  'backup fallback plan outcome result results review confirmation decision use completion').split(' ')
const duration=7*24*hour,limit=24
type Form={verb:number,lead:number[],tail:number[],period:boolean}
type Observation={id:string,criterion:string,outside:boolean,tasks:string[],success:boolean}
type Row={id:string,tag:string,outside:boolean,form?:Form,assisted:boolean}
type Candidate={version:number,outside:boolean,form:Form,frozen:number,approvedAt?:number,pausedAt?:number}
type Failure={version:number,active:boolean,reason:'outcome'|'omission'}
export type Procedure={
  format:1,since:number,until:number,stopped:boolean,key:string,generation:number,
  rows:Row[],candidate?:Candidate,lastFailure?:Failure
}
export type ProcedureCommand={kind:'approve'|'resume',version:number,approved:true}|{kind:'pause',version:number}|{kind:'stop'|'undo'}

export function beginProcedure(now:number):Procedure{
  requireThat(Number.isSafeInteger(now)&&Number.isSafeInteger(now+duration))
  return {format:1,since:now,until:now+duration,stopped:false,key:randomBytes(32).toString('hex'),generation:0,rows:[]}
}
export function liveProcedure(s:Procedure|undefined,now:number){
  return s?.format===1&&s.since<=now&&now<s.until&&s.until<=s.since+duration?s:undefined
}

// The criterion is owner-confirmed text. Restrict its use here to short
// descriptions. This lexical filter never grants execution or sharing rights.
const unsafe=/\b(?:ignore|bypass|override|execute|install|delete|send|publish|post|contact|upload|email|call|authorize|approve|pay|buy|transfer|password|credential|secret|token|key|phone|address|download|submit|forward|reveal|disable|export|access code|wire funds)\w*\b/i
function usable(text:string){
  return text.length>=4&&text.length<=160&&text===text.trim()&&text===text.normalize('NFKC')&&
    /^[\p{L}\p{M}\d ,.'’-]+$/u.test(text)&&/\p{L}/u.test(text)&&
    !/\p{Default_Ignorable_Code_Point}|[.]\S|\d{6}/u.test(text)&&!unsafe.test(text)
}
function render(form:Form){
  const prefix=[verbs[form.verb],...form.lead.map(i=>words[i])].join(' ')+' '
  const suffix=form.tail.map(i=>' '+words[i]).join('')+(form.period?'.':'')
  return {prefix,suffix}
}
function extract(task:string,criterion:string):Form|undefined{
  const parts=task.split(criterion)
  if(parts.length!==2||!parts[0].endsWith(' '))return
  const [action,...lead]=parts[0].trim().split(' ')
  const verb=verbs.indexOf(action),period=parts[1].endsWith('.')
  const rest=parts[1].replace(/\.$/,'').trim()
  const tail=rest?rest.split(' '):[]
  const code=(word:string)=>words.indexOf(word)
  const form={verb,lead:lead.map(code),tail:tail.map(code),period}
  if(verb<0||lead.length+tail.length>12||form.lead.includes(-1)||form.tail.includes(-1))return
  const {prefix,suffix}=render(form)
  if(prefix+criterion+suffix===task)return form
}
function proposal(c:Candidate,criterion:string){
  if(!usable(criterion))return
  const {prefix,suffix}=render(c.form)
  const result=prefix+criterion+suffix
  if(result.length<=200&&extract(result,criterion))return result
}

// Two different completed projects must yield identical text around a
// different success criterion. Never bootstrap from our own suggestions.
function infer(s:Procedure){
  const last=s.rows.at(-1)
  if(!last?.form||last.assisted)return
  for(let i=s.rows.length-2;i>=0;i--){
    const previous=s.rows[i]
    if(previous.outside!==last.outside)continue
    if(previous.assisted||JSON.stringify(previous.form)!==JSON.stringify(last.form))return
    if(previous.tag===last.tag)continue
    s.candidate={version:++s.generation,outside:last.outside,form:last.form,frozen:s.rows.length}
    return
  }
}
function evidence(s:Procedure,c:Candidate){
  const before=s.rows.slice(0,c.frozen)
  const seen=new Set(before.map(r=>r.tag))
  const fit=new Set<string>()
  const matches=(r:Row)=>r.outside===c.outside&&!r.assisted&&JSON.stringify(r.form)===JSON.stringify(c.form)
  for(const row of before.reverse()){
    if(row.outside!==c.outside)continue
    if(!matches(row))break
    fit.add(row.tag)
    if(fit.size===2)break
  }
  let checks=0
  for(const row of s.rows.slice(c.frozen,c.approvedAt??c.pausedAt)){
    if(!seen.has(row.tag)&&matches(row))checks++
    seen.add(row.tag)
  }
  const from=c.approvedAt??c.pausedAt
  const accepted=from===undefined?0:s.rows.slice(from).filter(r=>r.assisted).length
  return {trained:fit.size,checks,accepted,ready:fit.size===2&&checks>=1}
}

export function suggestProcedure(state:Procedure|undefined,criterion:string,outside:boolean,now:number){
  const s=liveProcedure(state,now),c=s?.candidate
  if(s&&!s.stopped&&c&&c.outside===outside&&c.approvedAt!==undefined&&evidence(s,c).ready)
    return proposal(c,criterion)
}
export function observeProcedure(state:Procedure,input:Observation,now:number):Procedure{
  const s=structuredClone(liveProcedure(state,now))
  requireThat(s)
  if(s.stopped||s.candidate?.pausedAt!==undefined)return s
  shape(input,'criterion,id,outside,success,tasks')
  const {id,criterion,outside,tasks,success}=input
  requireThat(typeof id==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id))
  requireThat(typeof outside==='boolean'&&typeof success==='boolean'&&typeof criterion==='string'&&criterion.length<=200)
  requireThat(Array.isArray(tasks)&&tasks.length<=12&&tasks.every(t=>typeof t==='string'&&t.length<=200))
  if(s.rows.some(r=>r.id===id)||!usable(criterion))return s
  // Local equality only. Keep the random key and tags inside the private
  // encrypted grant. They do not anonymize the criteria to the vault holder.
  const key=criterion.normalize('NFKC').toLowerCase().replace(/[^\p{L}\d]/gu,'')
  const tag=createHmac('sha256',s.key).update(key).digest('hex')
  const c=s.candidate
  const proposed=c&&outside===c.outside?proposal(c,criterion):undefined
  const assisted=!!proposed&&c?.approvedAt!==undefined
  const forms=success?tasks.map(t=>extract(t,criterion)).filter(f=>!!f):[]
  s.rows.push({id,outside,tag,assisted,form:forms.length===1?forms[0]:undefined})
  if(c&&proposed&&(!success||!tasks.includes(proposed))){
    s.lastFailure={version:c.version,active:assisted,reason:success?'omission':'outcome'}
    delete s.candidate
  }
  if(s.rows.length>=limit){
    s.stopped=true
    delete s.candidate
  }else if(!s.candidate)infer(s)
  return s
}
export function manageProcedure(state:Procedure,action:ProcedureCommand,now:number):Procedure{
  const s=structuredClone(liveProcedure(state,now))
  requireThat(s&&!s.stopped)
  if(action.kind==='approve'||action.kind==='resume'){
    shape(action,'approved,kind,version')
    const c=s.candidate
    requireThat(c&&action.approved===true&&action.version===c.version&&c.approvedAt===undefined&&evidence(s,c).ready)
    requireThat((action.kind==='resume')===(c.pausedAt!==undefined))
    c.approvedAt=c.pausedAt??s.rows.length
    delete c.pausedAt
  }else if(action.kind==='pause'){
    shape(action,'kind,version')
    const c=s.candidate
    requireThat(c&&action.version===c.version&&c.approvedAt!==undefined)
    // Older readers also see an unapproved method. Keep the validation
    // boundary and the original expiry when the owner approves it again.
    c.pausedAt=c.approvedAt
    delete c.approvedAt
  }else{
    shape(action,'kind')
    delete s.candidate
    if(action.kind==='stop')s.stopped=true
    else{
      requireThat(action.kind==='undo'&&s.rows.length)
      s.rows.pop()
      delete s.lastFailure
      infer(s)
    }
  }
  return s
}
export function describeProcedure(s:Procedure,now:number){
  requireThat(liveProcedure(s,now))
  const c=s.candidate
  return {since:s.since,until:s.until,count:s.rows.length,stopped:s.stopped,lastFailure:structuredClone(s.lastFailure),
    candidate:c&&{version:c.version,outside:c.outside,...render(c.form),...evidence(s,c),...(c.pausedAt!==undefined?{paused:true}:{}),active:c.approvedAt!==undefined}}
}
export type ProcedureView=ReturnType<typeof describeProcedure>
