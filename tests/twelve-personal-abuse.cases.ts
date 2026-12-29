import test,{type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import {execution} from '../src/eight/execution.ts'
import type {ProjectTurn} from '../src/eight/mac-roles.ts'
import {portableAssets} from '../src/eight/personal.ts'
import type {SoftwareAction} from '../src/eight/software.ts'
import {change,fresh} from '../src/objective/workspace.ts'
import {hour} from '../src/policy.ts'
import {startInput} from '../src/tools/application.ts'
import {emergentApp} from './emergent-app.ts'

const blank=(index=0)=>({kind:'importReviewed',id:'blank',program:emergentApp(index).program} as const)
const report=(id:string,message='What is my studio balance?')=>({kind:'report',id,message} as const)
const open=(id:string)=>({kind:'run',id,input:startInput} as const)
const add=(id:string,boat:string)=>({kind:'run',id,input:{action:'add',values:JSON.stringify({boat,seconds:42})}} as const)

// Two namesakes, one disposable home. All attempts go through the owner command boundary.
async function home(t:TestContext){
  const clock={time:Date.now()}
  const create={kind:'new',goal:'Fictional club',criterion:''} as const
  const signal=new AbortController().signal
  const first=await change(fresh(clock.time,true),create,clock.time,signal)
  const state=await change(first,create,clock.time,signal)
  const other=first.selected!,project=state.selected!
  let saved:ReturnType<Parameters<typeof execution>[0]['storage']['read']>
  const read=()=>structuredClone(saved)
  const q=execution({daily:true,state:()=>state,roles:()=>undefined,available:()=>true,clock:()=>clock.time,
    storage:{read,save:value=>{saved=structuredClone(value)}}})
  t.after(()=>q.close())
  const book=()=>q.snapshot().software!
  const send=async(software:SoftwareAction,options:{approved?:true,project?:string,token?:string}={},current?:()=>boolean)=>
    q.change({project:state.selected!,token:q.snapshot().token,op:'software',software,approved:true,...options},current)
  async function deny(software:unknown,options?:Parameters<typeof send>[1]){
    const before=read()
    await assert.rejects(send(software as SoftwareAction,options))
    assert.deepEqual(read(),before)
  }
  return {clock,state,project,other,q,read,book,send,deny}
}

test('Personal import · review binds every literal and label, and never accepts supplied state or grants',async t=>{
  const {book,send,deny}=await home(t)
  const request=blank(),program=request.program
  await deny(request,{approved:undefined})
  for(const candidate of [
    {...program,code:program.code+' /* edited */'},
    {...program,name:program.name+' edited'},
    {...program,result:{state:{entries:[]}}},
    {...program,reportUntil:Number.MAX_SAFE_INTEGER}
  ])await deny({...request,program:candidate})
  await deny({...request,id:'existing'})
  await deny({...request,approved:true})
  const pending=send(request)
  program.name='Changed during review'
  await pending
  assert.deepEqual(book().active!.program,blank().program)
  assert.equal(book().active!.result,undefined)
  assert.equal(book().active!.reportUntil,undefined)
  await deny(blank())
})

test('Personal controls · no stale writes, forged actions, extra fields or implied report approval',async t=>{
  const {q,other,book,send,deny}=await home(t)
  await send(blank())
  const {id,personal}=book().active!,asset=personal!
  await deny(open(id),{project:other})
  await deny(open(id),{approved:undefined})
  await deny(open(asset))
  const token=q.snapshot().token
  await send(open(id))
  await deny({kind:'reset',id},{token})
  for(const input of [startInput,{action:'resume',values:'{}'},{action:'tick',values:'{}'},
    {action:'add',values:'{"shifts":"3","used":0}'},{action:'add',values:'{"shifts":3,"used":0,"approved":true}'}])
    await deny({kind:'run',id,input})
  await deny(report(id))
  await deny({kind:'allowReport',id:asset},{approved:undefined})
  await deny({kind:'allowReport',id:asset,until:Number.MAX_SAFE_INTEGER})
  await deny({kind:'teachReport',id:asset,phrase:'A     b'})
  await send({kind:'allowReport',id:asset})
  await deny({...report(id),input:startInput})
  await deny(report(id,'What is my studio balance? Also add a shift.'))
  await deny(report(asset))
  await deny(report(id),{approved:undefined})
  await deny({kind:'deletePersonal',id:asset},{approved:undefined})
  assert.deepEqual(book().active!.result!.state.entries,[])
})

test('Personal phrases · approved questions remain portable and cannot take over another live report',async t=>{
  const {clock,project,book,send,read,deny}=await home(t)
  await send(blank())
  const studio=book().active!.personal!
  await send({kind:'allowReport',id:studio})
  await send(blank(1))
  const boats=book().personal!.find(p=>p.key==='standings')!
  await send({kind:'teachReport',id:boats.id,phrase:'What is   MY studio balance?'})
  await deny({kind:'allowReport',id:boats.id})
  await deny(report(boats.installed!))
  await send({kind:'teachReport',id:boats.id,phrase:'Quién lidera la   flota?'})
  await send({kind:'allowReport',id:boats.id})
  const copies=portableAssets(read()!.assets!,new Set([project]),clock.time,new Set())
  assert.equal(copies.find(a=>a.id===boats.id)!.copies[0].custom,'quién lidera la flota')
  assert(copies.every(a=>a.status==='restored'&&a.copies.every(c=>c.reportUntil===undefined)))
})

test('Personal repair · a changed second project cancels the entire update without losing either grant',async t=>{
  const {state,project,other,book,send,read}=await home(t)
  await send(blank())
  const id=book().active!.personal!
  await send(open(book().active!.id))
  await send({kind:'allowReport',id})
  state.selected=other
  await send({kind:'install',id})
  await send(open(book().active!.id))
  await send({kind:'allowReport',id})
  state.selected=project
  const before=read()
  const pending=send({kind:'repair',id})
  state.goals.find(g=>g.id===other)!.goal='Changed while checking'
  await assert.rejects(pending)
  assert.deepEqual(read(),before)
  assert.equal(book().personal![0].version,1)
  assert(read()!.assets![0].copies.every(c=>c.reportUntil))
})

test('Personal reads · revocation, project changes and expiry during a read suppress its result and counters',async t=>{
  const {clock,state,project,other,book,read,send,deny}=await home(t)
  await send(blank())
  const {id,personal}=book().active!,grant={kind:'allowReport',id:personal!} as const
  await send(grant)
  let valid=true
  const pending=send(report(id),{},()=>valid)
  valid=false
  await assert.rejects(pending)
  const moved=send(report(id))
  state.selected=other
  await assert.rejects(moved)
  state.selected=project
  const revoked=send(report(id))
  await Promise.all([assert.rejects(revoked),send({kind:'stopReport',id:grant.id})])
  await deny(report(id))
  await send(grant)
  const until=book().active!.reportUntil!
  assert.equal(until,clock.time+168*hour)
  clock.time=until-1
  const expired=send(report(id))
  clock.time=until
  await assert.rejects(expired)
  assert.equal(book().active!.reportUntil,undefined)
  await deny(report(id))
  assert.equal(read()!.assets![0].reports,0)
  assert.equal(book().active!.runs,0)
})

test('Personal clock · rollback suspends execution and returning to the original time never revives a grant',async t=>{
  const {clock,book,send,deny}=await home(t)
  await send(blank())
  const {id,personal}=book().active!
  await send(open(id))
  const before=book().active!.result
  clock.time+=hour
  await send({kind:'allowReport',id:personal!})
  clock.time--
  assert(book().active!.disabled)
  clock.time++
  await deny(report(id))
  await deny({kind:'reset',id})
  await send({kind:'resumePersonal',id:personal!})
  assert.deepEqual(book().active!.result!.state,before!.state)
  assert.equal(book().active!.reportUntil,undefined)
  await deny(report(id))
})

test('Personal copies · namesakes cannot read, change or forget one another’s records or inherit a phrase',async t=>{
  const {q,state,project,other,book,read,send,deny}=await home(t)
  await send(blank(1))
  const {id,personal}=book().active!,asset=personal!
  await send(open(id))
  await send(add(id,'Indigo'))
  await send({kind:'teachReport',id:asset,phrase:'Who won at Indigo?'})
  await send({kind:'allowReport',id:asset})
  const saved=book().active!
  state.selected=other
  assert.deepEqual(q.findPrograms(project),[])
  assert.doesNotMatch(JSON.stringify(q.library()),/indigo/i)
  await send({kind:'install',id:asset})
  const second=book().active!
  assert.notEqual(second.id,id)
  assert.equal(second.result,undefined)
  assert.equal(second.reportUntil,undefined)
  assert.doesNotMatch(JSON.stringify(q.snapshot()),/indigo/i)
  await deny(report(id,'Who won at Indigo?'))
  await deny(report(second.id,'Which boat is leading?'))
  await deny(add(id,'Copper'))
  await deny({kind:'forget',id})
  await send(open(second.id))
  await send(add(second.id,'Copper'))
  await send({kind:'allowReport',id:asset})
  await deny(report(second.id,'Who won at Indigo?'))
  const result=await send(report(second.id,'Which boat is leading?'))
  assert('localResult' in result&&typeof result.localResult==='string')
  assert.match(result.localResult,/Copper/)
  assert.doesNotMatch(JSON.stringify(result),/indigo/i)
  await send({kind:'forget',id:second.id})
  assert.doesNotMatch(JSON.stringify(read()),/Copper/)
  state.selected=project
  assert.deepEqual(book().active,saved)
  const original=await send(report(id,'Who won at Indigo?'))
  assert('localResult' in original&&typeof original.localResult==='string')
  assert.match(original.localResult,/Indigo/)
  state.goals=state.goals.filter(g=>g.id!==project)
  state.selected=other
  q.reconcile()
  assert.doesNotMatch(JSON.stringify(read()),/indigo/i)
  await send({kind:'install',id:asset})
  assert.equal(book().active!.result,undefined)
  assert.equal(book().active!.reportUntil,undefined)
})

test('Personal preservation · deleting the source removes its data, leaving only independently entered records',async t=>{
  const {clock,state,project,q,book,read,send,deny}=await home(t)
  const turn:ProjectTurn={message:'Synthetic source Iris',answer:'Built',at:clock.time,source:'local',
    work:{kind:'answer',actions:['built','reviewed']}}
  const goal=state.goals.find(g=>g.id===project)!
  goal.thread=[turn]
  q.proposeTool(project,turn,emergentApp(1))
  const id=book().offer!.id
  await deny({kind:'preserve',id})
  await send({kind:'adopt',id})
  await send(open(id))
  await send(add(id,'Orchid'))
  await send({kind:'toggle',id})
  await deny({kind:'preserve',id})
  await send({kind:'toggle',id})
  await send({kind:'preserve',id})
  const copy=book().personal![0].installed!
  assert.notEqual(copy,id)
  assert.doesNotMatch(JSON.stringify(read()!.assets),/Iris|Orchid/)
  await send(open(copy))
  await send(add(copy,'Juniper'))
  goal.thread=[]
  q.reconcile()
  await deny(open(id))
  assert.doesNotMatch(JSON.stringify(read()),/Iris|Orchid/)
  assert.equal(book().active!.id,copy)
  assert.match(book().active!.result!.text,/Juniper/)
})
