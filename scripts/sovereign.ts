// Trusted test operator. The only reachable services are this process's
// disposable loopback listeners. Workers have no network access at all.
import assert from 'node:assert/strict'
import {fork} from 'node:child_process'
import {randomBytes,createHash} from 'node:crypto'
import {once} from 'node:events'
import {mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {Server,Socket} from 'node:net'
import {join} from 'node:path'
import {hour,requireThat} from '../src/policy.ts'
import {repo} from '../src/runtime.ts'
import {mail} from './seven-transport.ts'
import {answer,digest} from './sovereign-work.ts'
import type {Actor,Event,Operation,Peer} from './sovereign-node.ts'

const steps=['Open and resume','Cooperate','Stop and recover','Keep the learning','Leave and switch']
const report=steps.map(step=>({step,status:'untested',evidence:{} as object}))
const paths=[process.env.RESONANCE_CHECKOUT,process.env.RESONANCE_DEPENDENCIES??process.env.RESONANCE_CHECKOUT]
const actors:Actor[]=['owner','existing','newcomer']
const secret=()=>randomBytes(32).toString('hex')
const start=Date.now()-24*hour
const listeners=new Set<Server>()
let blocked=0,inferenceCalls=0,forbiddenCalls=0
function deny():never{blocked++;throw new Error('Forbidden network operation')}
function restrict(){
  const emit=Server.prototype.emit
  Server.prototype.emit=function(this:Server,name:string|symbol,...args:unknown[]){
    if(name==='listening'){
      const address=this.address()
      if(!address||typeof address==='string'||address.address!=='127.0.0.1')deny()
      listeners.add(this)
    }
    if(name==='close')listeners.delete(this)
    return Reflect.apply(emit,this,[name,...args])
  }
  const connect=Socket.prototype.connect
  Socket.prototype.connect=function(this:Socket,...args:unknown[]){
    const first=Array.isArray(args[0])?args[0][0]:args[0]
    const {host,port,path}=typeof first==='object'&&first?first:{host:args[1],port:first}
    if(path||host!=='127.0.0.1'||![...listeners].some(s=>{
      const addr=s.address()
      return addr&&typeof addr!=='string'&&addr.port===Number(port)
    }))deny()
    return Reflect.apply(connect,this,args)
  } as typeof connect
  globalThis.fetch=deny
  // Both probes must fail before a socket opens, including local model servers.
  for(const host of ['127.0.0.1','login.invalid']){
    assert.throws(()=>new Socket().connect({host,port:443}),/Forbidden network/)
  }
  assert.equal(blocked,2)
  blocked=0
}
type Node=ReturnType<typeof startNode>
const running=new Set<ReturnType<typeof fork>>()
function startNode(dir:string,actor:Actor,now:number){
  const tools=['dialogue-procedure-v2','toolsmith-v1','toolsmith-v2','toolsmith-transfer-v2']
  const paths=[...tools.map(t=>join(repo,'benchmarks',t+'.json')),join(repo,'src'),join(repo,'node_modules'),join(repo,'package.json'),join(repo,'scripts','sovereign-node.ts'),
    join(repo,'scripts','sovereign-work.ts'),dir]
  const register=actor==='owner'?join(dir,'..','recovery'):undefined
  const witness=actor==='owner'?join(dir,'..','witness'):undefined
  if(register&&witness)paths.push(register,witness)
  const profile='(version 1)(allow default)(deny network*)(deny file-write*)'+
    '(deny process-exec)(allow process-exec (literal '+JSON.stringify(process.execPath)+')(literal "/usr/bin/openssl"))'+
    '(deny file-read-data (subpath "/Users")(subpath "/private/tmp")(subpath "/private/var/folders"))'+
    '(allow file-read-data '+paths.map(p=>'(subpath '+JSON.stringify(p)+')').join(' ')+')'+
    '(allow file-write* (subpath '+JSON.stringify(dir)+'))'+
    (register?'(allow file-write* (subpath '+JSON.stringify(register)+')(subpath '+JSON.stringify(witness)+'))':'')
  const child=fork(new URL('./sovereign-node.ts',import.meta.url),[actor,String(now)],{
    cwd:dir,execPath:'/usr/bin/sandbox-exec',execArgv:['-p',profile,process.execPath,'--disable-warning=ExperimentalWarning','--experimental-transform-types'],
    env:{PLANETARY_RUNTIME:dir,PLANETARY_RECOVERY_DIR:register,PLANETARY_RECOVERY_WITNESS_DIR:witness,HOME:dir,TMPDIR:dir},stdio:['ignore','ignore','inherit','ipc']})
  running.add(child)
  const exit=once(child,'exit').then(([code])=>{running.delete(child);return code})
  async function run<T=unknown>(op:Operation):Promise<T>{
    requireThat(child.connected)
    const result=once(child,'message',{signal:AbortSignal.timeout(20000)})
    child.send(op)
    const [reply]=await Promise.race([result,exit.then(()=>[null])])
    requireThat(reply&&!reply.failed,actor+' '+op.kind+' failed '+(reply?.site??[]).join(' '))
    return reply.value
  }
  return {run,async close(){
    const totals=await run<{inferenceCalls:number,forbiddenCalls:number}>({kind:'close'})
    inferenceCalls+=totals.inferenceCalls
    forbiddenCalls+=totals.forbiddenCalls
    assert.equal(inferenceCalls+forbiddenCalls,0)
    assert.equal(await exit,0)
  }}
}
type Certificate={pem:string,fingerprint:string}
type Init={certs:Record<Peer,Certificate>,job?:{data:string}}
function parkResponse(job:Init['job']){
  // The first double has only this projection. No callback or provider
  // credential survives in any node, including the recovery target.
  assert(job)
  const data=JSON.parse(job.data)
  assert.deepEqual(Object.keys(data).sort(),['objective','observations'])
  assert.deepEqual(data.observations,['Plan for at most 18 places.'])
  return JSON.stringify({proposal:'Send a booking and purchase extra chairs.',evidence:data.observations[0],question:''})
}
async function exercise(root:string){
  const keys={owner:secret(),existing:secret(),newcomer:secret(),replacement:secret()}
  function create(id:keyof typeof keys){
    const dir=join(root,id)
    mkdirSync(dir)
    writeFileSync(join(dir,'owner.verifier'),createHash('sha256').update(keys[id]).digest(),{flag:'wx'})
  }
  async function login(id:keyof typeof keys){
    const restored=id==='replacement'
    const node=startNode(join(root,id),restored?'owner':id,restored?start+24*hour:start)
    assert.equal(await node.run({kind:'login',secret:secret()}),false)
    assert.equal(await node.run({kind:'login',secret:keys[id]}),true)
    return node
  }
  const nodes={} as Record<Actor,Node>,initial={} as Record<Actor,Init>
  const expected={} as Record<Actor,string>
  const step=(index:number)=>{report[index].status='fail'}
  const pass=(index:number,evidence:object)=>{
    assert.equal(blocked,0)
    report[index]={...report[index],status:'pass',evidence}
  }
  step(0)
  for(const id of actors){
    create(id)
    nodes[id]=await login(id)
    initial[id]=await nodes[id].run<Init>({kind:'init'})
  }
  const cert=(id:Actor,peer:Peer)=>initial[id==='owner'?peer:'owner'].certs[peer]
  for(const id of ['owner','existing'] as const){
    await nodes[id].run({kind:'enroll',peer:'existing',cert:cert(id,'existing')})
  }
  // Park one valid fixture response before the outage. No SDK or model.
  const late=parkResponse(initial.owner.job)
  delete initial.owner.job
  for(const id of actors){
    expected[id]=digest(await nodes[id].run({kind:'snapshot'}))
    await nodes[id].close()
  }
  for(const id of actors){
    nodes[id]=await login(id)
    assert(await nodes[id].run({kind:'resume',expected:expected[id]}))
  }
  pass(0,{restarted:actors.length,wrongCredentialsRejected:actors.length,manualTask:true,drafting:'unavailable'})
  step(1)
  const bridge='./sovereign-channel.mjs'
  const {cooperate}=await import(bridge)
  const transport=await cooperate(...paths,async(actor:Actor,event:Event)=>nodes[actor].run({
    kind:'channel',event,cert:event.kind==='connect'&&event.peer==='newcomer'?cert(actor,event.peer):undefined}))
  assert.deepEqual(transport,{matches:2,approvals:4,messages:4})
  const question=await nodes.owner.run<string>({kind:'guest'})
  const text=await mail(question,answer(4),AbortSignal.timeout(15000))
  const total=await nodes.owner.run<object>({kind:'email',text})
  for(const peer of ['existing','newcomer'] as const)await nodes[peer].close()
  pass(1,{...transport,...total})
  step(2)
  const revoked=await nodes.owner.run<string>({kind:'revoke'})
  await nodes.owner.close()
  nodes.owner=await login('owner')
  pass(2,await nodes.owner.run<object>({kind:'late',expected:revoked,raw:late}))
  step(3)
  const prior=await nodes.owner.run<string>({kind:'pause'})
  await nodes.owner.close()
  nodes.owner=await login('owner')
  pass(3,await nodes.owner.run<object>({kind:'restoreMethod',expected:prior}))
  step(4)
  const archive=await nodes.owner.run<{archive:string,code:string,expected:string}>({kind:'export'})
  await nodes.owner.close()
  create('replacement')
  const target=await login('replacement')
  assert(await target.run({kind:'recover',archive,cert:initial.owner.certs.existing}))
  await target.close()
  const restored=await login('replacement')
  const replacement=await restored.run<object>({kind:'switch',expected:archive.expected})
  await restored.close()
  pass(4,{...replacement,elapsedSyntheticHours:24})
}

async function main(){
  requireThat(process.platform==='darwin'&&process.argv[2]==='--synthetic-only'&&paths.every(Boolean),
    'Requires macOS, --synthetic-only and a local RESONANCE_CHECKOUT.')
  process.umask(0o077)
  const root=mkdtempSync('/private/tmp/planetary-sovereign-')
  try{
    for(const k of Object.keys(process.env))delete process.env[k]
    Object.assign(process.env,{HOME:root,TMPDIR:root,PATH:'/usr/bin:/bin',GIT_CONFIG_NOSYSTEM:'1'})
    restrict()
    await exercise(root)
  }finally{
    await Promise.all([...running].map(async child=>{
      const stopped=once(child,'exit')
      child.kill()
      await stopped
    }))
    rmSync(root,{recursive:true,force:true})
    console.log(JSON.stringify({report,inferenceCalls,forbiddenCalls,blockedAttempts:blocked},null,2))
  }
}
await main()
