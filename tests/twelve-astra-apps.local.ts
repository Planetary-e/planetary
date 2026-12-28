// No provider connection. Use a detached local process with the unmodified
// Astra program and wait for an actual scheduled minute after the parent exits.
import test from 'node:test'
import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {setTimeout as wait} from 'node:timers/promises'

test('EXP-174 · queue counts down after its launcher exits and leaves a pending entry untouched',{timeout:95000},async t=>{
  const script="import {launchApp} from './src/tools/application-launch.ts';import {replayApp} from './tests/astra-applications.ts';"+
    "process.stdout.write(await launchApp((await replayApp(0)).program.code,true,81000,()=>true))"
  const {stdout}=await promisify(execFile)(process.execPath,['--experimental-transform-types','--input-type=module','-e',script],
    {env:{},timeout:12000})
  const {origin,hash}=new URL(stdout)
  const send=(route:string,data:object={})=>fetch(origin+'/'+route,{method:'POST',headers:{'content-type':'application/json',
    authorization:'Bearer '+hash.slice(1)},body:JSON.stringify(data),signal:AbortSignal.timeout(6000)})
  t.after(async()=>{await send('stop').catch(()=>{})})
  const view=async()=>await (await send('view')).json()
  async function act(action:string,values:object={}){
    const revision=(await view()).revision
    const response=await send('act',{action,values:JSON.stringify(values),revision})
    assert.equal(response.status,200)
    return response.json()
  }
  await act('preview',{issue:'DROP-78',minutes:1})
  assert.doesNotMatch((await act('discard')).text,/DROP-78/)
  await act('preview',{issue:'CHECK-45',minutes:1})
  const saved=await act('confirm')
  assert.match(saved.text,/UPCOMING \(1\)\s+• CHECK-45 · 1 min/)
  assert.equal(saved.ticks,0)
  await act('preview',{issue:'HOLD-06',minutes:7})
  let after=await view()
  for(let i=0;i<70&&!after.ticks;i++){
    await wait(1000)
    after=await view()
  }
  assert.equal(after.ticks,1)
  assert.match(after.text,/DUE NOW \(1\)\s+• CHECK-45/)
  assert.match(after.text,/HOLD-06 · 7 min remaining/)
  assert.doesNotMatch(after.text,/DROP-78/)
  await act('discard')
  assert.match((await act('complete',{issue:'check-45'})).text,/DUE NOW \(0\)/)
  assert.equal((await send('stop')).status,204)
  await assert.rejects(view)
})
