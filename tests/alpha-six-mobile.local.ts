import test from 'node:test'
import assert from 'node:assert/strict'
import { companion,mobilePage } from '../scripts/alpha-six-mobile.ts'
import { change,fresh } from '../src/objective/workspace.ts'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempSync, rmSync } from 'node:fs'
import { firstStore } from '../src/first-store.ts'
import { loadIdentity, prepareDemo, unpin } from '../src/identity.ts'
import { postPeer } from '../src/peer-tls.ts'
import { listenMobile, mobileReview } from '../src/mobile-review.ts'
const goal='Organize a repair workshop with an accessible entrance.'

async function scenario(){
  let now=Date.now(),tick=0,active=true
  const signal=new AbortController().signal
  let state=await change(fresh(now),{kind:'new',goal:'Book the room',criterion:''},now,signal)
  const book={workspace:()=>structuredClone(state),saveWorkspace:(next:typeof state)=>{state=next}}
  const session=mobileReview(book,state.selected!,()=>active,()=>now,()=>tick)
  const send=(packet:object)=>session.handle(packet,signal)
  const approve=async()=>({kind:'confirm',approved:true,criterion:'Step-free entrance',
    revision:(await send({kind:'refresh'})).revision})
  return {book,session,send,approve,advance:(ms:number)=>now+=ms,wait:(ms:number)=>tick+=ms,disable:()=>active=false}
}

test('Companion · single-use, selective projection, scope and conflict with another edit',async()=>{
  const {book,approve,send}=await scenario()
  const original=book.workspace()
  const old=await approve()
  await approve()
  await assert.rejects(send(old))
  for(const injection of [
    {kind:'erase'}, {kind:'invite',message:'Hi'}, {kind:'forgetNote'}, {approved:false},
    {kind:'task',at:1,done:true}, {kind:'lookup'}, {kind:'open',id:'other'}, {approved:true,cost:20}
  ])await assert.rejects(send({...await approve(),...injection}))
  await assert.rejects(send({...await approve(),criterion:'Stop this project. No outreach.'}))
  assert.deepEqual(book.workspace(),original)
  const packet=await approve()
  const view=await send(packet)
  assert.deepEqual(Object.keys(view).sort(),['criterion','editable','expires','goal','revision','scope','tasks'])
  await assert.rejects(send(packet))
  const stale=await approve()
  const changed=book.workspace()
  changed.goals[0].criterion='Revised by owner'
  book.saveWorkspace(changed)
  await assert.rejects(send(stale))
  assert.equal(book.workspace().goals[0].criterion,'Revised by owner')
  const switched=await approve()
  book.saveWorkspace(await change(book.workspace(),{kind:'new',goal:'Private',criterion:''},Date.now(),new AbortController().signal))
  await assert.rejects(send(switched))
  await assert.rejects(approve())
})

test('Companion · wall and monotonic deadlines, cancellation, rollback and revocation interrupt approval',async()=>{
  for(const mode of ['wall','monotonic','rollback','device','stop','abort']){
    const s=await scenario()
    const grant=await s.approve()
    const controller=new AbortController()
    const pending=s.session.handle(grant,controller.signal)
    if(mode==='wall')s.advance(60_000)
    if(mode==='monotonic')s.wait(60_000)
    if(mode==='rollback')s.advance(-1)
    if(mode==='device')s.disable()
    if(mode==='stop')s.session.stop()
    if(mode==='abort')controller.abort()
    await assert.rejects(pending)
    assert.equal(s.book.workspace().goals[0].criterion,'')
    if(mode==='wall'||mode==='monotonic'||mode==='abort'){
      await s.approve()
      if(mode==='wall')s.advance(240_000)
      else s.wait(300_000)
    }
    await assert.rejects(s.approve())
  }
})

test('Companion · mismatched code cannot open the project or retry enrollment',async t=>{
  const client=await companion()
  t.after(client.revoke)
  await assert.rejects(client.request({kind:'refresh'}))
  await assert.rejects(client.approve('000000'))
  await assert.rejects(client.approve(client.code))
  await assert.rejects(client.request({kind:'refresh'}))
})

test('Companion · separate owner process, pinned transport, mobile review, reconnection, undo and revocation',async()=>{
  const client=await companion()
  try{
    const ui=await mobilePage(client,true)
    try{
      const page=ui.page
      page.setDefaultTimeout(7500)
      const button=(name:string|RegExp)=>page.getByRole('button',{name})
      await page.getByText(client.code,{exact:true}).waitFor()
      assert(!await page.getByText(goal).count())
      await button('Open project').click()
      await page.getByText(/No current view/).waitFor()
      await client.approve(client.code)
      await button('Open project').click()
      await page.getByText(goal,{exact:true}).waitFor()
      await page.getByLabel('What would count as success?').fill('A wheelchair-accessible venue')
      await button('Confirm success criterion').click()
      const mark=button(/Mark done/)
      await mark.waitFor()
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true)
      await mark.click()
      await button(/Undo/).waitFor()
      await page.getByLabel('Add a personal task').fill('Ask about quiet space')
      await button('Add task').click()
      await button(/Mark done.*quiet space/).waitFor()
      const before=await client.request({kind:'refresh'})
      await page.evaluate(()=>window.dispatchEvent(new Event('offline')))
      await assert.rejects(client.request({kind:'task',revision:before.revision,text:'Ask about quiet space',done:true,approved:true}))
      assert(!await page.getByText(goal).count())
      await button('Open project').click()
      await button(/Undo/).click()
      await button(/Mark done.*step-free/).waitFor()
      assert.deepEqual(await page.context().storageState(),{cookies:[],origins:[]})
      assert(!JSON.stringify(await page.content()).includes('unrelated route'))
      const view=await client.request({kind:'refresh'}) as {revision:string,criterion:string,tasks:{done:boolean}[]}
      assert.equal(view.criterion,'A wheelchair-accessible venue')
      assert.deepEqual(view.tasks.map(t=>t.done),[false,false])
      // A newer review invalidates the displayed approval.
      await button(/Mark done.*step-free/).click()
      await page.getByText(/No current view/).waitFor()
      await button('Open project').click()
      await button(/Mark done.*step-free/).waitFor()
      await client.revoke()
      await button(/Mark done.*step-free/).click()
      await page.getByText(/No current view/).waitFor()
      await assert.rejects(client.request({kind:'refresh'}))
    }finally{await ui.close()}
  }finally{await client.revoke()}
})
test('Companion · device mismatch, replay, independent pin removal and encrypted owner restart',async()=>{
  const root=mkdtempSync(join(tmpdir(),'planetary-mobile-auth-'))
  const previous=process.env.PLANETARY_RUNTIME
  try{
    process.env.PLANETARY_RUNTIME=join(root,'other')
    prepareDemo()
    const other=loadIdentity('a')!
    process.env.PLANETARY_RUNTIME=join(root,'ready')
    prepareDemo()
    const device=loadIdentity('a')!, node=loadIdentity('b')!
    const now=Date.now()
    const original=await change(fresh(now),{kind:'new',goal,criterion:''},now,new AbortController().signal)
    const book=firstStore('mobile-fiction')
    book.saveWorkspace(original)
    const server=await listenMobile(book,original.selected!,node)
    const read={kind:'refresh'}
    const send=(packet:object)=>postPeer(server.port,device,packet)
    try{
      await assert.rejects(postPeer(server.port,undefined,read))
      await assert.rejects(postPeer(server.port,other,read))
      const {revision}=await send(read) as {revision:string}
      const confirm={kind:'confirm',criterion:'A working lift',approved:true,revision}
      await send(confirm)
      await assert.rejects(send(confirm))
      const freshView=await send(read) as {revision:string}
      unpin('b')
      await assert.rejects(send({...confirm,revision:freshView.revision,criterion:'Stale update'}))
    }finally{server.close();book.close()}
    const reopened=firstStore('mobile-fiction')
    try{
      assert.equal(reopened.workspace()!.goals[0].criterion,'A working lift')
      assert.equal(reopened.workspace()!.spent,undefined)
    }finally{reopened.close()}
  }finally{
    if(previous===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=previous
    rmSync(root,{recursive:true,force:true})
  }
})
