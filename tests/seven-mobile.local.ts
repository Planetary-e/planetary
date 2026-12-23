import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { mobileReview } from '../src/mobile-review.ts'
import { change, fresh, type Workspace } from '../src/objective/workspace.ts'
import { firstStore } from '../src/first-store.ts'

test('Swift companion · private project commands across the real owner contract',
  {skip:process.platform!=='darwin',timeout:120_000},async t=>{
  const root=mkdtempSync(join(tmpdir(),'planetary-swift-review-'))
  const executable=join(root,'exercise')
  const previous=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=join(root,'owner')
  t.after(()=>{
    if(previous===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=previous
    rmSync(root,{recursive:true,force:true})
  })
  const simulator=process.env.PLANETARY_SIM_TEST_SET
  const id=process.env.PLANETARY_SIM_TEST_ID
  if(simulator||id){
    assert.match(simulator??'',/^\/private\/tmp\/planetary-seven-mobile\.[a-zA-Z0-9]{8}\/set$/)
    assert.match(id??'',/^[A-F0-9-]{36}$/)
  }
  const compile=simulator?['--sdk','iphonesimulator','swiftc','-target',
    (process.arch==='arm64'?'arm64':'x86_64')+'-apple-ios17.0-simulator']:['swiftc']
  execFileSync('xcrun',[...compile,'-swift-version','6','-module-cache-path',join(root,'cache'),
    'ios/Companion.swift','tests/seven-mobile-driver.swift','-o',executable],{timeout:90_000})
  const now=10_000_000,signal=new AbortController().signal
  const other=await change(fresh(now),{kind:'new',goal:'Unrelated objective',criterion:''},now,signal)
  const state=await change(other,{kind:'new',goal:'Plan a bilingual workshop',criterion:''},now,signal)
  const seed=await change(state,{kind:'addNote',text:'Private source reference LZ339'},now,signal)
  function exercise(){
    const child=simulator&&id?spawn('xcrun',['simctl','--set',simulator,'spawn',id,executable],
      {signal:t.signal,env:{PATH:'/usr/bin:/bin',HOME:process.env.HOME}}):spawn(executable,[],{env:{},signal:t.signal})
    const done=once(child,'exit')
    const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]()
    t.after(async()=>{child.stdin.end();await done})
    return async (command:unknown):Promise<string>=>{
      child.stdin.write((typeof command==='string'?command:JSON.stringify(command))+'\n')
      const answer=await lines.next()
      assert(!answer.done)
      return answer.value
    }
  }
  await t.test('confirm, add, complete, undo, deny stale edits, revoke and recover encrypted state',async()=>{
    const send=exercise()
    const book=firstStore('swift-demo',()=>now)
    try{
      book.saveWorkspace(seed)
      const session=mobileReview(book,state.selected!,()=>true,()=>now,()=>0)
      const request=async (action:string)=>JSON.parse(await send(action))
      assert.equal(await send(await session.handle(await request('read'),signal)),'accepted')
      await assert.rejects(session.handle(await request('hold'),signal))
      assert.equal(book.workspace()!.goals[1].criterion,'')
      for(const action of ['read','confirm','add','toggle','toggle']){
        const packet=await request(action)
        const view=await session.handle(packet,signal)
        assert(!/LZ339|Unrelated objective/.test(JSON.stringify(view)))
        assert.equal(await send(view),'accepted')
        if(action==='toggle')assert.equal(view.tasks[0].done,packet.done)
      }
      const edited=book.workspace()!
      edited.goals[1].criterion='Recheck the venue on Tuesday'
      book.saveWorkspace(edited)
      const stale=await request('toggle')
      await assert.rejects(session.handle(stale,signal))
      assert.equal(await send('toggle'),'blocked')
      assert.equal(await send(await session.handle(await request('read'),signal)),'accepted')
      session.stop()
      await assert.rejects(session.handle(await request('toggle'),signal))
    }finally{book.close()}
    const reopened=firstStore('swift-demo',()=>now)
    try{
      const data=reopened.workspace()!
      assert.equal(data.goals[1].criterion,'Recheck the venue on Tuesday')
      assert.deepEqual(data.goals[1].extra,['Review the entrance with Zoë'])
      assert.deepEqual(data.goals[1].completed,[])
      assert.equal(data.spent,undefined)
    }finally{reopened.close()}
  })
  const fixture=mobileReview({workspace:()=>seed,saveWorkspace:(_s:Workspace)=>assert.fail()},
    state.selected!,()=>true,()=>now,()=>0)
  const read=()=>fixture.handle({kind:'refresh'},signal)
  await t.test('late or repeated replies, unknown fields, invalid shapes and expired views fail closed',async()=>{
    const send=exercise()
    assert.equal(await send('confirm'),'blocked')
    for(const bad of [{scope:'invalid'},{scope:undefined},{authority:true},{goal:'A\u202Etrap'},{revision:'missing'},{editable:1},{expires:now},
      {expires:now+60_001},{tasks:[{text:'One',done:true,hidden:'field'}]}]){
      await send('read')
      assert.equal(await send({...await read(),...bad}),'blocked')
      assert.equal(await send('confirm'),'blocked')
    }
    await send('read')
    await send('lock')
    assert.equal(await send(await read()),'blocked')
    await send('read')
    const view=await read()
    assert.equal(await send(view),'accepted')
    await send('read')
    assert.equal(await send(await read()),'accepted')
    await send('lock')
    await send('read')
    assert.equal(await send(view),'blocked')
    await send('read')
    assert.equal(await send({...await read(),goal:'A different project'}),'blocked')
    // A replacement session can have exactly the same title and content.
    const other=mobileReview({workspace:()=>seed,saveWorkspace:()=>assert.fail()},
      state.selected!,()=>true,()=>now,()=>0)
    await send('lock')
    await send('read')
    assert.equal(await send(await other.handle({kind:'refresh'},signal)),'blocked')
    assert.equal(await send('confirm'),'blocked')
    await send('read')
    assert.equal(await send(await read()),'accepted')
  })
  await t.test('background lock, monotonic expiry and clock rollback consume approval',async()=>{
    for(const mode of ['lock','tick','rewind']){
      const send=exercise()
      await send('read')
      assert.equal(await send(await read()),'accepted')
      await send(mode)
      assert.equal(await send('confirm'),'blocked')
    }
  })
})
