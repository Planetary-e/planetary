import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import {createInterface} from 'node:readline'
import {applicationPackage} from '../src/tools/application-package.ts'
import {execFile,spawn} from 'node:child_process'
import {promisify} from 'node:util'
import {setTimeout as wait} from 'node:timers/promises'
import {queueCode} from './application-fixture.ts'
import {checkStored,execute,preview,transition} from '../src/tools/software.ts'
import {eventInput,screen,startInput} from '../src/tools/application.ts'
import {hostApplication} from '../src/tools/application-host.ts'
import {modify,propose} from '../src/eight/software.ts'
import {hour} from '../src/policy.ts'

const prepare={action:'prepare',values:'{"reference":"PX-321","minutes":1}'}
const confirm={action:'confirm',values:'{}'}
const build=(code=queueCode)=>preview(code,'Queue',startInput,undefined,'app-1')
const send=(url:string,route='view',body:object={},headers:Record<string,string>={})=>{
  const {origin,hash}=new URL(url)
  return fetch(origin+'/'+route,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+hash.slice(1),...headers},
    body:JSON.stringify(body),signal:AbortSignal.timeout(6000)})
}

test('Interactive program · action scope, data types, callback isolation and invalid next screen',async()=>{
  const {program}=await build()
  const {state}=await execute(program,startInput,{})
  for(const event of [startInput,confirm,{action:'resume',values:'{}'},{action:'tick',values:'{}'},
    {...prepare,values:'{"reference":1,"minutes":2}'},{...prepare,values:'{"reference":"X","minutes":2,"extra":1}'}])
    await assert.rejects(execute(program,event,state))
  await assert.rejects(build(queueCode.replace('label:"Review item"','label:"Review item",url:"https://example.invalid"')))
  await assert.rejects(build(queueCode.replace('id:"prepare"','id:"tick"')))
  await assert.rejects(build(queueCode.replace('let {items','if(data.action==="prepare")return {text:"broken",state:{}};let {items')),/first action failed/)
  await assert.rejects(build(queueCode.replace('let {items','fetch("https://example.invalid");let {items')))
  const next=await execute(program,prepare,state)
  assert.equal(screen(next.state).actions[0].id,'confirm')
  assert.throws(()=>checkStored(program,{text:'wrong',state:{}}))
  assert.throws(()=>eventInput(prepare,next.state))
  const result=await execute(program,confirm,next.state)
  assert.equal(result.text,'1 open, 0 due')
  assert.equal((await transition(program,result.state,'tick')).text,'1 open, 1 due')
})

test('Independent second program · choices, switches, calculations and step-specific validation',async()=>{
  const code='(d,s)=>{const a=d.action==="quote";return {text:a?String((d.values.size==="Large"?35:18)+(d.values.rush?9:0)):"Estimate",state:{screen:{title:"Batch estimate",timed:false,actions:a?[{id:"again",label:"New batch",fields:[]}]:[{id:"quote",label:"Calculate",fields:[{key:"size",label:"Size",options:["Small","Large"],example:"Small"},{key:"rush",label:"Rush",example:false}]}]}}}}'
  const {program}=await build(code)
  const {state}=await execute(program,startInput,{})
  await assert.rejects(transition(program,state,'tick'))
  await assert.rejects(execute(program,{action:'quote',values:'{"size":"unavailable","rush":true}'},state))
  const result=await execute(program,{action:'quote',values:'{"size":"Large","rush":true}'},state)
  assert.equal(result.text,'44')
  assert.equal((await execute(program,{action:'again',values:'{}'},result.state)).text,'Estimate')
})

test('Interactive program · updates and rollback preserve the most recent data, incompatible update denied',async()=>{
  const time=Date.now(),project='demo'
  const first=propose(undefined,project,'one',time,await build(),time+hour)
  const id=first.software!.offer!.id
  let {next}=await modify(first,project,{kind:'adopt',id})
  for(const input of [startInput,prepare])({next}=await modify(next,project,{kind:'run',id,input}))
  const changed=propose(next,project,'two',time,await build(queueCode.replace('Review entry','Pending decision')),time+hour)
  const second=changed.software!.offer!.id
  ;({next}=await modify(changed,project,{kind:'adopt',id:second}))
  assert.equal(screen(next!.software!.active!.result!.state).title,'Pending decision')
  ;({next}=await modify(next,project,{kind:'run',id:second,input:confirm}))
  const bad=propose(next,project,'three',time,await build(queueCode.replace('state:{items,draft','state:{items:[],draft')),time+hour)
  await assert.rejects(modify(bad,project,{kind:'adopt',id:bad.software!.offer!.id}),/change saved data/)
  ;({next}=await modify(next,project,{kind:'undo',id:second}))
  assert.equal(next!.software!.active!.result!.text,'1 open, 0 due')
  assert.equal(next!.software!.active!.id,id)
})

test('Local host · no credentials in page, origin restrictions, projection, duplicate submission, expiry',async t=>{
  const host=await hostApplication({code:queueCode,timed:false,until:Date.now()+5000})
  t.after(host.stop)
  const {url}=host
  const page=await fetch(url)
  assert(!((await page.text()).includes(url.split('#')[1])))
  assert.match(page.headers.get('content-security-policy')!,/frame-ancestors 'none'/)
  const forbidden:Record<string,string>[]=[{authorization:'Bearer fake'},{origin:'https://example.invalid'},{'content-type':'text/plain'}]
  for(const headers of forbidden)
    assert.equal((await send(url,'view',{},headers)).status,403)
  const claims=await Promise.all([1,2].map(()=>send(url,'act',{revision:0,...prepare})))
  assert.deepEqual(claims.map(r=>r.status).sort(),[200,403])
  const s=await (await send(url)).json()
  assert(!('state' in s)&&!('code' in s)&&!('draft' in s))
  assert.equal((await send(url,'act',{revision:0,...confirm})).status,403)
  assert.equal((await send(url,'act',{revision:1,action:'tick',values:'{}'})).status,403)
  assert.equal((await send(url,'act',{revision:1,...confirm})).status,200)
  await wait(Math.max(0,s.until-Date.now()+120))
  await assert.rejects(send(url))
})

test('Separate host · keeps working a full minute after launching process exits and erases on stop',{timeout:86000},async t=>{
  const script="import {launchApp} from './src/tools/application-launch.ts';import {queueCode} from './tests/application-fixture.ts';"+
    "process.stdout.write(await launchApp(queueCode,true,80000,()=>true))"
  const {stdout:url}=await promisify(execFile)(process.execPath,['--experimental-transform-types','--input-type=module','-e',script],
    {env:{},timeout:12000})
  t.after(async()=>{await send(url,'stop').catch(()=>{})})
  assert.equal((await send(url,'act',{revision:0,...prepare})).status,200)
  assert.equal((await send(url,'act',{revision:1,...confirm})).status,200)
  let info=await (await send(url)).json()
  assert.equal(info.text,'1 open, 0 due')
  for(let i=0;i<68&&!info.ticks;i++){
    await wait(1000)
    info=await (await send(url)).json()
  }
  assert.equal(info.ticks,1)
  assert.equal(info.text,'1 open, 1 due')
  assert.equal((await send(url,'stop')).status,204)
  await assert.rejects(send(url))
})

test('Independent recipient · inspect without running, refuse different code and launch in an empty directory',{timeout:14000},async t=>{
  const cwd=mkdtempSync(join(tmpdir(),'planetary-app-recipient-'))
  t.after(()=>rmSync(cwd,{recursive:true,force:true}))
  const file=join(cwd,'app.json')
  const args=['--experimental-transform-types',join(process.cwd(),'scripts/host-application.ts'),file]
  const copy=applicationPackage(queueCode)
  writeFileSync(file,JSON.stringify(copy))
  const options={cwd,env:{},timeout:6000}
  const review=await promisify(execFile)(process.execPath,args,options)
  assert.deepEqual(JSON.parse(review.stdout),copy)
  await assert.rejects(promisify(execFile)(process.execPath,[...args,'--approve','incorrect'],options))
  const child=spawn(process.execPath,[...args,'--approve',copy.hash],{...options,stdio:['ignore','pipe','ignore']})
  t.after(()=>{if(child.exitCode===null)child.kill('SIGKILL')})
  const done=once(child,'exit')
  let started=false
  for await(const line of createInterface({input:child.stdout})){
    if(!line.startsWith('http:'))continue
    const info=await (await send(line)).json()
    assert.equal(info.text,'0 open, 0 due')
    assert.equal(info.timer,'No automatic updates')
    assert.equal((await send(line,'act',{revision:0,...prepare})).status,200)
    assert.equal((await send(line,'stop')).status,204)
    started=true
  }
  assert(started)
  assert.equal((await done)[0],0)
})

test('Background failures pause, never publish partial state and allow owner stop',async t=>{
  const code=queueCode.replace('if(data.action==="tick")items=', 'if(data.action==="tick"&&items.length)throw Error();if(data.action==="tick")items=')
  const host=await hostApplication({code,timed:true,until:Date.now()+12000},650)
  t.after(host.stop)
  for(const action of [prepare,confirm]){
    const {revision}=await (await send(host.url)).json()
    assert.equal((await send(host.url,'act',{revision,...action})).status,200)
  }
  await wait(1200)
  const latest=await (await send(host.url)).json()
  assert.equal(latest.text,'1 open, 0 due')
  assert.match(latest.timer,/paused/)
  await wait(800)
  assert.equal((await (await send(host.url)).json()).steps,latest.steps)
})
