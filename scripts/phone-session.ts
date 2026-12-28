import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {constants,closeSync,existsSync,fstatSync,mkdirSync,openSync,readFileSync,realpathSync,renameSync,unlinkSync,writeFileSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {firstStore} from '../src/first-store.ts'
import {change,fresh} from '../src/objective/workspace.ts'
import {simulatorSession} from './live-companion.ts'
import {phoneSource,publicSource,revision} from './phone-source.ts'
import {publicCheck} from './phone-check.ts'
import {firstOwner} from './first-owner.ts'

const [set,id,mode]=process.argv.slice(2)
assert.match(set,/^\/private\/tmp\/planetary-seven-mobile\.[a-zA-Z0-9]{8}\/set$/)
assert.equal(realpathSync(set),set)
assert.match(id,/^[A-F0-9-]{36}$/)
assert(['--development','--interactive','--projects','--agent'].includes(mode))
const exercise=mode==='--development'
const agentTrial=mode==='--agent'
const trial=mode==='--projects'||agentTrial
const app='org.planetary.preview.offline'
const hub=mode==='--interactive'&&existsSync(join(set,'created'))
if(hub)assert.equal(readFileSync(join(set,'created'),'utf8'),id)
const sim=(...args:string[])=>execFileSync('/usr/bin/xcrun',['simctl',...(hub?[]:['--set',set]),...args],
  {encoding:'utf8',timeout:15000}).trim()
const directory=realpathSync(join(sim('get_app_container',id,app,'data'),'tmp'))
if(hub)assert(directory.includes('/CoreSimulator/Devices/'+id+'/data/Containers/Data/Application/'))
else assert(directory.startsWith(join(set,id,'data')+'/'))
const path=join(directory,'request.json')
// A public nonce lets the simulator drop an already displayed view promptly.
// It carries no authority. All operations still require the paired channel.
const visible=join(directory,'visible-scope')
function clearView(){
  if(existsSync(visible))unlinkSync(visible)
}
function read(){
  const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK)
  try{
    const stat=fstatSync(fd)
    assert(stat.isFile()&&stat.nlink===1&&stat.size<=3000)
    const {id,packet}=JSON.parse(readFileSync(fd,'utf8'))
    assert.match(id,/^[A-F0-9-]{36}$/)
    unlinkSync(path)
    return {id,packet}
  }finally{closeSync(fd)}
}

const root=join(dirname(set),'test-owner')
mkdirSync(root,{mode:0o700})
process.env.PLANETARY_RUNTIME=root
delete process.env.PLANETARY_RECOVERY_STATION
process.env.PLANETARY_RECOVERY_WITNESS_DIR=join(root,'witnesses')
process.env.PLANETARY_RECOVERY_DIR=join(root,'recovery')
const open=()=>firstStore('first-owner',Date.now,true,true)
const book=open()
const base=publicSource()
const now=Date.now()
const state=await change(fresh(now,true),{kind:'new',goal:'Improve the public Planetary workspace',criterion:''},
  now,new AbortController().signal)
const selected=state.selected!
if(agentTrial)book.saveWorkspace(state)
const fixture=agentTrial?await (await import('../tests/phone-agent-fixture.ts')).phoneFixture(book):undefined
const other='Draft a separate developer invitation'
book.saveWorkspace(exercise?state:await change(state,{kind:'new',goal:other,criterion:''},now,new AbortController().signal))
type Client=Awaited<ReturnType<typeof simulatorSession>>
let client:Client|undefined
let copy:ReturnType<typeof phoneSource>|undefined
let controls:ReturnType<typeof publicCheck>|undefined
const deadline=Date.now()+(exercise||trial?90_000:300_000)
async function attach(store:Parameters<typeof simulatorSession>[0],project:string){
  const snapshot=store.agent?undefined:phoneSource(base)
  const check=exercise||store.agent?undefined:publicCheck()
  try{
    const bridge=agentTrial?undefined:await simulatorSession(store,project,snapshot?.source,check)
    const connection=bridge??await (await import('../tests/phone-native.ts')).nativeSession(store,project,root,directory)
    try{writeFileSync(visible,'ready',{mode:0o600,flag:'wx'})}
    catch(error){await connection.close();throw error}
    copy=snapshot
    controls=check
    client=bridge
    return {active:connection.active,async close(){
      if(agentTrial||client===connection){
        client=undefined
        clearView()
      }
      check?.stop()
      try{await connection.close()}finally{snapshot?.close()}
    }}
  }catch(error){snapshot?.close();throw error}
}
async function startMac(){
  if(exercise){
    const session=await attach(book,selected)
    return {running:session.active,async close(){await session.close();book.close()}}
  }
  book.close()
  // Open the same encrypted owner workspace in the ordinary Mac service.
  // The simulator transport is injected here, never by a web request.
  const owner=await firstOwner(undefined,true,{},undefined,{disableCompanion:true,simulator:{until:deadline,begin:attach}},
    undefined,fixture?.setup??{device:{os:'darwin',arch:'arm64',cpu:'trial',ram:16,free:8,accelerator:'test',local:[]}},true,{daily:true})
  assert(!existsSync(owner.launcher))
  const window=spawn(join(dirname(set),'PlanetaryTrial'),[],{stdio:['pipe','pipe','inherit'],env:{PATH:'/usr/bin:/bin'}})
  const gone=once(window,'exit').catch(()=>undefined)
  let running=true,signals=''
  void gone.then(()=>{running=false})
  window.stdin.on('error',()=>{running=false})
  window.stdout.on('data',data=>{signals+=data})
  window.stdin.write(owner.url+'\n')
  async function expect(event:string){
    for(let i=0;i<200&&running&&!signals.includes(event+'\n');i++)await wait(100)
    assert(running&&signals.includes(event+'\n'),'Mac window did not confirm '+event)
  }
  return {running:()=>running,expect,async end(){
    window.stdin.write('end\n')
    await expect('ended')
  },async close(){
    window.stdin.end()
    await owner.close()
    const stop=setTimeout(()=>window.kill(),2500)
    await gone
    clearTimeout(stop)
  }}
}
const archive=join(dirname(directory),'Library','Application Support','Planetary','projects-v1.json')
const local=()=>readFileSync(archive,'utf8')
function capture(name:string){
  mkdirSync('macos/dist',{recursive:true})
  sim('io',id,'screenshot','macos/dist/Planetary-'+name+'.png')
}
const commands=['refresh','confirm','addTask','record','checkSource','stopCheck','checkSource','refresh','task','refresh','develop','discard']
const expected=['ready','found','review','review','applied','applied','undone','undone']
let preview=''
let phoneBefore=''
let n=0
if(agentTrial)sim('launch',id,app,'--workspace','--seed-phone','--agent-test')
const host=await startMac()
try{
  if(trial){
    await host.expect!('allowed')
    if(!agentTrial)assert(client?.active())
    assert.equal(readFileSync(visible,'utf8'),'ready')
    console.log('Mac owner selected the project and allowed control in WebKit.')
  }
  if(!agentTrial)sim('launch',id,app,...(exercise?['--development','--exercise']:trial?['--workspace','--seed-phone']:['--workspace']))
  console.log('Planetary simulator ready. Public source snapshot',revision)
  if(trial){
    for(let i=0;i<100&&!existsSync(archive);i++)await wait(100)
    const events=join(directory,'events')
    for(let i=0;i<150&&(!existsSync(events)||!readFileSync(events,'utf8').includes('list'));i++)await wait(100)
    await wait(5000)
    assert.match(local(),/Phone-only note 784/)
    phoneBefore=local()
    capture('projects')
    writeFileSync(join(directory,'continue-test'),'ready',{flag:'wx',mode:0o600})
  }
  if(fixture){
    const events=()=>readFileSync(join(directory,'events'),'utf8')
    async function expect(event:string){
      for(let i=0;i<180&&!events().includes(event);i++)await wait(100)
      assert(events().includes(event),events())
      assert.equal(local(),phoneBefore)
      assert(!existsSync(path),'Agent messages must use the native peer connection')
    }
    await expect('follow-up received')
    assert.equal(fixture.calls.length,8)
    assert.match(fixture.calls.slice(4).join(' '),/Try the public guide first/)
    assert.doesNotMatch(fixture.calls.join(' '),/Phone-only|Prepare developer outreach|separate developer invitation/)
    assert(!existsSync(join(directory,'agent-pair')))
    capture('agent')
    await expect('agent stopped')
    await host.end!()
    await expect('scope cleared')
    await expect('revoked read denied')
    assert(!existsSync(visible))
    console.log('Native Swift peer answered twice and stopped. Provider scripted. Scope cleared and revoked read denied.')
  }
  while(!fixture&&host.running()&&Date.now()<deadline){
    await wait(50)
    if(client&&!client.active())clearView()
    if(!existsSync(path))continue
    const {id:ticket,packet}=read()
    if(trial)assert.doesNotMatch(JSON.stringify(packet),/Phone-only|Prepare developer outreach|release notes/)
    const connection=client
    const response=await connection?.request(packet).catch(()=>null)
    const result=connection&&connection===client&&connection.active()&&host.running()&&Date.now()<deadline?response:null
    if(result&&packet.kind==='refresh'){
      assert.match(result.scope,/^[a-f0-9-]{36}$/)
      writeFileSync(visible+'.part',result.scope,{mode:0o600,flag:'wx'})
      renameSync(visible+'.part',visible)
    }
    const reply=join(directory,ticket+'.json')
    writeFileSync(reply+'.part',JSON.stringify(result),{mode:0o600,flag:'wx'})
    renameSync(reply+'.part',reply)
    if(trial){
      assert.doesNotMatch(JSON.stringify(result),new RegExp(other))
      assert.equal(result?.goal,state.goals[0].goal)
      console.log(packet.kind,result?.check?.phase)
      if(packet.kind!==commands[n])console.log(readFileSync(join(directory,'events'),'utf8'))
      assert.equal(packet.kind,commands[n++])
      assert(result?.check)
      assert.doesNotMatch(local(),/Mac-only|Improve the public|Check syntax|revision of the public/)
      if(n===6)assert.equal(result.check.phase,'cancelled')
      if(n===7){
        assert.equal(result.check.phase,'running')
        sim('terminate',id,app)
        assert.equal(controls!.view().phase,'running')
        for(let i=0;i<320&&controls!.view().phase==='running';i++)await wait(100)
        assert.equal(controls!.view().phase,'complete')
        console.log('Finished with phone closed:',controls!.view().message)
        sim('launch',id,app,'--workspace','--return-phone')
      }
      if(n===8){
        assert.equal(result.check.phase,'complete')
        assert.deepEqual(result.journal,['Mac-only note 325'])
        await wait(1400)
        capture('hosted')
      }
      if(n===11){
        assert.equal(result.development.status,'review')
        assert.match(result.development.diff,/Start a project/)
      }
      if(n===commands.length){
        assert.equal(result.tasks[0].done,true)
        assert.equal(result.development.status,'stopped')
        assert.equal(copy!.read(),base)
        const revoked=client!
        const seen=(event:string)=>readFileSync(join(directory,'events'),'utf8').includes(event)
        for(let i=0;i<60&&!seen('discard seen');i++)await wait(100)
        assert(seen('discard seen'))
        await host.end!()
        assert.equal(client,undefined)
        assert(!existsSync(visible))
        await assert.rejects(revoked.request({kind:'refresh'}))
        for(let i=0;i<60&&!seen('scope cleared');i++)await wait(100)
        assert(seen('scope cleared'))
        console.log('Mac saw the completed step, ended control and denied another read. Phone cleared its view.')
        break
      }
      continue
    }
    if(!exercise)continue
    const status=result?.development?.status
    console.log(packet.kind,status)
    assert.equal(status,expected[n++])
    assert.equal(copy!.read(),status==='applied'?base.replace('New project','Start a project'):base)
    if(status==='found')assert.match(result.development.message,/New project/)
    if(status==='review'&&n===3){
      preview=JSON.stringify(result.development)
      await wait(1600)
      mkdirSync('macos/dist',{recursive:true})
      sim('io',id,'screenshot','macos/dist/Planetary-phone-review.png')
      sim('terminate',id,app)
      sim('launch',id,app,'--development','--resume-exercise')
    }
    if(n===4)assert.equal(JSON.stringify(result.development),preview)
    if(n===expected.length)break
  }
  if(exercise)assert.equal(n,expected.length)
  if(agentTrial)assert(!client)
  else if(trial){
    if(n!==commands.length)console.log(readFileSync(join(directory,'events'),'utf8'))
    assert.equal(n,commands.length)
  }
}finally{
  await host.close()
}
if(trial){
  sim('terminate',id,app)
  const reopened=open()
  try{
    const saved=reopened.workspace()!
    assert.equal(saved.selected,selected)
    assert.equal(saved.goals[1].goal,other)
    assert.deepEqual(saved.goals[1].extra,[])
    assert.equal(saved.goals[1].documents,undefined)
    if(agentTrial){
      assert.deepEqual(saved.goals[0].thread?.map(t=>t.message),[state.goals[0].goal,'Add the install steps.'])
      assert.equal(saved.goals[1].thread?.length??0,0)
    }else{
      assert.deepEqual(saved.goals[0].completed,['Check syntax'])
      assert.equal(saved.goals[0].documents?.[0].text,'Mac-only note 325')
    }
    assert.doesNotMatch(JSON.stringify(saved),/Phone-only|Prepare developer outreach|release notes/)
  }finally{reopened.close()}
  sim('launch',id,app,'--offline-phone')
  await wait(4000)
  assert.equal(JSON.parse(local()).projects[0].tasks[0].done,true)
  assert.doesNotMatch(local(),/Mac-only|Improve the public|Check syntax/)
  assert(!existsSync(path))
  capture('offline')
  console.log('Phone projects reopened and changed with the Mac session shut down. Separate stores verified.')
}
if(exercise){
  const reopened=open()
  try{
    const documents=reopened.workspace()?.goals[0].documents
    assert.equal(documents?.length,2)
    assert.match(documents![0].text,/^\+.*Start a project/m)
    assert.match(documents![1].text,/^-.*Start a project/m)
    console.log('The original source was restored. Both patches survived encrypted project reopen.')
  }finally{reopened.close()}
}
