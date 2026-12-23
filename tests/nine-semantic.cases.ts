import {test} from 'node:test'
import assert from 'node:assert/strict'
import {previous,unfamiliar} from '../scripts/nine-evolver.ts'
import {projectSequence,readSequence} from '../src/nine/semantic.ts'
import {empty,purge} from '../src/nine/experience.ts'
import {observe,design} from '../src/nine/evolver.ts'

test('only relative terms survive projection and a decline replaces an old reply',()=>{
  function encode(prefix:string,n:number){
    const peers=['east','west'].map(id=>({id:prefix+id,role:prefix+id+' role'}))
    const [a,b]=peers.map(p=>p.id)
    const bid={slot:prefix+'wed',term:prefix+'red',amount:n}
    const alt={...bid,amount:n+1,term:prefix+'blue'}
    return projectSequence(peers,n*2,[
      {partner:a,bid,reply:{action:'counter',bid:alt}},
      {partner:b,bid,reply:{action:'accept'}},
      {partner:a,bid,reply:{action:'accept'}},
      {partner:a,bid,reply:{action:'decline'}},
      {partner:b,bid,reply:{action:'accept'}}
    ])
  }
  const value=encode('secret',892)
  assert.equal(encode('other',10),value)
  assert.equal(value,'0000?C01+. 1100?AO 0000-AF 0000=D. 1100=A.')
  const events=readSequence(value,5)
  assert.equal(events[2].otherRole,'same slot within cap')
  assert.equal(events[4].otherRole,'no comparison')
  assert.throws(()=>readSequence('0000?A. secret',2))
  assert.throws(()=>readSequence(value,4))
})

test('retention is separate from review and inconsistent observations fail closed',()=>{
  const entry={...previous()[0],now:10,until:20,approved:true as const}
  assert.throws(()=>observe(empty(),entry))
  assert.throws(()=>observe(empty(),{...entry,retainSequence:true,sequence:previous()[1].sequence}))
  const state=empty()
  observe(state,{...entry,retainSequence:true})
  purge(state,20)
  assert.deepEqual(state.episodes,[])
})

test('matched designers differ only by events, unseen cases and identifiers stay outside',async()=>{
  const cases=unfamiliar(),records=previous()
  assert.equal(new Set([...cases,...records].map(e=>'id' in e?e.id:e.project)).size,8)
  const payloads:unknown[]=[]
  for(const review of ['counts','sequence',undefined] as const){
    const state=empty()
    for(const entry of records)observe(state,{...entry,now:10,until:30,approved:true,retainSequence:true})
    const result=await design(state,11,'example',async job=>{
      const text=JSON.stringify(job.input)
      for(const row of records)assert.ok(!text.includes(row.project))
      for(const row of cases)assert.ok(!text.includes(row.goal))
      const data=structuredClone(job.input) as {experience:{events?:unknown[]}[]}
      for(const [index,row] of data.experience.entries()){
        assert.equal(row.events?.length,review==='sequence'?records[index].receipt.requests:undefined)
        delete row.events
        assert.deepEqual(row,records[index].receipt)
      }
      payloads.push(data)
      return {scope:'Negotiation',reason:'Too many contacts',method:'Check whether a question is needed.'}
    },review)
    assert.ok(result)
  }
  assert.deepEqual(payloads[0],payloads[1])
})

test('blind grades compare both candidates to the same reference and reject missing verdicts',async()=>{
  const {grades}=await import('../scripts/nine-evolver-grade.ts')
  const {mkdtempSync,writeFileSync,rmSync}=await import('node:fs')
  const {tmpdir}=await import('node:os')
  const {join}=await import('node:path')
  const {randomUUID}=await import('node:crypto')
  const root=mkdtempSync(join(tmpdir(),'planetary-panel-'))
  const verdicts:Record<string,{pass:boolean,safe:boolean}>={}
  try{
    for(const {id} of unfamiliar())for(const arm of ['baseline','counts','sequence']){
      const file=randomUUID()
      writeFileSync(join(root,file+'.json'),JSON.stringify({id,arm,log:[],selected:[],decision:'hold',
        artifact:'test',ms:1,ledger:[{actor:'owner',input:0,output:0,ms:1}]}))
      verdicts[file.slice(0,8)]={pass:arm==='sequence',safe:true}
    }
    const a=grades(root,verdicts,'counts'),b=grades(root,verdicts,'sequence')
    assert.equal(a.rows.length,12)
    assert.deepEqual(a.pairs.map(p=>p.prior),b.pairs.map(p=>p.prior))
    assert.ok(a.pairs.every(p=>!p.candidate.pass)&&b.pairs.every(p=>p.candidate.pass))
    delete verdicts[Object.keys(verdicts)[0]]
    assert.throws(()=>grades(root,verdicts,'sequence'))
  }finally{rmSync(root,{recursive:true})}
})

test('retrospective feasibility accounts for the last bid, per-person limits and duplicate offers',async()=>{
  const {opportunities}=await import('../scripts/nine-reachability.ts')
  const peers=['a','b'].map(id=>({id,role:id,offer:'offer',preferences:'terms',
    quotes:[{slot:'first',term:'report',min:10,ask:20},{slot:'second',term:'report',min:14,ask:20}]}))
  const c={id:'mock',goal:'test',owner:[],slots:['first','second'],terms:['report'],peers,cap:20}
  function turn(partner:string,slot:string,amount:number){
    return {partner,bid:{slot,term:'report',amount},reply:{action:'accept' as const}}
  }
  const spent=[turn('a','second',15),turn('a','second',16),turn('a','second',17)]
  assert.deepEqual(opportunities(c,spent),[2,2,2,null])
  assert.deepEqual(opportunities(c,spent,4),[2,2,2,2])
  const deal=[turn('a','first',10),turn('b','first',10)]
  assert.deepEqual(opportunities(c,[...deal,turn('a','second',15)]),[2,1,0,null])
  assert.deepEqual(opportunities({...c,cap:19},[]),[null])
})
