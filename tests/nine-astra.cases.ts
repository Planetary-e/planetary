import test from 'node:test'
import assert from 'node:assert/strict'
import {fixtures} from '../scripts/nine-chatgpt.ts'
import {packet,writing} from '../scripts/nine-reader.ts'
import {replicationCases} from '../scripts/nine-replication.ts'
import {context,history} from '../scripts/nine-routing.ts'
import {hour} from '../src/policy.ts'

test('Reader sees released sources, attributed refusals and changes only',()=>{
  const bank=fixtures().slice(1)
  assert.equal(bank.length,8)
  for(const w of bank){
    const records=packet(w)
    const input=JSON.stringify(writing(w,records,w.change?.update).input)
    assert.ok(records.every(e=>input.includes(e.id)))
    for(const peer of w.peers)for(const fact of peer.private)assert.ok(!input.includes(fact))
    assert.throws(()=>packet({...w,goal:w.goal+' extra text'}))
    assert.throws(()=>writing(w,[{id:w.peers[0].id,position:'contribute',passages:['unknown']}]))
    assert.throws(()=>writing(w,records,'unrelated update'))
  }
  const changed=bank.find(w=>w.change?.withdraw)!
  const peer=changed.peers.find(p=>p.id===changed.change!.withdraw)!
  assert.throws(()=>writing(changed,[{id:peer.id,position:'contribute',passages:peer.passages}],changed.change?.update))
  const refused=bank.find(w=>w.id==='palette')!
  const declined=refused.peers.find(p=>p.id==='ivo')!
  assert.ok(!JSON.stringify(writing(refused,packet(refused))).includes(declined.passages[0]))
})
test('Fresh and learned planning keep owner records scoped, expire and never adopt advice automatically',()=>{
  const now=Date.now(),state=history(now)
  assert.equal(new Set(state.episodes.map(e=>e.project)).size,8)
  assert.ok(!state.episodes.some(e=>e.peer==='ren'))
  const cases=replicationCases()
  assert.equal(cases.length,4)
  for(const w of cases){
    assert.deepEqual(context(state,w,now,'fresh').past,{})
    assert.equal(context(state,w,now,'personal').past.relationships,undefined)
    for(const v of ['relationships','visible'] as const){
      const {available,past}=context(state,w,now,v)
      assert.ok(past.relationships?.every(e=>available.some(a=>a.id===e.peer))??true)
    }
    assert.throws(()=>context(state,w,now,'candidate',{method:'Try this',reason:'Unknown',scope:'Test'}))
  }
  for(const w of cases)assert.deepEqual(context(state,w,now+168*hour,'visible').past,{})
})

test('Initial reader cannot see future changes or peer records',async()=>{
  const {startingBrief}=await import('../scripts/nine-replication.ts')
  for(const w of replicationCases()){
    const brief=JSON.stringify(startingBrief(w))
    if(w.change)assert.ok(!brief.includes(w.change.update))
    for(const peer of w.peers){
      assert.ok(brief.includes(peer.offer))
      for(const passage of [...peer.private,...peer.passages])assert.ok(!brief.includes(passage))
    }
  }
})

test('Stopping diagnostics remove one final contribution, preserve changes and keep advice pinned',async()=>{
  const {checkpoints,archived}=await import('../scripts/nine-routing.ts')
  const {createHash}=await import('node:crypto')
  assert.equal(createHash('sha256').update(JSON.stringify({trial:archived,version:41})).digest('hex'),
    '89958c47215880f3bf9360e305b79802838ac6c109a3e345acf51ffe0ebf17ae')
  const cases=checkpoints()
  assert.equal(cases.length,6)
  for(let i=0;i<cases.length;i+=2){
    assert.deepEqual(cases[i+1].received,cases[i].received.slice(0,-1))
    assert.equal(cases[i].update,cases[i+1].update)
  }
})
