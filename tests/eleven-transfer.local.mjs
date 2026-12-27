import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'
import {localChannel} from '../scripts/local-channel.ts'
import {isolatedNode} from '../scripts/seven-process.ts'
import {authorize,requireThat} from '../src/policy.ts'
import {signedSheetExchange} from '../src/tools/follow-exchange.mjs'
import {digest} from '../src/tools/runner.ts'

const {RESONANCE_CHECKOUT:checkout,RESONANCE_DEPENDENCIES:deps}=process.env
const skip=!checkout||!deps||process.platform!=='darwin'
const source=JSON.parse(readFileSync(new URL('./fixtures/alpha10-instrument.json',import.meta.url)))
const first=source.columns.join(',')+'\n1,13000,2000,1100,200\n2,15000,3000,1200,300'
const second='batch,sales,wages,marketing,lease\n1,9500,2000,1200,500\n2,7100,2500,1400,800'
const check=[[5800,2400],[8200],[16600],[2600],[5800/9500,2400/7100],[-2400],[200],[800],[7000,3800],[-3400]]
const grant=(scope,expires)=>({...scope,expires,approved:true})

// Both owner choices are scripted outside the worker. A received message
// never becomes a grant. Accept exactly the reviewed packet once, even
// after an ambiguous handoff. This is a test of the existing paired channel.
function handoff(channel,owner,operation,packet){
  const expires=Math.min(channel.until,Date.now()+15000)
  const recipient=owner==='owner'?'peer':'owner'
  const scope={owner,recipient,operation,task:randomUUID(),channel:'planetary.objective',
    purpose:'two batch totals v1',payload:digest(packet)}
  const receive={...scope,owner:recipient,recipient:owner,operation:'accept '+operation}
  let used=false
  return {send:grant(scope,expires),accept:grant(receive,expires),
    async dispatch(value,send,accept){
      requireThat(!used)
      const check=()=>{
        requireThat(send?.expires===expires&&accept?.expires===expires&&digest(value)===scope.payload)
        authorize(send,scope,Date.now())
        authorize(accept,receive,Date.now())
      }
      check()
      used=true
      const result=await channel.send(owner,value,expires)
      check()
      requireThat(digest(result)===scope.payload)
      return result
    }}
}

test('One-shot release refuses unauthorized inputs, interrupted delivery and repeated requests',async()=>{
  let sends=0
  const packet={rows:[[1,900,50,100,30],[2,750,450,100,20]]}
  const channel={until:Date.now()+30000,async send(_,data){
    sends++
    tx.accept.revoked=true
    return data
  }}
  const tx=handoff(channel,'owner','request',packet)
  for(const payload of [{...packet,code:'unapproved'},{rows:packet.rows.toReversed()}])
    await assert.rejects(tx.dispatch(payload,tx.send,tx.accept))
  for(const delta of [{approved:false},{expires:Date.now()},{owner:'other'},{revoked:true},{task:'other'}]){
    await assert.rejects(tx.dispatch(packet,{...tx.send,...delta},tx.accept))
    await assert.rejects(tx.dispatch(packet,tx.send,{...tx.accept,...delta}))
  }
  assert.equal(sends,0)
  await assert.rejects(tx.dispatch(packet,tx.send,tx.accept))
  await assert.rejects(tx.dispatch(packet,tx.send,{...tx.accept,revoked:false}))
  assert.equal(sends,1)
})

async function pair(t,limit,trial){
  const dir=mkdtempSync('/private/tmp/planetary-ten-return-')
  const signal=AbortSignal.timeout(limit)
  const open=name=>isolatedNode(join(dir,name),async()=>assert.fail('Forbidden inference'),signal,'ten')
  const nodes={peer:open('peer'),owner:open('owner')}
  const run=(name,op)=>nodes[name].run({...op,name,approved:true},Date.now())
  const sheet=(name,action,options)=>run(name,{kind:'sheet',action,...options})
  async function restart(name){
    await nodes[name].close()
    nodes[name]=open(name)
  }
  const packets=[]
  const start=Date.now()
  try{
    const proposal=await sheet('peer',undefined,{program:source,csv:first,twoWay:limit>60000})
    const original=await sheet('peer',{kind:'adopt',id:proposal.offer})
    await localChannel(checkout,deps)(async channel=>{
      const send=(name,packet,expires)=>{
        packets.push(packet)
        return channel.send(name,packet,expires)
      }
      await trial({original,sheet,run,restart,channel:{...channel,send},signal,packets})
    },signal)
    const paths=['peer','owner'].map(p=>join(dir,p,'personal.sqlite'))
    for(const [index,name] of ['peer','owner'].entries()){
      const permissions=await run(name,{kind:'probe',paths})
      assert.deepEqual(permissions,[index===0,index===1])
      const bytes=readFileSync(paths[index])
      for(const token of ['13000,2000','9500,2000','marketing','advertising'])assert(!bytes.includes(token))
    }
    t.diagnostic(JSON.stringify({processes:2,packets:packets.length,
      bytes:packets.map(p=>Buffer.byteLength(JSON.stringify(p))),elapsedMs:Date.now()-start,inferenceCalls:0}))
  }finally{
    await Promise.all(Object.values(nodes).map(n=>n.close()))
    rmSync(dir,{recursive:true,force:true})
  }
}

test('Two owners · execute once on disclosed numbers without transferring a program',
  {skip,timeout:40000},t=>pair(t,35000,async({original,run,restart,channel,packets})=>{
    const {pid,request}=await run('owner',{kind:'request',csv:second})
    assert.notEqual(pid,original.pid)
    const ask=handoff(channel,'owner','request',request)
    const input=await ask.dispatch(request,ask.send,ask.accept)
    // The local operator picks the installation separately. No selector,
    // command, header, output name, permission or address comes from the wire.
    const action={kind:'total',id:original.active,request:input}
    const result=await run('peer',action)
    const reply=handoff(channel,'peer','reply',result)
    const answer=await reply.dispatch(result,reply.send,reply.accept)
    await restart('owner')
    assert.equal(await run('owner',{kind:'receipt',answer}),8200)
    assert.deepEqual(packets,[{rows:[[1,9500,2000,1200,500],[2,7100,2500,1400,800]]},
      {request:digest(request),total:8200}])
    // A worker that rejects an operation exits. Reopening its vault cannot
    // grant a second execution, even if the request is identical.
    await restart('peer')
    await assert.rejects(run('peer',action))
    await restart('peer')
    await assert.rejects(run('owner',{kind:'receipt',answer}))
    await restart('owner')
  }))

// Exchange roles are relative. Reverse the physical sender on the same
// authenticated pair for the second exchange. Never reuse the first grants.
async function transfer(channel,{blank,publisher},reverse=false){
  const session=signedSheetExchange({...channel,send(from,...args){
    const opposite=from==='peer'?'owner':'peer'
    return channel.send(reverse?opposite:from,...args)
  }},publisher)
  const approve=(op,id)=>grant(session.scope(op,id),session.until)
  const id=digest(blank)
  await session.seek(approve('seek'))
  await session.offer(id,approve('offer',id))
  const file=await session.release(blank,approve('release',id),approve('inspect',id))
  return {kind:'receive',file,pin:publisher}
}

test('Two owners · independent adaptation, signed return offer and rollback on one real pair',
  {skip,timeout:125000},t=>pair(t,115000,async({original,sheet,restart,channel,signal,packets})=>{
    const published=await sheet('peer',{kind:'publish',id:original.active})
    const incoming=await transfer(channel,published)
    const sample={...incoming,csv:second,expected:check}
    // An authentic package can conflict with the recipient's own calculation.
    await assert.rejects(sheet('owner',{...sample,expected:[[5800,2401],...check.slice(1)]},{twoWay:true}))
    await restart('owner')
    const declined=await sheet('owner',sample,{twoWay:true})
    assert.notEqual(declined.pid,original.pid)
    assert(!declined.active)
    await sheet('owner',{kind:'dismiss',id:declined.offer})
    const trial=await sheet('owner',sample)
    assert.notEqual(trial.offer,declined.offer)
    assert.deepEqual(trial.results,check)
    await sheet('owner',{kind:'adopt',id:trial.offer})
    await assert.rejects(sheet('owner',{kind:'publish',id:trial.offer}))
    await restart('owner')

    // Scripted local change. Retain the per-batch margins, replace the
    // last metric with the aggregate margin, weighted by sales.
    // Use only the admitted blank definition and local column names. No
    // sender labels or local examples are available through that definition.
    const admitted=JSON.parse(incoming.file).tool
    const program={columns:second.split('\n')[0].split(','),formulas:[...admitted.formulas.slice(0,9),'@2 @3 /'],
      labels:[...admitted.formulas.slice(0,9).map((_,i)=>'Result '+(i+1)),'Aggregate margin']}
    await assert.rejects(sheet('owner',undefined,{revise:trial.offer,csv:second,
      program:{...program,formulas:admitted.formulas},expected:check}))
    await restart('owner')
    const amendment=await sheet('owner',undefined,{revise:trial.offer,csv:second,program,
      expected:[...check.slice(0,9),[8200/16600]]})
    assert.equal(amendment.active,trial.offer)
    const local=await sheet('owner',{kind:'adopt',id:amendment.offer})
    const improved=await sheet('owner',{kind:'publish',id:local.active})
    assert.notEqual(improved.publisher,published.publisher)
    assert.equal(packets.length,3)
    // Keep both enrolled identities. Wait out the normal relay window before
    // starting another 45-second grant. localChannel renews the proof itself.
    await wait(61000,undefined,{signal})
    const back=await transfer(channel,improved,true)
    assert.equal(packets.length,6)
    for(const [index,p] of [[2,source],[5,program]]){
      const packet=packets[index]
      assert.deepEqual(Object.keys(packet),['file'])
      assert.deepEqual(JSON.parse(packet.file).tool,{version:1,width:5,formulas:p.formulas})
    }
    const expected=[[9700,10500],[20200],[28000],[2300],[9700/13000,10500/15000],[2000],[100],[1100],
      [10800,11700],[20200/28000]]
    const review=await sheet('peer',{...back,csv:first,expected})
    assert.equal(review.active,original.active)
    assert.deepEqual(review.results,expected)
    await sheet('peer',{kind:'adopt',id:review.offer})
    await restart('peer')
    const fresh=await sheet('peer',{kind:'run',id:review.offer,csv:first+'\n3,12000,5000,1400,600'})
    assert.deepEqual(fresh.results.at(-1),[25200/40000])
    const rollback=await sheet('peer',{kind:'undo',id:review.offer})
    assert.equal(rollback.active,original.active)
    assert.deepEqual(rollback.results.at(-1),[800])
    const independent=await sheet('owner',{kind:'run',id:local.active,csv:second})
    assert.deepEqual(independent.results.at(-1),[8200/16600])
    const previous=await sheet('owner',{kind:'undo',id:local.active})
    assert.equal(previous.active,trial.offer)
    assert.deepEqual(previous.results,check)
  }))
