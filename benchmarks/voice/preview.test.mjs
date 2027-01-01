import test from 'node:test'
import assert from 'node:assert/strict'
import {excerpt, PreviewGate} from './preview.ts'

const scope={project:'pilot',revision:7}
const audio={pcm:Buffer.alloc(64),rate:16000}
const note={id:'a',text:'Meeting on Friday',project:'pilot',state:'confirmed',source:'log',until:Infinity}
const play=()=>()=>{}

test('speculative read respects the project, confirmation, expiry and no-match case',()=>{
  for (const change of [{project:'other'},{state:'disputed'},{until:99},{validUntil:100}]) {
    const result=excerpt([{...note,...change}],'pilot','meeting','en',100)
    assert.equal(result.match,false)
    assert(!result.text.includes('Friday'))
  }
  assert(!excerpt([note],'pilot','weather','en',1).match)
  assert(excerpt([note],'pilot','meeting','en',1).match)
})

test('authority is required for preparation and checked again at release',async()=>{
  let revision=0, calls=0
  const gate=new PreviewGate(s=>s.revision===revision,async()=>{calls++;return audio})
  assert.equal(gate.prepare(scope,[note],'meeting','en'),undefined)
  assert.equal(calls,0)
  revision=7
  const pending=gate.prepare(scope,[note],'meeting','en')
  revision++
  assert.equal(await pending(assert.fail),false)
  revision--
  assert.equal(await pending(assert.fail),false)
})

test('a note that expires while buffered cannot be played',async t=>{
  t.mock.timers.enable({apis:['Date'],now:100})
  const gate=new PreviewGate(()=>true,async()=>audio)
  const pending=gate.prepare(scope,[{...note,validUntil:200}],'meeting','en')
  t.mock.timers.tick(100)
  assert.equal(await pending(assert.fail),false)
})

test('speech resumption while a release awaits audio suppresses stale completion',async()=>{
  let finish, oldSignal
  const gate=new PreviewGate(()=>true,(_,lang,signal)=>new Promise(resolve=>{
    if(lang==='es')return resolve(audio)
    oldSignal=signal
    finish=resolve
  }))
  const first=gate.prepare(scope,[note],'meeting','en')(assert.fail)
  const second=gate.prepare(scope,[note],'viernes','es')
  assert(oldSignal.aborted)
  finish(audio)
  assert.equal(await first,false)
  assert.equal(await second(play),true)
})

test('draft stays silent until released once and can be interrupted',async()=>{
  let starts=0,stops=0
  const gate=new PreviewGate(()=>true,async()=>audio)
  const release=gate.prepare(scope,[note],'meeting','en')
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(starts,0)
  const sink=()=>{starts++;return ()=>{stops++}}
  assert.deepEqual(await Promise.all([release(sink),release(sink)]),[true,false])
  gate.cancel()
  gate.cancel()
  assert.equal(starts,1)
  assert.equal(stops,1)
})

test('render failure and an empty revision cannot replay an old answer',async()=>{
  const gate=new PreviewGate(()=>true,async()=>{throw Error('offline')})
  assert.equal(await gate.prepare(scope,[note],'anything','en')(assert.fail),false)
  assert.equal(gate.prepare(scope,[note],'','en'),undefined)
})

test('late preview cancels before rendering and never releases on timer alone',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  let renders=0
  const gate=new PreviewGate(()=>true,async()=>{renders++;return audio})
  const stale=gate.nearDeadline(scope,[note],'meeting','en',500)
  t.mock.timers.tick(439)
  gate.cancel()
  t.mock.timers.tick(100)
  assert.equal(await stale(assert.fail),false)
  assert.equal(renders,0)
  const commit=gate.nearDeadline(scope,[note],'meeting','en',500)
  t.mock.timers.tick(440)
  assert.equal(renders,1)
  t.mock.timers.tick(60)
  assert.equal(await commit(play),true)
  assert.equal(await commit(assert.fail),false)
  assert.equal(renders,1)
})
