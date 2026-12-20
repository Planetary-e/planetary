// Isolated compatibility exercise. Never import a running owner's workspace.
import assert from 'node:assert/strict'
import { createHash,randomUUID } from 'node:crypto'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { loadIdentity,prepareDemo } from '../src/identity.ts'
import { authorize,requireThat,type Grant } from '../src/policy.ts'
import { begin,describe,isOrder,manage,observe,recommend,type Check,type Learning } from '../src/objective/learning.ts'

assert.equal(process.argv[2],'--synthetic-only','Run with --synthetic-only and the prepared local Resonance paths.')
// Reuse the public adapter framing and the established two-store test fixture.
const fixture='../tests/resonance-fixture.mjs',handoff='../src/resonance-handoff.mjs'
const { aggregate,load,trial,deliver }=await import(fixture)
const { contact,control,policy,stopChannel,frame,readFrame }=await import(handoff)
const protocol='planetary.order'
type Peer={
  manager:{
    setApplicationPolicy:(id:string,rule:unknown)=>void
    sendApplication:(id:string,frame:unknown,until:number)=>Promise<string>
    listApplicationMessages:(id:string)=>unknown[]
    removeApplicationMessage:(id:string,key:string)=>boolean
  }
  history:()=>unknown[]
  stop:()=>void
  open:()=>Promise<void>
  receive:()=>Promise<void>
}
type Binding={channelId:string,enrollment:string,challenge:string,until:number,check:()=>void}

// One fresh mutually authenticated session per copy. Only a permutation of
// the five public reminders crosses it. Both approvals are local synthetic
// decisions tied to the exact order. The order can itself reveal a preference.
function permission(binding:Binding,operation:'send'|'inspect',order:Check[],expires:number){
  requireThat(isOrder(order))
  const payload=createHash('sha256').update(JSON.stringify(order)).digest('hex')
  const scope={owner:binding.enrollment,operation,recipient:binding.channelId,channel:protocol,
    task:binding.challenge,purpose:'one preparation order',payload}
  let used=false
  return {
    scope:{...scope,expires},
    consume(grant:Grant|undefined,read:()=>unknown){
      binding.check()
      authorize(grant,scope,Date.now())
      requireThat(!used&&grant&&grant.expires===expires&&expires<=binding.until)
      const copy=read()
      requireThat(isOrder(copy)&&createHash('sha256').update(JSON.stringify(copy)).digest('hex')===payload)
      used=true
      return [...copy]
    }
  }
}

await aggregate(async()=>{
  const api=await load(process.argv.slice(3))
  const start=Date.now()
  const root=mkdtempSync(join(tmpdir(),'planetary-order-'))
  process.env.PLANETARY_RUNTIME=root
  try{
    prepareDemo()
    await trial(api,async function checklist(a:Peer,b:Peer,id:string,_server:unknown,core:unknown){
      const until=Date.now()+55000
      for(const node of [a,b])node.manager.setApplicationPolicy(id,policy(control))
      const x=contact(core,()=>a.manager,id,loadIdentity('a'),until,protocol)
      const y=contact(core,()=>b.manager,id,loadIdentity('b'),until,protocol)
      const nonce=await deliver(a,b,id,control,x.challenge,until)
      const reply=await deliver(b,a,id,control,{challenge:y.challenge,proof:await y.answer(nonce)},until)
      x.verify(reply.proof)
      y.verify(await deliver(a,b,id,control,await x.answer(reply.challenge),until))
      for(const node of [a,b])node.manager.setApplicationPolicy(id,policy(protocol))

      const sender={outside:true,uncertain:true,constrained:false}
      let source=begin(Date.now())
      for(let i=0;i<3;i++)source=observe(source,randomUUID(),sender,
        ['fallback','source','limits','consent','review'],true,Date.now())
      source=manage(source,{kind:'approve',version:1,approved:true},Date.now())
      const order=recommend(source,sender,Date.now())
      assert(describe(source,Date.now()).candidate?.active)
      // Independent synthetic recipient observations. No sender rows, scope,
      // owner identifier, evidence counts or approval enter this sequence.
      const recipient={outside:true,uncertain:false,constrained:true}
      const record=(s:Learning)=>observe(s,randomUUID(),recipient,
        ['fallback','source','limits','consent','review'],true,Date.now())
      const target=record(record(begin(Date.now())))
      const expected=describe(target,Date.now()).candidate!.order
      const send=permission(x,'send',order,until)
      const inspect=permission(y,'inspect',expected,until)
      const tx={...send.scope,approved:true},rx={...inspect.scope,approved:true}
      for(const denied of [undefined,rx,{...tx,revoked:true},{...tx,expires:start},{...tx,approved:false}])
        assert.throws(()=>send.consume(denied,()=>order))
      assert.throws(()=>send.consume(tx,()=>[...order].reverse()))
      assert.throws(()=>send.consume(tx,()=>({order,private:true})))

      b.stop()
      const approved=send.consume(tx,()=>order)
      const message=await a.manager.sendApplication(id,frame(protocol,approved),until)
      assert.throws(()=>send.consume({...tx},()=>order))
      await b.open()
      await b.receive()
      let reads=0,bytes=0
      function read(){
        reads++
        const row=y.handoff(message)
        const copy:unknown=readFrame(row,id,protocol,until)
        assert(isOrder(copy))
        const wire=Buffer.from(row.payload,'base64')
        assert(wire.equals(Buffer.from(JSON.stringify(copy))))
        bytes=wire.length
        return copy
      }
      assert.throws(()=>inspect.consume(tx,read))
      assert.throws(()=>inspect.consume({...rx,revoked:true},read))
      assert.throws(()=>inspect.consume({...rx,expires:start},read))
      assert.equal(reads,0)
      const copy=inspect.consume(rx,read)
      assert.throws(()=>inspect.consume({...rx},read))
      assert.equal(reads,1)
      assert.equal(bytes,Buffer.byteLength(JSON.stringify(expected)))
      assert(b.manager.removeApplicationMessage(id,message))

      function activate(s:Learning,approval:{kind:'approve',approved:true,version:number}){
        y.check()
        const own=describe(s,Date.now()).candidate
        requireThat(own&&own.order.join()===copy.join())
        return manage(s,approval,Date.now())
      }
      const approve={kind:'approve',approved:true,version:1} as const
      assert.throws(()=>activate(begin(Date.now()),approve))
      assert.throws(()=>activate(target,approve))
      let different=begin(Date.now())
      for(let i=0;i<3;i++)different=observe(different,randomUUID(),recipient,
        ['consent','source','limits','fallback','review'],true,Date.now())
      assert(describe(different,Date.now()).candidate?.ready)
      assert.throws(()=>activate(different,approve))
      const failed=observe(target,randomUUID(),recipient,expected,false,Date.now())
      assert.throws(()=>activate(failed,approve))
      const confirmed=record(target)
      assert.notDeepEqual(recommend(confirmed,recipient,Date.now()),copy)
      assert.throws(()=>activate(confirmed,{...approve,version:2}))
      const used=activate(confirmed,approve)
      assert.deepEqual(recommend(used,recipient,Date.now()),copy)
      const restored=manage(used,{kind:'stop'},Date.now())
      assert.deepEqual(recommend(restored,recipient,Date.now()),recommend(undefined,recipient,Date.now()))
      for(const node of [a,b]){
        assert.equal(node.history().length,0)
        assert.equal(node.manager.listApplicationMessages(id).length,0)
      }
      await stopChannel(a.manager,id)
      assert.throws(()=>x.check())
    })
    return {revision:api.revision,elapsedMs:Date.now()-start,offlineCopy:true,localConfirmation:true,restored:true}
  }finally{rmSync(root,{recursive:true,force:true})}
})
