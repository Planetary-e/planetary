import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {isolatedNode} from '../scripts/seven-process.ts'
import {localChannel} from '../scripts/local-channel.ts'
import {correspond} from '../src/objective/letters.ts'
import {samAddress} from '../src/mail.ts'
import {authorize} from '../src/policy.ts'
import {digest} from '../src/tools/runner.ts'
import {pack,synthesize,unpack,validate} from '../src/tools/follow.ts'
import {revise,importTrial} from '../src/eight/follow.ts'
import {followExchange,sheetExchange,signedSheetExchange} from '../src/tools/follow-exchange.mjs'

const examples=[
  {signal:'promise',label:'open'},{signal:'request',label:'open'},
  {signal:'delivered',label:'done'},{signal:'paused',label:'defer'}
]
const training=[...examples,...examples.toReversed()]
const local=[...examples.toReversed(),{signal:'update',label:'review'},{signal:'unclear',label:'review'}]
const grant=(session,op,id)=>({...session.scope(op,id),approved:true,expires:session.until})
const file=pack(synthesize(training)),id=digest(file)
const {RESONANCE_CHECKOUT:checkout,RESONANCE_DEPENDENCIES:deps}=process.env

test('Blank follow-up exchange · no authority, stale or substituted approval, unknown op and interrupted receipt',async()=>{
  const packets=[]
  let retract
  const channel={until:Date.now()+60000,async send(from,packet){
    packets.push({from,packet})
    if(retract)retract.revoked=true
    return packet
  }}
  const s=followExchange(channel)
  await assert.rejects(s.seek())
  await assert.rejects(s.seek(grant(followExchange(channel),'seek')))
  await s.seek(grant(s,'seek'))
  await s.offer(id,grant(s,'offer',id))
  const send=grant(s,'release',id),accept=grant(s,'inspect',id)
  for(const field of [{revoked:true},{expires:Date.now()},{owner:'other'},{approved:false},{task:'other'},{payload:'other'}]){
    await assert.rejects(s.release(file,{...send,...field},accept))
    await assert.rejects(s.release(file,send,{...accept,...field}))
  }
  for(const addition of [{person:'Hidden'},{grant:send},{code:'mail'},{source:'Private'}]){
    await assert.rejects(s.release(JSON.stringify({...JSON.parse(file),...addition}),send,accept))
  }
  await assert.rejects(s.release(pack(synthesize([...training,{signal:'promise',label:'review'}])),send,accept))
  assert.equal(packets.length,2)
  retract=accept
  await assert.rejects(s.release(file,send,accept))
  await assert.rejects(s.release(file,send,{...accept,revoked:false}))
  assert.equal(packets.length,3)
  // A second owner's preference conflicts with a well-formed received program.
  const different=local.map(e=>e.signal==='paused'?{...e,label:'review'}:e)
  await assert.rejects(validate(unpack(file),different),/disagrees/)
  let book
  const now=Date.now()
  for(const entry of different){
    book=await revise(book,'new',now,[],{kind:'add',person:'Alma',item:entry.signal,direction:'me',signal:entry.signal})
    book=await revise(book,'new',now,[],{kind:'correct',id:book.rows.at(-1).id,...entry})
  }
  await assert.rejects(importTrial(book,file,now))
  book=await revise(book,'new',now,[],{kind:'learn'})
  await assert.rejects(importTrial(book,file,now),/own decisions/)
  assert(!book.pending&&!book.active)
})

test('Independent owners · discover, validate, reject, adopt, use and retire a blank definition over loopback Resonance',
  {skip:!checkout||!deps||process.platform!=='darwin',timeout:60000},async t=>{
  const root=mkdtempSync('/private/tmp/planetary-ten-')
  const stop=AbortSignal.timeout(55000)
  const open=name=>isolatedNode(join(root,name),async()=>assert.fail('Forbidden inference'),stop,'ten')
  const peer=open('peer')
  let owner=open('owner')
  const now=Date.now(),until=now+55000
  const run=(node,kind,fields={})=>node.run({kind,...fields},Date.now())
  const row=(project,source,person,item,direction,signal)=>({project,source,person,item,direction,signal,at:now,until})
  const peerMarker='Lab private P17',ownerMarker='Dock private K29'
  const peerRows=[row('peer',peerMarker,'Mona','Publish protocol','me','promise')]
  const ownerRows=[
    row('owner',ownerMarker,'Aster','Crew list','them','request'),
    row('owner','Radio 9','North','Crew list','me','unclear'),
    row('owner','Memo 4','Aster','Landing permit','me','delivered'),
    row('owner','Letter 1','West','Weather check','them','withdrawn')
  ]
  const paths=['peer','owner'].map(dir=>join(root,dir,'personal.sqlite'))
  const packets=[]
  try{
    const sender=await run(peer,'open',{name:'peer',approved:true,profile:'fixture-a',examples:training,records:peerRows})
    const recipient=await run(owner,'open',{name:'owner',approved:true,profile:'fixture-b',examples:local,records:ownerRows})
    assert.notEqual(sender.pid,recipient.pid)
    assert(sender.localProposal&&!recipient.localProposal)
    const probe={paths:[...paths,join(process.cwd(),'tests/fixtures/alpha10-grades.json')]}
    assert.deepEqual(await run(peer,'probe',probe),[true,false,false])
    assert.deepEqual(await run(owner,'probe',probe),[false,true,false])
    const created=await run(peer,'review',{approved:true})
    assert.equal(created.id,id)
    const adoption={approved:true,id,until,trial:created.trial}
    assert(await run(peer,'adopt',adoption))
    const firstUse=await run(peer,'use',{id})
    assert.equal(firstUse.rows[0].source,peerMarker)
    assert.equal(firstUse.origin,'observed')
    // An earlier independent trial was declined. Its approval must not carry.
    const earlier=pack(synthesize([local.at(-2),local.at(-2)]))
    const rejected=await run(owner,'review',{approved:true,id:digest(earlier),file:earlier})
    assert(await run(owner,'reject',{id:rejected.id}))
    assert(!await run(owner,'adopt',{...adoption,id:rejected.id,trial:rejected.trial}))
    assert.equal(await run(owner,'use',{id}),null)
    let review
    await localChannel(checkout,deps)(async channel=>{
      const session=followExchange({...channel,send(from,packet,expires){
        packets.push(packet)
        return channel.send(from,packet,expires)
      }})
      await session.seek(grant(session,'seek'))
      const found=await session.offer(created.id,grant(session,'offer',created.id))
      const released=await run(peer,'share',{approved:true,id:found,to:'owner'})
      const received=await session.release(released,grant(session,'release',found),grant(session,'inspect',found))
      review=await run(owner,'review',{approved:true,file:received,id:found})
    },stop)
    assert.equal(packets.length,3)
    assert.deepEqual(packets[2],{file})
    const wire=JSON.stringify(packets)
    for(const forbidden of [ownerMarker,peerMarker,'Mona','Crew list','fixture-a','fixture-b','approved','trial','expires','records','examples'])
      assert(!wire.includes(forbidden))
    assert.equal(review.id,created.id)
    assert.equal(review.checks,6+local.length)
    assert.notEqual(review.trial,rejected.trial)
    assert(!await run(owner,'adopt',adoption))
    assert(!await run(owner,'adopt',{...adoption,trial:rejected.trial}))
    assert.equal(await run(owner,'use',{id}),null)
    const chosen={...adoption,trial:review.trial}
    assert(!await run(owner,'adopt',{...chosen,until:now}))
    assert(!await run(owner,'adopt',{...chosen,approved:false}))
    assert(await run(owner,'adopt',chosen))
    await run(peer,'withdraw',{id})
    assert.equal(await run(peer,'use',{id}),null)
    await owner.close()
    owner=open('owner')
    const result=await run(owner,'use',{id})
    assert.equal(result.profile,'fixture-b')
    assert.equal(result.origin,'copy')
    assert.deepEqual(result.rows.map(r=>[r.source,r.direction,r.label]),[
      [ownerMarker,'them','open'],['Radio 9','me','review'],['Memo 4','me','done']
    ])
    // A third, agentless participant answers a single owner-approved question.
    // The test owner checks the answer against a synthetic received document.
    const dispatchLog=new Map([['Dock-811','Crew list'],['Dock-209','Weather check']])
    const question='Did you send the crew list? A reference lets me close this request. Only I will read your reply. No AI or training. You can decline or withdraw.'
    const scope={owner:'owner',operation:'ask',task:ownerMarker,recipient:samAddress,
      channel:'email',purpose:'confirm crew list delivery',payload:question}
    const approval={...scope,approved:true,expires:until}
    authorize(approval,scope,Date.now())
    const reply=await correspond(question,stop,received=>{
      assert.equal(received,question)
      return 'Yes, use dispatch ticket Dock-811. Please keep this private.'
    })
    assert.equal(reply.status,'reply')
    const ticket=reply.text.match(/Dock-\d+/)?.[0]
    assert(ticket&&!wire.includes(ticket))
    assert.equal(dispatchLog.get(ticket),result.rows[0].item)
    assert(await run(owner,'confirm',{approved:true,source:ownerMarker}))
    const final=await run(owner,'use',{id})
    assert.equal(final.rows[0].label,'done')
    assert.equal(final.rows[0].source,'Verified receipt')
    assert.deepEqual(final.rows.slice(1),result.rows.slice(1))
    await run(owner,'withdraw',{id})
    await owner.close()
    owner=open('owner')
    assert.equal(await run(owner,'use',{id}),null)
    assert(!await run(owner,'adopt',chosen))
    for(const path of paths){
      const db=readFileSync(path)
      assert(!db.includes(peerMarker)&&!db.includes(ownerMarker))
    }
    t.diagnostic(JSON.stringify({packets:packets.length,bytes:Buffer.byteLength(file),checks:review.checks,
      elapsedMs:Date.now()-now,inferenceCalls:0,guestContacts:1,guestReplies:1}))
  }finally{
    await Promise.all([peer.close(),owner.close()])
    rmSync(root,{recursive:true,force:true})
  }
})

test('Two isolated owners exchange the actual Astra analysis program without the labels or either table',
  {skip:!checkout||!deps||process.platform!=='darwin',timeout:60000},async t=>{
  const root=mkdtempSync('/private/tmp/planetary-ten-table-')
  const stop=AbortSignal.timeout(55000)
  const open=name=>isolatedNode(join(root,name),async()=>assert.fail('Forbidden inference'),stop,'ten')
  const peer=open('peer')
  let owner=open('owner')
  const program=JSON.parse(readFileSync(new URL('./fixtures/alpha10-instrument.json',import.meta.url)))
  const run=(node,action)=>node.run({kind:'sheet',name:node===peer?'peer':'owner',approved:true,action},Date.now())
  const packets=[]
  try{
    const peerCSV=program.columns.join(',')+'\n1,16123,2000,1100,200\n2,15462,3000,1200,300'
    const offer=await peer.run({kind:'sheet',name:'peer',approved:true,program,csv:peerCSV},Date.now())
    assert(!offer.active)
    const source=await run(peer,{kind:'adopt',id:offer.offer})
    const {blank}=await run(peer,{kind:'export',id:source.active})
    const id=digest(blank)
    let received
    await localChannel(checkout,deps)(async channel=>{
      const session=sheetExchange({...channel,send(from,packet,expires){
        packets.push(packet)
        return channel.send(from,packet,expires)
      }})
      await session.seek(grant(session,'seek'))
      await session.offer(id,grant(session,'offer',id))
      const release=grant(session,'release',id),inspect=grant(session,'inspect',id)
      await assert.rejects(session.release(blank,release,{...inspect,revoked:true}))
      await assert.rejects(session.release(JSON.stringify(program),release,inspect))
      received=await session.release(blank,release,inspect)
    },stop)
    assert.equal(packets.length,3)
    assert.deepEqual(packets[2],{file:blank})
    assert.deepEqual(JSON.parse(received),{version:1,width:5,formulas:program.formulas})
    const csv='batch,sales,wages,marketing,lease\n1,9500,2000,1200,500\n2,7100,2500,1400,800'
    for(const text of [...program.labels,...program.columns,'16123','15462','9500','7100','wages',source.active])
      assert(!JSON.stringify(packets).includes(text))
    const trial=await run(owner,{kind:'import',blank:received,csv})
    assert(!trial.active)
    assert.notEqual(trial.pid,source.pid)
    assert.notEqual(trial.offer,source.active)
    assert.deepEqual(trial.results[0],[5800,2400])
    assert.deepEqual(trial.results[1],[8200])
    await run(owner,{kind:'dismiss',id:trial.offer})
    const local=await run(owner,{kind:'import',blank:received,csv})
    assert.notEqual(local.offer,trial.offer)
    await run(owner,{kind:'adopt',id:local.offer})
    await run(peer,{kind:'forget',id:source.active})
    await owner.close()
    owner=open('owner')
    const after=await run(owner,{kind:'run',id:local.offer,csv:csv+'\n3,6800,2500,1400,800'})
    assert.deepEqual(after.results[0],[5800,2400,2100])
    assert.deepEqual(after.results[1],[10300])
    assert(!(await run(owner,{kind:'undo',id:local.offer})).active)
    t.diagnostic(JSON.stringify({packets:packets.length,bytes:Buffer.byteLength(blank),inferenceCalls:0}))
  }finally{
    await Promise.all([peer.close(),owner.close()])
    rmSync(root,{recursive:true,force:true})
  }
})

test('Guardian · signed calculation over Resonance, isolated acceptance, restart and local blocking',
  {skip:!checkout||!deps||process.platform!=='darwin',timeout:60000},async t=>{
  const root=mkdtempSync('/private/tmp/planetary-ten-guardian-')
  const stop=AbortSignal.timeout(55000)
  const open=name=>isolatedNode(join(root,name),async()=>assert.fail('Forbidden inference'),stop,'ten')
  const peer=open('peer')
  let owner=open('owner')
  const program=JSON.parse(readFileSync(new URL('./fixtures/alpha10-instrument.json',import.meta.url)))
  const run=(node,action)=>node.run({kind:'sheet',name:node===peer?'peer':'owner',approved:true,action},Date.now())
  const packets=[]
  try{
    const peerCSV=program.columns.join(',')+'\n1,16123,2000,1100,200\n2,15462,3000,1200,300'
    const offer=await peer.run({kind:'sheet',name:'peer',approved:true,program,csv:peerCSV},Date.now())
    const source=await run(peer,{kind:'adopt',id:offer.offer})
    // The supervisor simulates the owners comparing the full code out of band.
    const {blank:file,publisher:pin}=await run(peer,{kind:'publish',id:source.active})
    assert.equal(pin.length,43)
    let received
    await localChannel(checkout,deps)(async channel=>{
      const session=signedSheetExchange({...channel,send(from,packet,expires){
        packets.push(packet)
        return channel.send(from,packet,expires)
      }},pin)
      const id=digest(file)
      await session.seek(grant(session,'seek'))
      await session.offer(id,grant(session,'offer',id))
      const release=grant(session,'release',id),inspect=grant(session,'inspect',id)
      await assert.rejects(session.release(file,release,{...inspect,revoked:true}))
      await assert.rejects(session.release(file.replace('$2','$3'),release,inspect))
      assert.equal(packets.length,2)
      received=await session.release(file,release,inspect)
    },stop)
    assert.equal(packets.length,3)
    const pkg=JSON.parse(received)
    assert.deepEqual(pkg.tool,{version:1,width:5,formulas:program.formulas})
    assert.deepEqual(Object.keys(pkg),['profile','key','edition','issued','until','tool','signature'])
    const csv='batch,sales,wages,marketing,lease\n1,9500,2000,1200,500\n2,7100,2500,1400,800'
    const trial=await run(owner,{kind:'receive',file:received,pin,csv,
      expected:[[5800,2400],[8200],[16600],[2600],[5800/9500,2400/7100],[-2400],[200],[800],[7000,3800],[-3400]]})
    assert(!trial.active)
    assert.notEqual(source.pid,trial.pid)
    const active=await run(owner,{kind:'adopt',id:trial.offer})
    assert.equal(active.edition,1)
    await owner.close()
    owner=open('owner')
    const after=await run(owner,{kind:'run',id:trial.offer,csv:csv+'\n3,6800,2500,1400,800'})
    assert.deepEqual(after.results[1],[10300])
    assert(!(await run(owner,{kind:'block',id:trial.offer})).active)
    t.diagnostic(JSON.stringify({packets:packets.length,bytes:Buffer.byteLength(JSON.stringify(packets[2])),inferenceCalls:0}))
  }finally{
    await Promise.all([peer.close(),owner.close()])
    rmSync(root,{recursive:true,force:true})
  }
})
