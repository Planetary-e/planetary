import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {constants,closeSync,existsSync,fstatSync,mkdirSync,openSync,readFileSync,realpathSync,renameSync,unlinkSync,writeFileSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {firstStore} from '../src/first-store.ts'
import {change,fresh} from '../src/objective/workspace.ts'
import {simulatorSession} from './live-companion.ts'
import {phoneSource,publicSource,revision} from './phone-source.ts'
import {publicCheck} from './phone-check.ts'

const [set,id,mode]=process.argv.slice(2)
assert.match(set,/^\/private\/tmp\/planetary-seven-mobile\.[a-zA-Z0-9]{8}\/set$/)
assert.equal(realpathSync(set),set)
assert.match(id,/^[A-F0-9-]{36}$/)
assert(['--development','--interactive','--projects'].includes(mode))
const exercise=mode==='--development'
const trial=mode==='--projects'
const app='org.planetary.preview.offline'
const hub=mode==='--interactive'&&existsSync(join(set,'created'))
if(hub)assert.equal(readFileSync(join(set,'created'),'utf8'),id)
const sim=(...args:string[])=>execFileSync('/usr/bin/xcrun',['simctl',...(hub?[]:['--set',set]),...args],
  {encoding:'utf8',timeout:15000}).trim()
const directory=realpathSync(join(sim('get_app_container',id,app,'data'),'tmp'))
if(hub)assert(directory.includes('/CoreSimulator/Devices/'+id+'/data/Containers/Data/Application/'))
else assert(directory.startsWith(join(set,id,'data')+'/'))
const path=join(directory,'request.json')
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
const base=publicSource(),copy=phoneSource(base)
const now=Date.now()
const state=await change(fresh(now,true),{kind:'new',goal:'Improve the public Planetary workspace',criterion:''},
  now,new AbortController().signal)
book.saveWorkspace(state)
const controls=exercise?undefined:publicCheck()
const client=await simulatorSession(book,state.selected!,copy.source,controls)
const archive=join(dirname(directory),'Library','Application Support','Planetary','projects-v1.json')
const local=()=>readFileSync(archive,'utf8')
function capture(name:string){
  mkdirSync('macos/dist',{recursive:true})
  sim('io',id,'screenshot','macos/dist/Planetary-'+name+'.png')
}
const commands=['refresh','confirm','addTask','record','checkSource','stopCheck','checkSource','refresh','task','refresh','develop','discard']
const expected=['ready','found','review','review','applied','applied','undone','undone']
let preview=''
let n=0
try{
  sim('launch',id,app,...(exercise?['--development','--exercise']:trial?['--workspace','--seed-phone']:['--workspace']))
  console.log('Planetary simulator connected to disposable Mac node.',revision)
  const deadline=Date.now()+(exercise||trial?65_000:300_000)
  if(trial){
    for(let i=0;i<100&&!existsSync(archive);i++)await wait(100)
    const events=join(directory,'events')
    for(let i=0;i<150&&(!existsSync(events)||!readFileSync(events,'utf8').includes('list'));i++)await wait(100)
    await wait(5000)
    assert.match(local(),/Phone-only note 784/)
    capture('projects')
    writeFileSync(join(directory,'continue-test'),'ready',{flag:'wx',mode:0o600})
  }
  while(client.active()&&Date.now()<deadline){
    await wait(50)
    if(!existsSync(path))continue
    const {id:ticket,packet}=read()
    if(trial)assert.doesNotMatch(JSON.stringify(packet),/Phone-only|Prepare developer outreach|release notes/)
    const result=await client.request(packet).catch(()=>null)
    const reply=join(directory,ticket+'.json')
    writeFileSync(reply+'.part',JSON.stringify(result),{mode:0o600,flag:'wx'})
    renameSync(reply+'.part',reply)
    if(trial){
      console.log(packet.kind,result?.check?.phase)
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
        assert.equal(copy.read(),base)
        break
      }
      continue
    }
    if(!exercise)continue
    const status=result?.development?.status
    console.log(packet.kind,status)
    assert.equal(status,expected[n++])
    assert.equal(copy.read(),status==='applied'?base.replace('New project','Start a project'):base)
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
  if(trial){
    if(n!==commands.length)console.log(readFileSync(join(directory,'events'),'utf8'))
    assert.equal(n,commands.length)
  }
}finally{
  await client.close()
  copy.close()
  book.close()
}
if(trial){
  sim('terminate',id,app)
  const reopened=open()
  try{
    const saved=reopened.workspace()!
    assert.deepEqual(saved.goals[0].completed,['Check syntax'])
    assert.equal(saved.goals[0].documents?.[0].text,'Mac-only note 325')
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
