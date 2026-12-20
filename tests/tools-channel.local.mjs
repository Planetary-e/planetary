import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { prepareDemo, loadIdentity } from '../src/identity.ts'
import { aggregate, load, trial, deliver } from './resonance-fixture.mjs'
import { protocol, exchangeScope, transmit, receive } from '../src/tools/exchange.mjs'
import { blank, changeLibrary } from '../src/tools/library.ts'
import { stopChannel, contact, policy, control } from '../src/resonance-handoff.mjs'

await aggregate(async()=>{
  const api=await load(process.argv.slice(2))
  const root=mkdtempSync(join(tmpdir(),'planetary-tools-'))
  process.env.PLANETARY_RUNTIME=root
  try{
    prepareDemo()
    await trial(api,async function exchange(a,b,id,server,core){
      const now=Date.now(),until=now+55000
      // Keep the historical visit fixture and its measured contract fixed.
      for(const node of [a,b])node.manager.setApplicationPolicy(id,policy(control))
      const x=contact(core,()=>a.manager,id,loadIdentity('a'),until,protocol)
      const y=contact(core,()=>b.manager,id,loadIdentity('b'),until,protocol)
      const challenge=await deliver(a,b,id,control,x.challenge,until)
      const reply=await deliver(b,a,id,control,{challenge:y.challenge,proof:await y.answer(challenge)},until)
      x.verify(reply.proof)
      y.verify(await deliver(a,b,id,control,await x.answer(reply.challenge),until))
      for(const node of [a,b])node.manager.setApplicationPolicy(id,policy(protocol))
      const apply=(owner,lib,command)=>changeLibrary(lib,command,{owner,revision:'review',now,until,
        clock:Date.now,signal:AbortSignal.timeout(55000)})
      const goal='balance'
      const {library}=await apply('a',blank(),{op:'inspect',goal})
      const hash=library.pending.id
      const installed=await apply('a',library,{op:'install',id:hash})
      const {file}=await apply('a',installed.library,{op:'share',goal,id:hash})
      const send={...exchangeScope(x,'send',hash),approved:true,expires:until}
      const accept={...exchangeScope(y,'inspect',hash),approved:true,expires:until}
      for(const grant of [undefined,accept,{...send,revoked:true},{...send,expires:now}])
        assert.throws(()=>transmit(a.manager,x,file,grant))
      b.stop()
      const message=await transmit(a.manager,x,file,send)
      assert.throws(()=>transmit(a.manager,x,file,send))
      await b.open()
      await b.receive()
      assert.throws(()=>receive(y,message,{...accept,revoked:true}))
      assert.throws(()=>receive(y,message,send))
      const command=receive(y,message,accept)
      assert.equal(command.file,file)
      assert.throws(()=>receive(y,message,accept))
      const review=await apply('b',blank(),command)
      assert.deepEqual(review.library.slots,{})
      assert.equal(review.library.pending.checks,64)
      assert.ok(b.manager.removeApplicationMessage(id,message))
      const copy=await apply('b',review.library,{op:'install',id:hash})
      assert.equal(copy.library.slots.balance.source,'import')
      for(const p of [a,b]){
        assert.equal(p.history().length,0)
        assert.equal(p.manager.listApplicationMessages(id).length,0)
      }
      await stopChannel(a.manager,id)
      assert.throws(()=>transmit(a.manager,x,file,{...send}))
    })
    return {revision:api.revision,offlineCopy:true,checks:64}
  }finally{rmSync(root,{recursive:true,force:true})}
})
