import { test } from 'node:test'
import assert from 'node:assert/strict'
import { consultation,type Choice,type Side } from '../src/objective/consultation.ts'
import { countQuestion } from '../src/objective/contract.ts'
import { change,display,fresh } from '../src/objective/workspace.ts'
import { goal,criterion,question,partial,response,offer,blocked,clarification,counter,technician,feasible } from './eight-dialogue-fixture.ts'

const ask={kind:'ask',question,approved:true} as const
const invitation={...ask,allowClarification:true} as const
const reply={kind:'answer',approved:true,answer:offer} as const
const review={kind:'review',approved:true} as const
const start=Date.UTC(2026,11,20,12)
async function setup(deliver:(packet:object)=>Promise<unknown>=async p=>structuredClone(p)){
  let now=start
  const frames:{side:Side,packet:object,until?:number}[]=[]
  const state=await change(fresh(start),{kind:'new',goal,criterion},start,new AbortController().signal)
  const ctx={revision:'project-one',view:display(state,start)}
  ctx.view.expires=start+85000
  const session=consultation(async run=>run({until:start+90000,close(){},async send(side,packet,until){
    frames.push({side,packet,until})
    return deliver(packet)
  }}),()=>now)
  const read=(side:Side='owner')=>session.view(side,side==='owner'?ctx:undefined)
  const act=(side:Side,cmd:Choice,revision=read(side).revision)=>
    session.act(side,revision,cmd,side==='owner'?ctx:undefined)
  for(const side of ['owner','peer'] as const)await act(side,{kind:'allow',approved:true})
  return {session,read,act,frames,ctx,advance:(elapsed:number)=>now=start+elapsed}
}

test('Marine pilot · matched single-turn control, opt-in and one negotiated answer',async()=>{
  const guest='I have 20 minutes on Friday.'
  for(const source of ['device','server','chatgpt'] as const)for(const extended of [false,true]){
    const write=await technician(source)
    const {act,read,session,frames,ctx}=await setup()
    const before=structuredClone(ctx)
    await act('owner',extended?invitation:ask)
    if(extended){
      await act('peer',clarification)
      assert.equal(read().clarification,partial)
      assert.equal(read().answer,undefined)
      await assert.rejects(act('owner',review))
      await act('owner',counter)
    }
    await assert.rejects(act('peer',clarification))
    const answer=await write(read('peer').response)
    await act('peer',{...reply,answer})
    await assert.rejects(act('owner',counter))
    await act('owner',review)
    assert.equal(read().answer,extended?offer:blocked)
    assert.deepEqual(feasible(answer,guest),extended?['Friday 15 minutes']:[])
    assert.deepEqual(frames.map(f=>f.side),extended?['owner','peer','owner','peer']:['owner','peer'])
    assert.equal(new Set(frames.map(f=>(f.packet as {request:string}).request)).size,1)
    assert(frames.every(f=>f.until===ctx.view.expires))
    assert.doesNotMatch(JSON.stringify(frames),/gemma|tidal archive|project-one|20 minutes/)
    assert.deepEqual(ctx,before)
    await session.close()
  }
})

test('Extra turns need approval, the right role and a fresh revision. No provider settings on the wire',async()=>{
  const {act,read,session,frames}=await setup()
  await assert.rejects(act('owner',{...invitation,question:countQuestion}))
  await act('owner',invitation)
  const stale=read().revision
  await assert.rejects(act('owner',clarification))
  await assert.rejects(act('owner',counter))
  await assert.rejects(act('peer',{...clarification,approved:false} as unknown as Choice))
  for(const text of ['','\nmessage','x'.repeat(241),'hidden\u200b',' trim'])
    await assert.rejects(act('peer',{...clarification,text}))
  for(const kind of ['rules','local','server','subscription'])
    await assert.rejects(act('peer',{...clarification,provider:{kind}} as Choice))
  await act('peer',clarification)
  await assert.rejects(act('peer',counter))
  await assert.rejects(act('peer',reply))
  await assert.rejects(act('owner',counter,stale))
  await assert.rejects(act('owner',{...counter,approved:false} as unknown as Choice))
  await assert.rejects(act('owner',{...counter,selection:{draft:'gemma'}} as Choice))
  await act('owner',counter)
  await assert.rejects(act('owner',invitation))
  await assert.rejects(act('peer',reply,stale))
  assert.equal(frames.length,3)
  await session.close()
})

test('Both people can refuse the detour. A short grant, workspace change or clock reversal clears it',async()=>{
  for(const reason of ['owner refusal','peer refusal','withdrawal','expired','clock','edit']){
    const {act,read,session,advance,frames,ctx}=await setup()
    await act('owner',invitation)
    await act('peer',clarification)
    switch(reason){
      case 'owner refusal':await act('owner',{kind:'decline'});break
      case 'peer refusal':await act('owner',counter);await act('peer',{kind:'decline'});break
      case 'withdrawal':await act('peer',{kind:'withdraw'},'stale');break
      case 'expired':advance(85000);break
      case 'clock':advance(-1);break
      case 'edit':ctx.revision='project-two';break
    }
    const count=frames.length
    await assert.rejects(act('owner',counter))
    await assert.rejects(act('peer',reply))
    for(const side of ['owner','peer'] as const){
      assert.equal(read(side).phase,reason.includes('refusal')?'declined':'ended')
      assert.deepEqual(Object.keys(read(side)).sort(),['now','phase','revision','until'])
    }
    assert.equal(frames.length,count)
    await session.close()
  }
})

test('A changed frame or withdrawal while awaiting delivery never releases a late reply or causes a retry',async()=>{
  for(const withdraw of [true,false]){
    let release!:()=>void
    const {act,read,session,frames}=await setup(async packet=>{
      if(!('kind' in packet)||packet.kind!=='respond')return packet
      await new Promise<void>(finish=>{release=finish})
      return withdraw?packet:{...packet,text:'different'}
    })
    await act('owner',invitation)
    await act('peer',clarification)
    const pending=act('owner',counter)
    if(withdraw)await act('peer',{kind:'withdraw'})
    release()
    await assert.rejects(pending)
    await assert.rejects(act('owner',counter))
    assert.equal(read('peer').response,undefined)
    assert.equal(read().phase,withdraw?'ended':'failed')
    assert.equal(frames.length,3)
    await session.close()
  }
})
