import test from 'node:test'
import assert from 'node:assert/strict'
import {mobileReview} from '../src/mobile-review.ts'
import {change,fresh,type Workspace} from '../src/objective/workspace.ts'
import {phoneSource} from '../scripts/phone-source.ts'

const body='export function App(){\n  return <div>\n    <button>Review work</button>\n    <span>Next</span>\n    <button>Next</button>\n  </div>\n}\n'
const request={kind:'develop',text:'Change “Review work” to “See changes”'}
async function scenario(t:import('node:test').TestContext,enabled=true){
  let now=Date.now(),active=true,fail=false
  const signal=new AbortController().signal
  let state=await change(fresh(now,true),{kind:'new',goal:'Improve the public workspace',criterion:''},now,signal)
  const copy=phoneSource(body)
  t.after(copy.close)
  const book={workspace:()=>structuredClone(state),saveWorkspace:(s:Workspace)=>{assert(!fail);state=s}}
  const api=mobileReview(book,state.selected!,()=>active,()=>now,()=>now,enabled?copy.source:undefined)
  const refresh=()=>api.handle({kind:'refresh'},signal)
  const cmd=(revision:string,command:object)=>api.handle({revision,approved:true,...command},signal)
  const preview=async()=>cmd((await refresh()).revision,request)
  return {copy,refresh,cmd,preview,docs:()=>state.goals[0].documents,
    revoke:()=>{active=false},expire:()=>{now+=60_001},fail:()=>{fail=true},edit:()=>{state.goals[0].criterion='Different goal'}}
}

test('Companion · revise and approve the displayed source once, inspect and undo',async t=>{
  const {copy,cmd,preview,docs}=await scenario(t)
  const first=await preview()
  assert.match(first.development!.diff,/^\+.*See changes/m)
  const revised=await cmd(first.revision,{kind:'develop',text:'Replace "Review work" with "Follow work"'})
  assert.equal(copy.read(),body)
  const done=await cmd(revised.revision,{kind:'apply'})
  assert.equal(copy.read(),body.replace('Review work','Follow work'))
  assert.match(docs()![0].text,/^\+.*Follow work/m)
  assert.equal(done.development?.status,'applied')
  const undone=await cmd(done.revision,{kind:'undo'})
  assert.equal(undone.development?.status,'undone')
  assert.equal(copy.read(),body)
  assert.equal(docs()?.length,2)
  await assert.rejects(cmd(done.revision,{kind:'undo'}))
})

test('Companion · reject ambiguous or executable edits, unknown commands and unreviewed payloads',async t=>{
  const {copy,cmd,refresh,preview}=await scenario(t)
  for(const text of ['Change "Next" to "Back"','Change "Review work" to "{sideEffect()}"',
    'Change "Review work" to "<script>"','Run a build','Replace "missing" with "another"']){
    const result=await cmd((await refresh()).revision,{kind:'develop',text})
    assert.equal(result.development?.status,'clarify')
    await assert.rejects(cmd(result.revision,{kind:'apply'}))
  }
  await assert.rejects(cmd((await preview()).revision,{kind:'apply',diff:'untrusted'}))
  const stopped=await cmd((await preview()).revision,{kind:'discard'})
  await assert.rejects(cmd(stopped.revision,{kind:'apply'}))
  assert.equal(copy.read(),body)
})

test('Companion · resumed review requires a fresh approval for the exact proposed change',async t=>{
  const {copy,cmd,refresh,preview}=await scenario(t)
  const found=await cmd((await refresh()).revision,{kind:'develop',text:'Find “work”'})
  assert.match(found.development!.message,/Review work/)
  const first=await preview()
  const reopened=await refresh()
  assert.deepEqual(reopened.development,first.development)
  assert.notEqual(first.revision,reopened.revision)
  await assert.rejects(cmd(first.revision,{kind:'apply'}))
  const current=await refresh()
  copy.source.preview('Change "Review work" to "Substituted"')
  await assert.rejects(cmd(current.revision,{kind:'apply'}))
  assert.equal(copy.read(),body)
})

test('Companion · no source access by default, on cancellation, stale view, failure or revocation',async t=>{
  const normal=await scenario(t,false)
  assert.equal((await normal.refresh()).development,undefined)
  await assert.rejects(normal.preview())
  for(const block of ['revoke','edit','expire','fail'] as const){
    const fixture=await scenario(t)
    const preview=await fixture.preview()
    fixture[block]()
    await assert.rejects(fixture.cmd(preview.revision,{kind:'apply'}))
    assert.equal(fixture.copy.read(),body)
    assert.equal(fixture.docs()?.length??0,0)
    if(block==='edit')assert.equal((await fixture.refresh()).development?.status,'stopped')
  }
})
