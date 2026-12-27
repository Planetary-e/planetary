import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setImmediate} from 'node:timers/promises'
import {DatabaseSync} from 'node:sqlite'
import {deviceRecord} from '../src/device-record.ts'
import {hour} from '../src/policy.ts'
import {publicBrief,type BriefAction} from '../src/eight/public-brief.ts'

const start=new Date(2027,0,13,7,30).getTime()
const sha='a'.repeat(40)
const commit={sha,commit:{message:'Change project review\n\nprivate-marker'},author:{login:'private-marker'}}
const pr={number:31,title:'Readiness\u202e check',state:'open',draft:false,updated_at:'2027-01-13T04:30:00Z',
  merged_at:null,user:{email:'private-marker'},html_url:'https://private-marker.example/'}
const initial=[commit]
const prefix='https://api.github.com/repos/Planetary-e/planetary/'
type Answer=(url:string,signal:AbortSignal)=>Response|Promise<Response>
function pendingRead(){
  let resolve!:(response:Response)=>void
  const promise=new Promise<Response>(accept=>{resolve=accept})
  return {resolve,promise}
}
function mock(answer:Answer=(url)=>Response.json(url.includes('/pulls')?[pr]:initial)){
  let now=start,available=true
  const db=new DatabaseSync(':memory:')
  const storage=deviceRecord(db,Buffer.alloc(32,13),'synthetic','public_brief','public-brief')
  const requests:{url:string,init:RequestInit}[]=[]
  const request:typeof fetch=async(url,init={})=>{
    requests.push({url:String(url),init})
    return answer(String(url),init.signal!)
  }
  function create(){return publicBrief(storage,{clock:()=>now,available:()=>available,request})}
  let service=create()
  return {requests,storage,db,create,get service(){return service},advance(ms:number){now+=ms},
    allow(value:boolean){available=value},restart(){service.close();service=create()},
    change(op:BriefAction){return service.change({id:service.snapshot().id,op})}}
}

test('disabled by default, fixed public reads, minimal encrypted results survive restart',async()=>{
  const m=mock()
  m.advance(24*hour)
  m.service.tick()
  assert.equal(m.requests.length,0)
  const {id}=m.service.snapshot()
  assert.throws(()=>m.service.change({id,op:'refresh',url:'https://example.test/'}))
  m.allow(false)
  assert.throws(()=>m.change('refresh'))
  assert.throws(()=>m.change('enable'))
  m.allow(true)
  assert.equal(m.change('refresh').outcome,'checking')
  assert.throws(()=>m.service.change({id,op:'enable'}))
  assert.throws(()=>m.change('refresh'))
  await setImmediate()
  assert.deepEqual(m.requests.map(r=>r.url),[prefix+'commits?sha=main&per_page=6',prefix+'pulls?state=all&sort=updated&direction=desc&per_page=8'])
  for(const {init} of m.requests){
    assert.equal(init.method,'GET')
    assert.equal(init.credentials,'omit')
    assert.equal(init.redirect,'error')
    assert.equal(init.referrerPolicy,'no-referrer')
    assert.equal(init.body,undefined)
    assert.deepEqual(Object.keys(init.headers!).sort(),['Accept','User-Agent'])
  }
  const {report}=m.service.snapshot()
  assert.equal(report?.commits[0].title,'Change project review')
  assert.equal(report?.pulls[0].title,'Readiness check')
  assert.equal(report?.pulls[0].status,'open')
  assert.ok(!JSON.stringify(m.storage.read()).includes('private-marker'))
  const row=m.db.prepare('select body from public_brief').get()
  assert.ok(!Buffer.from(row!.body as Uint8Array).includes('Readiness'))
  m.restart()
  assert.deepEqual(m.service.snapshot().report,report)
  m.advance(7*24*hour)
  assert.equal(m.service.snapshot().report,undefined)
  m.service.tick()
  assert.equal(m.requests.length,2)
})

test('both reads must succeed before publishing, changes and gaps use the last valid snapshot',async()=>{
  let stage=0
  const m=mock(url=>{
    if(url.includes('/pulls')){
      if(stage===1)return new Response('private-marker',{status:403})
      return Response.json(stage?[{...pr,state:'closed',merged_at:pr.updated_at}]:[pr])
    }
    return Response.json(stage?[{...commit,sha:'b'.repeat(40)}]:initial)
  })
  m.change('refresh')
  await setImmediate()
  const old=m.service.snapshot().report
  for(stage=1;stage<=2;stage++){
    m.advance(hour)
    m.change('refresh')
    await setImmediate()
    const {report,outcome}=m.service.snapshot()
    if(stage===1){
      assert.deepEqual(report,old)
      assert.equal(outcome,'failed')
    }else{
      assert.equal(report?.gap,true)
      assert.equal(report?.previous,old?.checked)
      assert.deepEqual(report?.changes,['b'.repeat(40),'#31'])
      assert.equal(report?.pulls[0].status,'merged')
      assert.equal(outcome,'ready')
    }
  }
})

test('scheduled morning survives restart, skips backlog, waits for availability, pauses and expires',async()=>{
  const m=mock()
  const first=m.change('enable')
  assert.equal(first.schedule?.next,start+hour/2)
  m.service.tick()
  assert.equal(m.requests.length,0)
  m.advance(50*hour)
  m.allow(false)
  m.service.tick()
  assert.equal(m.requests.length,0)
  m.restart()
  m.allow(true)
  m.service.tick()
  await setImmediate()
  m.restart()
  m.service.tick()
  assert.equal(m.requests.length,2)
  assert.equal(m.service.snapshot().schedule?.next,start+72.5*hour)
  m.change('pause')
  m.advance(24*hour)
  m.service.tick()
  assert.equal(m.requests.length,2)
  m.change('enable')
  m.advance(7*24*hour)
  m.service.tick()
  assert.equal(m.requests.length,2)
  assert.equal(m.service.snapshot().schedule,undefined)
  assert.equal(m.service.snapshot().outcome,'expired')
  m.change('enable')
  m.advance(-hour)
  m.service.tick()
  m.advance(24*hour)
  m.service.tick()
  assert.equal(m.requests.length,2)
})

test('pause, cancel, erase and interruption prevent late results, no replay after crash',async()=>{
  for(const action of ['cancel','pause','clear','close'] as const){
    const pending=pendingRead()
    const m=mock(()=>pending.promise)
    m.change('enable')
    m.advance(hour)
    m.service.tick()
    assert.equal(m.requests.length,1)
    if(action==='close')m.restart()
    else m.change(action)
    assert.ok(m.requests[0].init.signal?.aborted)
    pending.resolve(Response.json(initial))
    await setImmediate()
    m.service.tick()
    assert.equal(m.requests.length,1)
    const {outcome,schedule,report}=m.service.snapshot()
    assert.equal(report,undefined)
    assert.equal(!!schedule,action==='cancel'||action==='close')
    assert.equal(outcome,action==='close'?'interrupted':action==='clear'?undefined:'cancelled')
  }
})

test('rejects invalid results, oversized responses and grant expiry mid-check',async()=>{
  for(const value of [[],[commit,commit],[{...commit,sha:'../invalid'}],[{...commit,commit:{message:'a'.repeat(524288)}}]]){
    const m=mock(()=>Response.json(value))
    m.change('refresh')
    await setImmediate()
    assert.equal(m.requests.length,1)
    assert.equal(m.service.snapshot().outcome,'failed')
  }
  const pending=pendingRead()
  const m=mock(()=>pending.promise)
  m.change('enable')
  m.advance(7*24*hour-100)
  m.service.tick()
  m.advance(100)
  pending.resolve(Response.json(initial))
  await setImmediate()
  assert.equal(m.requests.length,1)
  assert.equal(m.service.snapshot().report,undefined)
})

test('a late catch-up uses today’s check even when the node opens before 8 am',async()=>{
  const m=mock()
  m.change('enable')
  m.advance(24*hour)
  m.service.tick()
  await setImmediate()
  m.advance(hour)
  m.service.tick()
  await setImmediate()
  assert.equal(m.requests.length,2)
  assert.equal(m.service.snapshot().schedule?.next,start+48.5*hour)
})
