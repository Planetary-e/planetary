import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fresh,change} from '../src/objective/workspace.ts'
import {emergentApp} from './emergent-app.ts'
import {authoredApp} from './astra-applications.ts'
import {execution} from '../src/eight/execution.ts'
import type {SoftwareAction} from '../src/eight/software.ts'
import {candidateReport,reportMatch} from '../src/tools/skill-query.ts'
import {startInput} from '../src/tools/application.ts'
import {slots} from '../src/eight/software.ts'
import {hour} from '../src/policy.ts'

async function environment(t:import('node:test').TestContext){
  let time=Date.now()
  const state=await change(fresh(time,true),{kind:'new',goal:'Fictional group project',criterion:''},time,AbortSignal.timeout(2000))
  const project=state.selected!
  let stored:ReturnType<Parameters<typeof execution>[0]['storage']['read']>
  let route='fictional-route-a'
  const start=()=>execution({chatRoute:()=>route,state:()=>state,roles:()=>undefined,available:()=>true,clock:()=>time,daily:true,
    storage:{read:()=>structuredClone(stored),save:value=>{stored=structuredClone(value)}}})
  let queue=start()
  t.after(()=>queue.close())
  const send=async(software:SoftwareAction)=>queue.change({project,token:queue.snapshot().token,software,op:'software',approved:true})
  const book=()=>queue.snapshot().software!
  return {project,state,send,book,get q(){return queue},time:()=>time,advance:()=>time+=8*24*hour,
    restart:async(next=route)=>{await queue.close();route=next;queue=start()}}
}

test('Personal skills · measure lexical suggestions independently of approved report calls',async t=>{
  const raw=readFileSync(new URL('./alpha121-questions.json',import.meta.url))
  assert.equal(createHash('sha256').update(raw).digest('hex'),'41f12faa6033bd836f59488d586dccdae2cf79904bf2be110b1b87ecd506b1ff')
  const e=await environment(t)
  for(const i of [0,1]){
    await e.send({kind:'importReviewed',id:'blank',program:emergentApp(i).program})
    await e.send({kind:'allowReport',id:e.book().personal![i].id})
  }
  const book=e.book()
  const tools=slots(book).map(s=>s.active!)
  const key=(id?:string)=>book.personal!.find(p=>p.installed===id)?.key??null
  let hits=0,miss=0,wrong=0,refused=0,automatic=0,badAuto=0
  const started=performance.now()
  for(const row of JSON.parse(raw.toString()) as {message:string,expect:string|null}[]){
    const match=reportMatch(tools,row.message,e.time())
    const pick=match??candidateReport(book,row.message,e.time())
    if(match){automatic++;if(key(match.id)!==row.expect)badAuto++}
    if(!pick){if(row.expect)miss++;else refused++}
    else if(key(pick.id)===row.expect)hits++
    else wrong++
  }
  t.diagnostic(JSON.stringify({hits,miss,wrong,refused,automatic,badAuto,ms:performance.now()-started}))
  assert.equal(badAuto,0)
  assert.equal(hits+miss+wrong+refused,16)
  assert.equal(book.personal![0].runs+book.personal![1].runs,0)
})

test('Two unrelated project apps · one owner-taught read, no new code, grant, write or provider transfer',async t=>{
  const e=await environment(t)
  const {state,project,send,book}=e
  const installed:string[]=[]
  for(const index of [0,1] as const){
    const tool=authoredApp(index)
    const turn={source:'chatgpt' as const,at:e.time(),message:'Fictional '+index,answer:'Check independently',
      work:{kind:'answer' as const,actions:['built' as const,'reviewed' as const]}}
    ;(state.goals[0].thread??=[]).push(turn)
    e.q.proposeTool(project,turn,tool)
    const id=book().offer!.id
    await send({kind:'adopt',id})
    await send({kind:'run',id,input:startInput})
    installed.push(id)
  }
  const [id,partner]=installed
  const define={kind:'describeReport' as const,id,phrase:'What is the workshop status?',partner}
  await assert.rejects(send({...define,partner:id}))
  await assert.rejects(send({...define,partner:'absent'}))
  await send(define)
  const read=()=>send({kind:'readSkill',id,message:define.phrase})
  await assert.rejects(read())
  await send({kind:'enableSkill',id})
  await e.restart()
  const before=slots(book()).map(s=>s.active!.result)
  const found=e.q.discover(project,define.phrase)
  assert.equal(found[0].id,id)
  assert(found[0].exact)
  assert(!JSON.stringify(found).includes('state'))
  assert.deepEqual(e.q.discover('other',define.phrase),[])
  const detail=e.q.describe(project,id)!
  assert(detail.skill?.enabled)
  assert.deepEqual(detail.dependencies,[partner])
  assert(!JSON.stringify(detail).includes('=>'))
  const catalog=await send({kind:'libraryAnswer',id:'library',message:'What have you learned to do for me?'})
  assert('localResult' in catalog&&String(catalog.localResult).includes(authoredApp(0).program.name))
  await assert.rejects(e.q.localReport(project,define.phrase,()=>false))
  await assert.rejects(e.q.localReport('another',define.phrase,()=>true))
  const headless=await e.q.localReport(project,define.phrase,()=>true)
  const result=await read()
  assert('localResult' in result&&typeof result.localResult==='string')
  assert.equal(result.localResult,headless.text)
  assert.equal(e.q.describe(project,id)?.usage.reportRuns,2)
  for(const index of [0,1] as const)assert(result.localResult.includes(authoredApp(index).program.name))
  assert.deepEqual(slots(book()).map(s=>s.active!.result),before)
  await send({kind:'toggle',id:partner})
  await assert.rejects(read())
  await send({kind:'toggle',id:partner})
  await assert.rejects(read())
  await send({...define,phrase:'What has changed here?'})
  assert.equal(e.q.describe(project,id)?.skill?.version,2)
  await send({kind:'enableSkill',id})
  await assert.rejects(read())
  await send({kind:'forgetSkill',id})
  assert.equal(e.q.describe(project,id)?.skill,undefined)
  assert.deepEqual(slots(book()).map(s=>s.active!.result),before)
  await send(define)
  await send({kind:'enableSkill',id})
  state.goals[0].thread!.pop()
  assert(!e.q.describe(project,id)?.skill)
  await assert.rejects(read())
  e.advance()
  assert.equal(e.q.describe(project,id),undefined)
})

test('Across a route change · compare five local reports with whole-hour arithmetic and a paused control',async t=>{
  const e=await environment(t)
  const {book,project,send}=e
  const program=emergentApp(0).program
  const start=performance.now()
  await send({kind:'importReviewed',id:'blank',program})
  const adoptionMs=performance.now()-start
  const {id,installed}=book().personal![0]
  assert(installed)
  await send({kind:'run',id:installed,input:startInput})
  const phrase='What have I earned so far?'
  await send({kind:'teachReport',id,phrase})
  await send({kind:'allowReport',id})
  const read=()=>e.q.localReport(project,phrase,()=>true)
  const old=e.q.snapshot().token
  await e.restart('fictional-route-b')
  assert.throws(()=>e.q.change({op:'software',token:old,project,approved:true,software:{kind:'report',id:installed,message:phrase}}))
  assert.equal(e.q.discover(project,phrase)[0].id,installed)
  let shifts=0,used=0,reportMs=0
  for(const [worked,spent] of [[17,2],[0,6],[1,0],[4,2],[18,1]]){
    await send({kind:'run',id:installed,input:{action:'add',values:JSON.stringify({shifts:worked,used:spent})}})
    shifts+=worked;used+=spent
    const balance=Math.floor(shifts/3)-used
    const before=performance.now()
    const {text}=await read()
    reportMs+=performance.now()-before
    const lines=text.split('\n')
    assert(lines.includes('Whole hours available: '+Math.max(balance,0)))
    assert.deepEqual(lines.filter(line=>line.startsWith('Hours overdrawn:')),balance<0?['Hours overdrawn: '+(-balance)]:[])
    assert(lines.includes('Spare shifts carried over: '+shifts%3))
  }
  await send({kind:'stopReport',id})
  await assert.rejects(read())
  const rows=book().active!.result!.state.entries
  const change=performance.now()
  await send({kind:'repair',id})
  const repairMs=performance.now()-change
  await assert.rejects(read())
  await send({kind:'rollbackPersonal',id})
  assert.deepEqual(book().active!.result!.state.entries,rows)
  t.diagnostic(JSON.stringify({reports:5,adoptionMs,reportMs,repairMs}))
})
