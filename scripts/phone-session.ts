import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {constants,closeSync,existsSync,fstatSync,mkdirSync,openSync,readFileSync,realpathSync,renameSync,unlinkSync,writeFileSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {firstStore} from '../src/first-store.ts'
import {change,fresh} from '../src/objective/workspace.ts'
import {simulatorSession} from './live-companion.ts'
import {phoneSource,publicSource,revision} from './phone-source.ts'

const [set,id,mode]=process.argv.slice(2)
assert.match(set,/^\/private\/tmp\/planetary-seven-mobile\.[a-zA-Z0-9]{8}\/set$/)
assert.equal(realpathSync(set),set)
assert.match(id,/^[A-F0-9-]{36}$/)
assert(['--development','--interactive'].includes(mode))
const exercise=mode==='--development'
const app='org.planetary.preview.offline'
const sim=(...args:string[])=>execFileSync('/usr/bin/xcrun',['simctl','--set',set,...args],
  {encoding:'utf8',timeout:15000}).trim()
const directory=realpathSync(join(sim('get_app_container',id,app,'data'),'tmp'))
assert(directory.startsWith(join(set,id,'data')+'/'))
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
const client=await simulatorSession(book,state.selected!,copy.source)
const expected=['ready','found','review','review','applied','applied','undone','undone']
let preview=''
let n=0
try{
  sim('launch',id,app,'--development',...(exercise?['--exercise']:[]))
  console.log('Planetary simulator connected to disposable Mac node.',revision)
  const deadline=Date.now()+(exercise?45_000:300_000)
  while(client.active()&&Date.now()<deadline){
    await wait(50)
    if(!existsSync(path))continue
    const {id:ticket,packet}=read()
    const result=await client.request(packet).catch(()=>null)
    const reply=join(directory,ticket+'.json')
    writeFileSync(reply+'.part',JSON.stringify(result),{mode:0o600,flag:'wx'})
    renameSync(reply+'.part',reply)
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
}finally{
  await client.close()
  copy.close()
  book.close()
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
