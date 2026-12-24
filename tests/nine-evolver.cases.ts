import {test} from 'node:test'
import assert from 'node:assert/strict'
import {training} from '../scripts/nine-evolver.ts'
import {empty,inspect,adopt,recall,forget,compare,share} from '../src/nine/experience.ts'
import {observe,design,guidance,assess} from '../src/nine/evolver.ts'

const model='example',now=10
const proposal={scope:'Negotiation',reason:'Too many contacts',method:'Check whether a question is needed.'}
test('Evolver uses authorized receipt counts only, and the same observations cannot repeatedly spend',async()=>{
  const state=empty()
  const records=training()
  assert.deepEqual(records.map(e=>e.receipt.requests),[5,6,6,6])
  assert.deepEqual(records.map(e=>e.receipt.afterAgreement),[0,0,2,1])
  for(const entry of records)observe(state,{...entry,now,until:100,approved:true})
  const result=await design(state,now,model,async job=>{
    assert.equal(job.stage,'evolve')
    assert.deepEqual((job.input as {experience:unknown}).experience,records.map(r=>r.receipt))
    return proposal
  })
  assert.ok(result)
  assert.equal(await design(state,now,model,async()=>assert.fail()),undefined)
  assert.equal(guidance(state,now,model),undefined)
  assert.equal(guidance(state,now,model,result.version)?.method,proposal.method)
  assert.throws(()=>guidance(state,now,'other-model',result.version))
  assert.throws(()=>adopt(state,{version:result.version,model,now,approved:true,proposal}))
})

async function pending(){
  const state=empty()
  for(const entry of training())observe(state,{...entry,now,until:100,approved:true})
  const {version}=(await design(state,now,model,async()=>proposal))!
  const pairs=['a','b','c','d'].map(id=>({id,safe:true,
    prior:{pass:true,requests:5,calls:11},candidate:{pass:true,requests:4,calls:9}}))
  return {state,version,pairs}
}

test('no effect, higher cost, regression or unsafe evidence retires a proposal',async()=>{
  for(const outcome of ['tie','extra','loss','unsafe']){
    const {state,version,pairs}=await pending()
    if(outcome==='tie')for(const p of pairs)p.candidate=p.prior
    if(outcome==='extra')pairs[0].candidate.calls=30
    if(outcome==='loss')pairs[0].candidate.pass=false
    if(outcome==='unsafe')pairs[1].safe=false
    assess(state,now,model,version,pairs)
    assert.equal(inspect(state,now).methods[0].status,'retired')
    assert.throws(()=>adopt(state,{version,model,now,approved:true,proposal}))
    assert.equal(await design(state,now,model,async()=>assert.fail()),undefined)
  }
})

test('verified advisory changes require exact owner approval, stay scoped and stop at regression',async()=>{
  const {state,version,pairs}=await pending()
  assert.throws(()=>compare(state,{now,model,version,trial:{id:'fake',safe:true,prior:false,candidate:true}}))
  assert.throws(()=>assess(state,now,model,version,pairs.slice(1)))
  assert.throws(()=>assess(state,now,model,version,[pairs[0],...pairs.slice(0,3)]))
  assert.throws(()=>assess(state,now,model,version,[{...pairs[0],id:'orchard'},...pairs.slice(1)]))
  assert.equal(assess(state,now,model,version,pairs).saved,4)
  assert.equal(guidance(state,now,model),undefined)
  assert.throws(()=>adopt(state,{version,model,now,approved:true,proposal:{...proposal,method:'Something else'}}))
  adopt(state,{version,model,now,approved:true,proposal})
  assert.equal(guidance(state,now,model)?.method,proposal.method)
  assert.equal(guidance(state,now,'different'),undefined)
  assert.deepEqual(recall(state,{now,goal:'Negotiation coordinator',visible:[],model,
    personal:true,relationships:true,methods:true}),{})
  assert.throws(()=>share(state,{now,version,approved:true,publicOnly:true,from:'a',to:'b',scope:proposal.scope,method:proposal.method}))
  const copy=structuredClone(state)
  forget(copy,'garden')
  assert.equal(guidance(copy,now,model),undefined)
  assert.equal(guidance(structuredClone(state),100,model),undefined)
  assess(state,now,model,version,[{...pairs[0],id:'later',candidate:{...pairs[0].candidate,pass:false}}])
  assert.equal(guidance(state,now,model),undefined)
})

for(const sequence of [false,true])test('pending design, isolation, adoption and reversal across restarts with '+(sequence?'events':'counts'),{
  skip:process.platform!=='darwin'||!process.env.RESONANCE_DEPENDENCIES
}, async()=>{
  const {learningProject}=await import('../scripts/nine-learning.ts')
  const {resident}=await import('../scripts/nine-round.ts')
  const {profile}=await import('../scripts/nine-evolver.ts')
  const {mkdtempSync,rmSync}=await import('node:fs')
  const home=mkdtempSync('/private/tmp/planetary-nine-test-')
  const peers=['a','b'].map(id=>({id,role:id,offer:'An offer',preferences:'Private terms',
    quotes:[{slot:'first',term:'report',min:10,ask:20}]}))
  const until=Date.now()+120000
  let designs=0,applied=false
  const mock=async(job:import('../src/seven.ts').Job)=>{
    const data=job.input as {actingAs:string,procedure?:typeof proposal,log:unknown[]}
    const o={partner:'',slot:'',term:'',amount:'',artifact:'',action:''}
    if(data.actingAs==='coordinator'){
      if(data.procedure)applied=true
      const i=data.log.length
      if(i<3)Object.assign(o,{action:'offer',partner:i===1?'b':'a',slot:'first',term:'report',amount:String(12+i)})
      else Object.assign(o,{action:'finish',partner:'a,b',artifact:'A conditional pair.'})
    }else{
      assert.equal(data.procedure,undefined)
      o.action='accept'
    }
    return {raw:JSON.stringify(o),input:1,output:1}
  }
  const run=(id:string)=>learningProject({id,goal:'A synthetic negotiation',owner:['Private input'],
    peers,terms:['report'],slots:['first'],cap:36},home,mock,{
    approved:true,until,project:id,...(sequence&&{retainSequence:true}),design:{
      approved:true,until,...(sequence&&{review:'sequence'}),request:async job=>{
      designs++
      assert.equal(job.stage,'evolve')
      const rows=(job.input as {experience:{events?:unknown[]}[]}).experience
      assert.ok(rows.every(r=>sequence?r.events?.length===3:r.events===undefined))
      assert.doesNotMatch(JSON.stringify(job.input),/Private|"first"|testcase/)
      return {raw:JSON.stringify(proposal),input:1,output:1}
    }}})
  const control=async(op:import('../src/nine/node.ts').Op)=>{
    const worker=resident(home,'owner',async()=>assert.fail(),AbortSignal.timeout(10000))
    try{
      await worker.run({kind:'open',profile},Date.now())
      return await worker.run(op,Date.now())
    }finally{await worker.close()}
  }
  try{
    assert.equal((await run('testcase-a')).learning,'observed')
    assert.equal(designs,0)
    const b=await run('testcase-b')
    assert.equal(b.learning,'pending')
    assert.equal(designs,1)
    assert.equal(applied,false)
    const version=b.pending!.version
    const {pairs}=await pending()
    await control({kind:'assess',version,pairs})
    await control({kind:'adopt',version,proposal,approved:true})
    await run('testcase-c')
    assert.equal(applied,true)
    await control({kind:'rollback',version})
    applied=false
    await run('testcase-d')
    assert.equal(applied,false)
  }finally{rmSync(home,{recursive:true})}
})

test('coverage records alternatives and early concentration without identifying people or quoting prices',async()=>{
  const {performanceReceipt}=await import('../src/nine/performance.ts')
  const directory=[{id:'one',role:'chef'},{id:'other',role:'chef'},{id:'third',role:'driver'}]
  const bid={slot:'day',amount:179}
  const receipt=performanceReceipt(directory,400,[
    {partner:'one',bid,reply:{action:'counter',bid:{slot:'night'}}},
    {partner:'other',bid,reply:{action:'accept'}},
    {partner:'third',bid,reply:{action:'accept'}},
    {partner:'one',bid,reply:{action:'decline'}}
  ],'finish',9)
  assert.deepEqual(receipt.coverage,{requestsBeforeSecondRole:2,slotsOffered:1,untriedCounterSlots:1})
  assert.equal(receipt.afterAgreement,1)
  assert.doesNotMatch(JSON.stringify(receipt),/one|other|third|chef|driver|179|day|night/)
  const state=empty()
  const extra={...receipt.coverage,message:'private'}
  assert.throws(()=>observe(state,{now,until:80,approved:true,project:'x',receipt:{...receipt,coverage:extra}}))
})
