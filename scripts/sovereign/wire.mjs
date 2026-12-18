import {join} from 'node:path'
import assert from 'node:assert/strict'
import {load,trial,bind,deliver} from '../../tests/resonance-fixture.mjs'
import {prepareDemo,loadIdentity} from '../../src/identity.ts'
import {visit} from '../../src/resonance-handoff.mjs'

// A loopback-only channel per enrolled pair. Each partner has a distinct
// pinned Planetary identity, retained across this arm's repeated encounters.
export async function relays(root){
  const {relay,...modules}=await load([process.env.RESONANCE_CHECKOUT,process.env.RESONANCE_DEPENDENCIES])
  // Match Planetary's interactive browser fixture for synthetic bursts.
  const api={...modules,relay:{...relay,createRelayServer(options){
    assert.equal(options.host,'127.0.0.1')
    return relay.createRelayServer({...options,maxPublishesPerMin:180,maxSearchesPerMin:900})
  }}}
  const prior=process.env.PLANETARY_RUNTIME
  const pairs=[]
  try{
    for(let i=0;i<5;i++){
      process.env.PLANETARY_RUNTIME=join(root,'pair-'+i)
      prepareDemo()
      pairs.push([loadIdentity('a'),loadIdentity('b')])
    }
  }finally{
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
  }
  return async function channel(index,run){
    await trial(api,async function exchange(a,b,id,server,core){
      const deadline=Date.now()+900000
      let proofs=await bind(core,a,b,id,pairs[index],deadline)
      async function refresh(){
        if(Date.now()+3000>=Math.min(...proofs.map(p=>p.until)))proofs=await bind(core,a,b,id,pairs[index],deadline)
        for(const proof of proofs)proof.check()
      }
      await run({refresh,async send(side,packet,expires){
        await refresh()
        const [from,to]=side==='a'?[a,b]:[b,a]
        const data=await deliver(from,to,id,visit,packet,Math.min(expires,...proofs.map(p=>p.until)))
        assert.equal(from.manager.getTransportQuality(id).lastMode,'relay-bridged')
        for(const proof of proofs)proof.check()
        return data
      }})
    })
  }
}
