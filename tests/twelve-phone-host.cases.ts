import assert from 'node:assert/strict'
import {mkdtempSync,realpathSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import test from 'node:test'
import {firstOwner} from '../scripts/first-owner.ts'
import type {Options} from '../scripts/owner-connections.ts'
import {change} from '../src/objective/workspace.ts'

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
  const launch=async(simulator?:Options['simulator'])=>{
    const app=await firstOwner(undefined,true,{},undefined,{disableCompanion:true,simulator},undefined,{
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
  for(const bad of [{project:first},{approved:false},{via:'companion'},{via:'contributor'},{path:'other'}]){
    await send('connections',{...connect,...bad},403)
  }
  await send('assist',{kind:'assist',request:{op:'login'}},403)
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
})
