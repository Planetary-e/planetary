import assert from 'node:assert/strict'
import {mkdtempSync,realpathSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import test from 'node:test'
import {firstOwner} from '../scripts/first-owner.ts'
import type {Options} from '../scripts/owner-connections.ts'
import {change} from '../src/objective/workspace.ts'
import {firstStore} from '../src/first-store.ts'
import {simulatorSession} from '../scripts/live-companion.ts'
import {phoneFixture} from './phone-agent-fixture.ts'
import {setTimeout as wait} from 'node:timers/promises'
import type {Setup} from '../src/eight/assistant.ts'

test('Phone control requires a launcher, exact Mac selection and a current owner grant',async t=>{
  const before={...process.env}
  const dir=realpathSync(mkdtempSync(join(tmpdir(),'planetary-trial-test-')))
  let stop=async()=>{}
  t.after(async()=>{
    await stop()
    process.env=before
    rmSync(dir,{recursive:true,force:true})
  })
  process.env.PLANETARY_RUNTIME=join(dir,'node')
  process.env.PLANETARY_RECOVERY_DIR=join(dir,'recovery')
  process.env.PLANETARY_RECOVERY_WITNESS_DIR=join(dir,'witness')
  delete process.env.PLANETARY_RECOVERY_STATION
  const launch=async(simulator?:Options['simulator'],setup?:Setup)=>{
    const app=await firstOwner(undefined,true,{},undefined,{disableCompanion:true,simulator},undefined,setup??{
      device:{os:'darwin',arch:'arm64',cpu:'fixture',ram:16,free:8,accelerator:'test',local:[]}
    },true,{daily:true})
    stop=app.close
    const url=new URL(app.url)
    const headers={authorization:'Bearer '+url.hash.slice(1),origin:url.origin,'content-type':'application/json'}
    const read=async()=>await (await fetch(url.origin+'/api/objectives',{headers})).json()
    async function send(api:string,command:object,status=200,at?:string){
      const state=await read()
      const response=await fetch(url.origin+'/api/'+api,{headers,method:'POST',
        body:JSON.stringify({command,expires:state.view.expires??null,revision:at??state.revision})})
      assert.equal(response.status,status)
      return response.json()
    }
    return {read,send}
  }
  const regular=await launch()
  const create=(goal:string)=>({kind:'new',goal,criterion:''})
  const first=(await regular.send('objectives',create('Review the public repository'))).view.current.id
  const second=(await regular.send('objectives',create('Review the public invitation'))).view.current.id
  const connect={kind:'connect',via:'simulator',approved:true,project:second}
  await regular.send('connections',connect,403)
  await stop()
  let closed=0,opened=0
  let update:()=>Promise<void>
  const trial={until:Date.now()+60000,begin:async(book,project)=>{
    assert.equal(project,second)
    opened++
    update=async()=>book.saveWorkspace(await change(book.workspace()!,{kind:'addTask',text:'Read the proposal'},
      Date.now(),new AbortController().signal))
    return {active:()=>true,close:async()=>{closed++}}
  }} satisfies NonNullable<Options['simulator']>
  const {read,send}=await launch(trial)
  await send('connections',{...connect,via:'macAgent',chatGPT:true},403)
  for(const bad of [{project:first},{approved:false},{via:'companion'},{via:'contributor'},{path:'other'}]){
    await send('connections',{...connect,...bad},403)
  }
  await send('assist',{kind:'assist',request:{op:'login'}},403)
  await send('assist',{kind:'assist',request:{op:'models'}},403)
  await send('public-brief',{op:'check'},403)
  assert.equal(opened,0)
  const allowed=await send('connections',connect)
  assert.equal(allowed.connections.mode,'companion')
  const revoke={kind:'disconnect',project:second,grant:allowed.connections.grant}
  await update!()
  assert.notEqual((await read()).revision,allowed.revision)
  await send('connections',revoke,200,allowed.revision)
  assert.equal(closed,1)
  const stale=update!
  await assert.rejects(stale())
  await send('connections',connect)
  await assert.rejects(stale())
  await send('connections',revoke,403)
  assert.equal((await read()).connections.mode,'companion')
  await send('objectives',{kind:'open',id:first})
  assert.equal(closed,2)
  assert.equal((await read()).connections.mode,'off')
  await send('objectives',{kind:'open',id:second})
  trial.until=Date.now()-1
  await send('connections',connect,403)
  assert.equal(opened,2)
  await stop()
  const open=()=>firstStore('first-owner',Date.now,true,true)
  const book=open()
  const {setup,calls}=await phoneFixture(book)
  book.close()
  let link:Awaited<ReturnType<typeof simulatorSession>>|undefined
  const agentTrial={until:Date.now()+60000,begin:async(book,project)=>{
    assert(book.agent)
    link=await simulatorSession(book,project)
    return link
  }} satisfies NonNullable<Options['simulator']>
  const grant={...connect,via:'macAgent',chatGPT:true}
  const warm=setup.chat!.status
  let catalog:string[]=[],profile='other'
  setup.chat!.status=()=>({...warm(),models:catalog,profile})
  setup.chat!.discover=async()=>catalog=['mock']
  const mac=await launch(agentTrial,setup)
  await mac.send('connections',grant,403)
  const check={kind:'assist',request:{op:'models'}}
  await mac.send('assist',check)
  await mac.send('connections',grant,403)
  profile='a'
  catalog=[]
  await mac.send('connections',grant,403)
  assert.equal((await mac.send('assist',check)).connections.agentReady,true)
  await mac.send('connections',{...grant,chatGPT:false},403)
  await mac.send('connections',{...grant,project:first},403)
  const scope=await mac.send('connections',grant)
  assert(link)
  const client=link
  const refresh=()=>client.request({kind:'refresh'})
  let row=await refresh()
  assert.equal(row.agent.phase,'ready')
  await mac.send('assist',check,403)
  assert.equal(calls.length,0)
  const ask=(text:string)=>client.request({kind:'ask',text,approved:true,revision:row.revision})
  for(const message of [row.goal,'Add the install steps.']){
    row=await ask(message)
    assert.equal(row.agent.phase,'working')
    for(let i=0;i<60&&row.agent.phase==='working';i++){await wait(30);row=await refresh()}
    assert.equal(row.agent.phase,'complete')
    assert.match(row.agent.answer,/guide/)
    assert.equal(row.agent.message,message)
    assert.doesNotMatch(JSON.stringify(row),/Review the public repository|profile|credential/)
  }
  assert.equal(calls.length,4)
  assert.match(calls.slice(2).join(' '),/Try the public guide first/)
  assert.doesNotMatch(calls.join(' '),/Review the public repository/)
  row=await ask('Stop this one.')
  row=await client.request({kind:'stopAgent',revision:row.revision,approved:true})
  assert.equal(row.agent.phase,'stopped')
  await mac.send('connections',{...revoke,grant:scope.connections.grant})
  await assert.rejects(refresh())
  // The fake service ignores cancellation and can complete late. Neither
  // stopping nor revoking may append that answer or launch another role.
  await wait(2650)
  const again=await mac.send('connections',grant)
  const secondLink=link
  const ready=await secondLink.request({kind:'refresh'})
  const beforeRevoke=calls.length
  await secondLink.request({kind:'ask',text:'Revoke during generation.',approved:true,revision:ready.revision})
  for(let i=0;i<50&&calls.length===beforeRevoke;i++)await wait(20)
  assert.equal(calls.length,beforeRevoke+1)
  await mac.send('connections',{...revoke,grant:again.connections.grant})
  await wait(2650)
  assert.equal(calls.length,beforeRevoke+1)
  await assert.rejects(secondLink.request({kind:'refresh'}))
  const changed=await mac.send('connections',grant)
  const last=await link.request({kind:'refresh'})
  profile='other'
  await assert.rejects(link.request({kind:'ask',text:'Wrong profile.',approved:true,revision:last.revision}))
  profile='a'
  await assert.rejects(link.request({kind:'refresh'}))
  assert.equal(calls.length,beforeRevoke+1)
  await mac.send('connections',{...revoke,grant:changed.connections.grant})
  await stop()
  const saved=open()
  try{
    const goals=saved.workspace()!.goals
    assert.equal(goals.find(g=>g.id===second)?.thread?.length,2)
    assert.equal(goals.find(g=>g.id===first)?.thread?.length??0,0)
  }finally{saved.close()}
})
