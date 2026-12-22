import test from 'node:test'
import assert from 'node:assert/strict'
import { answer,writing,pairs } from '../scripts/seven-paired.ts'
import { probes } from '../scripts/seven-context-bank.ts'
import { formatCollaboration } from '../src/qwen.ts'
import type { Job } from '../src/seven.ts'

test('Matched readers see the acquired packet and only the assigned history',()=>{
  assert.equal(new Set(pairs).size,10)
  for(const [i,p] of probes.entries()){
    const data={received:[],plan:'omitted',required:p.required}
    const request=(arm:string)=>JSON.parse(formatCollaboration(writing(i,data,arm)).messages[1].content)
    const fresh={objective:p.world.goal,documents:p.world.notes,received:[]}
    assert.deepEqual(request('reader'),fresh)
    assert.deepEqual(request('alternate'),fresh)
    assert.deepEqual(request('personal'),{...fresh,earlierWork:p.history})
    assert.deepEqual(request('unrelated'),{...fresh,earlierWork:p.unrelated})
  }
  assert.throws(()=>writing(0,{received:[{id:'vera',position:'contribute',passages:['unknown']} ]},'reader'))
})
test('Choice control rejects undeclared action, extra field or scratch text',()=>{
  const job:Job={stage:'choose',input:{available:[{id:'m'}]}}
  const valid={next:'ask_m',plan:'plan',why:'test',missing:'cost'}
  assert.deepEqual(answer(job,JSON.stringify(valid)),valid)
  for(const change of [{next:'ask_n'},{other:''},{why:'<think>'},{plan:3}]){
    assert.throws(()=>answer(job,JSON.stringify({...valid,...change})))
  }
})
