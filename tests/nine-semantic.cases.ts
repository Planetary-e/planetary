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
