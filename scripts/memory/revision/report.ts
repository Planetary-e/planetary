import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {checks,episodes} from '../dialogue/cases.ts'
import type {extraction,grade} from '../dialogue/grade.ts'
import {load} from '../dialogue/report.ts'
import {compare} from '../score.ts'
import {fresh} from './fresh.ts'
import {fingerprint} from './fingerprint.ts'
import {boundaries} from './boundaries.ts'
import type {cost} from './inference.ts'

type Cost=ReturnType<typeof cost>
type Extraction=ReturnType<typeof extraction>
type Write=Extraction&{invalid:boolean}
const arms=['control','mapped','verified'] as const
type Arm=typeof arms[number]
type Read=Record<Arm,ReturnType<typeof grade>>&{deleted:Record<Arm,boolean>}
type Owner={writes:{raw:Write,candidate:Extraction,admitted:boolean,baseline:boolean}[],reads:Read[]}
type Trial={protocol:string,modelId:string,elapsedMs:number,costs:Record<'write'|'control'|'revised',Cost>,results:Owner[]}
type Effort={protocol:string,meter:Cost,results:Write[][]}
const fields=(o:object,names:string)=>assert.deepEqual(Object.keys(o).sort(),names.split(' ').sort())
const flags=(o:object,names:string)=>{
  fields(o,names)
  for(const v of Object.values(o))assert.equal(typeof v,'boolean')
}
function meter(c:Cost,n:number,failures:number,max:number){
  fields(c,'calls completed input output ms')
  assert(Object.values(c).every(v=>Number.isSafeInteger(v)&&v>=0))
  assert.equal(c.calls,n)
  assert.equal(c.completed,n-failures)
  assert(c.output<=c.completed*max)
}
function writer(w:Extraction,raw:boolean){
  flags(w,'operation value effective target link exact'+(raw?' invalid':''))
  assert.equal(w.exact,w.operation&&w.value&&w.effective&&w.target&&w.link)
  if(raw&&(w as Write).invalid)assert(!w.exact)
}
function list<T>(a:T[],n:number){
  assert(Array.isArray(a))
  assert.equal(a.length,n)
}
export function validate(data:Trial,thinking:Effort){
  // The shared adapter gained a second model after EXP-067. Only the exact
  // archived Qwen pair can replay across this change. Every new measurement
  // still needs both current protocol fingerprints.
  const archived=createHash('sha256').update(JSON.stringify([data,thinking])).digest('hex')===
    '50e1a30e456c42a8daf2d97968885c37dea2fea743472f5e136b7f48b74e3a0e'
  if(!archived){
    assert.equal(data.protocol,fingerprint('live'))
    assert.equal(thinking.protocol,fingerprint('effort'))
  }
  fields(data,'protocol modelId elapsedMs costs results')
  assert.equal(data.modelId,'Qwen3.5-4B-Q4_K_M')
  assert(Number.isSafeInteger(data.elapsedMs)&&data.elapsedMs>0)
  fields(data.costs,'write control revised')
  fields(thinking,'protocol meter results')
  list(thinking.results,fresh.length)
  for(const ws of thinking.results){
    list(ws,8)
    for(const w of ws)writer(w,true)
  }
  meter(thinking.meter,fresh.length*8,thinking.results.flat().filter(w=>w.invalid).length,448)
  list(data.results,episodes.length+fresh.length)
  for(const owner of data.results){
    fields(owner,'writes reads')
    list(owner.writes,8)
    list(owner.reads,10)
    for(const w of owner.writes){
      fields(w,'raw candidate admitted baseline')
      writer(w.raw,true)
      writer(w.candidate,false)
      assert(typeof w.admitted==='boolean'&&typeof w.baseline==='boolean')
      if(w.raw.invalid)assert(!w.admitted&&!w.baseline&&!w.candidate.exact)
    }
    for(const [i,row] of owner.reads.entries()){
      fields(row,'control mapped verified deleted')
      flags(row.deleted,arms.join(' '))
      for(const arm of arms){
        const r=row[arm]
        flags(r,'present cited asked answer supported ok unsupported invalid')
        assert.equal(r.ok,r.answer&&r.cited&&r.supported)
        if(r.cited)assert(r.present)
        if(r.ok)assert(!r.invalid&&!r.unsupported)
        if(r.invalid)assert(!r.cited&&!r.answer&&!r.asked&&!r.unsupported)
        if(row.deleted[arm])assert(checks(episodes[0])[i].forgotten)
      }
      assert.equal(row.mapped.present,row.verified.present)
      if(row.mapped.invalid)assert(row.verified.invalid)
    }
  }
  const writes=data.results.flatMap(o=>o.writes),reads=data.results.flatMap(o=>o.reads)
  meter(data.costs.write,writes.length,writes.filter(w=>w.raw.invalid).length,192)
  meter(data.costs.control,reads.length,reads.filter(r=>r.control.invalid).length,192)
  meter(data.costs.revised,reads.length,reads.filter(r=>r.mapped.invalid).length,192)
  return {data,thinking}
}

export function replay(path='benchmarks/memory-revision-v1.json',effort='benchmarks/memory-effort-v1.json'){
  const parse=(name:string)=>JSON.parse(readFileSync(name,'utf8'))
  return validate(parse(path),parse(effort))
}
const count=(bits:boolean[])=>bits.filter(Boolean).length
export function summary(owners:Owner[]){
  const rows=owners.flatMap(o=>o.reads),writes=owners.flatMap(o=>o.writes)
  const probes=checks(episodes[0])
  const strict=(arm:Arm)=>rows.map(r=>r[arm].ok)
  return {
    pairs:{
      extraction:compare(writes.map(w=>w.raw.exact),writes.map(w=>w.candidate.exact)),
      admittedExact:compare(writes.map(w=>w.raw.exact&&w.baseline),writes.map(w=>w.candidate.exact&&w.admitted)),
      handoffAndWriter:compare(strict('control'),strict('mapped')),
      verification:compare(strict('mapped'),strict('verified')),
      overall:compare(strict('control'),strict('verified')),
      withoutCitations:compare(rows.map(r=>r.control.answer),rows.map(r=>r.verified.answer))
    },
    reads:arms.map(arm=>({arm,...Object.fromEntries((['ok','answer','cited','present','unsupported','asked','invalid'] as const)
      .map(k=>[k,count(rows.map(r=>r[arm][k]))])),
      falseAsk:count(rows.map((r,i)=>!!probes[i%10].answer&&r[arm].asked)),
      wrongValue:count(rows.map(r=>r[arm].unsupported&&!r[arm].answer)),
      deleted:count(rows.map(r=>r.deleted[arm]))})),
    groups:probes.map((p,i)=>({group:p.group,...Object.fromEntries(arms.map(a=>[a,count(owners.map(o=>o.reads[i][a].ok))]))})),
    turns:owners[0].writes.map((_,i)=>({turn:i+1,...compare(owners.map(o=>o.writes[i].raw.exact),owners.map(o=>o.writes[i].candidate.exact)),
      admitted:count(owners.map(o=>o.writes[i].admitted))})),
    owners:owners.map(o=>compare(o.reads.map(r=>r.control.ok),o.reads.map(r=>r.verified.ok)))
  }
}
if(import.meta.main){
  assert([2,4].includes(process.argv.length))
  const {data,thinking}=replay(process.argv[2],process.argv[3])
  const legacy=data.results.slice(0,episodes.length),confirmation=data.results.slice(episodes.length)
  const prior=load().results
  console.log('EXP-066 versus rerun writer',compare(prior.flatMap(o=>o.writes.map(w=>w.exact)),legacy.flatMap(o=>o.writes.map(w=>w.raw.exact))))
  console.log('EXP-066 versus rerun',compare(prior.flatMap(o=>o.reads.map(r=>r.learned.ok)),legacy.flatMap(o=>o.reads.map(r=>r.control.ok))))
  for(const [name,owners] of Object.entries({legacy,confirmation})){
    console.log(name)
    for(const table of Object.values(summary(owners)))console.table(table)
    console.table([1,4,5,7].map(i=>({turn:i+1,...compare(owners.map(o=>o.writes[i].raw.target),
      owners.map(o=>o.writes[i].candidate.target))})))
  }
  const off=confirmation.flatMap(o=>o.writes.map(w=>w.raw)),medium=thinking.results.flat()
  console.table((['operation','value','effective','target','link','exact'] as const)
    .map(metric=>({metric,...compare(off.map(w=>w[metric]),medium.map(w=>w[metric]))})))
  console.table({...data.costs,medium:thinking.meter})
  console.log('Deliberate boundary probes, no model',boundaries())
  console.log('Main elapsed seconds',data.elapsedMs/1000)
  if(process.argv[2]){
    const baseline=replay()
    const bits=(t:Trial)=>t.results.flatMap(o=>o.reads.map(r=>r.verified.ok))
    const result=compare(bits(baseline.data),bits(data))
    console.log('Verified versus frozen',result)
    if(result.lost)process.exitCode=result.gained?2:1
  }
}
