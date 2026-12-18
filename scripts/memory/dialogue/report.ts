import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {compare} from '../score.ts'
import {checks,episodes} from './cases.ts'
import type {extraction,grade} from './grade.ts'

const arms=['original','learned','reviewed','supplied'] as const
type Arm=typeof arms[number]
const phases=['write',...arms] as const
type Cost={calls:number,completed:number,input:number,output:number,ms:number}
type Write=ReturnType<typeof extraction>&{accepted:boolean,invalid:boolean}
type Read=ReturnType<typeof grade>
type Result={writes:Write[],reads:Record<Arm,Read>[],encoders:Record<string,unknown>[]}
type Report={protocol:string,modelId:string,effort:string,elapsedMs:number,
  usage:{promptTokens:number,completionTokens:number,maxCompletion:number,completed:number},
  costs:Record<typeof phases[number],Cost>,results:Result[]}
export const referencePath='benchmarks/memory-dialogue-v1.json'
const fields=(value:object,expected:string)=>assert.deepEqual(Object.keys(value).sort(),expected.split(' ').sort())
const ints=(v:object)=>assert(Object.values(v).every(n=>Number.isSafeInteger(n)&&n>=0))
const flags=(v:object,expected:string)=>{
  fields(v,expected)
  assert(Object.values(v).every(b=>typeof b==='boolean'))
}
export function protocol(){
  const hash=createHash('sha256')
  for(const name of ['cases.ts','grade.ts','store.ts','live.ts','../retrieval.ts','../embedding.mjs','../../../src/qwen.ts'])
    hash.update(readFileSync(new URL(name,import.meta.url)))
  return hash.digest('hex')
}
export function validate(data:Report,partial=false){
  fields(data,'protocol modelId effort elapsedMs usage costs results')
  assert.equal(data.modelId,'Qwen3.5-4B-Q4_K_M')
  assert.equal(data.effort,'off')
  assert.match(data.protocol,/^[a-f0-9]{64}$/)
  assert(Number.isSafeInteger(data.elapsedMs)&&data.elapsedMs>0)
  const n=data.results.length
  assert(n>0&&n<=episodes.length&&(partial||n===episodes.length))
  fields(data.usage,'promptTokens completionTokens maxCompletion completed')
  ints(data.usage)
  assert(data.usage.maxCompletion<=192)
  fields(data.costs,phases.join(' '))
  for(const result of data.results){
    fields(result,'writes reads encoders')
    assert.equal(result.encoders.length,2)
    for(const encoder of result.encoders){
      fields(encoder,'model revision version count loadMs encodeAndCloseMs')
      assert.equal(encoder.model,'nomic-ai/nomic-embed-text-v1')
      assert.equal(encoder.revision,'3ac47f125a41961d13b397d0332866be2f9152e1')
      assert.equal(encoder.version,'4.3.0')
      ints({count:encoder.count,load:encoder.loadMs,encode:encoder.encodeAndCloseMs})
    }
    assert.equal(result.writes.length,8)
    for(const w of result.writes){
      flags(w,'operation value effective target link exact accepted invalid')
      assert.equal(w.exact,w.operation&&w.value&&w.effective&&w.target&&w.link)
      if(w.invalid)assert(!w.exact&&!w.accepted)
    }
    assert.equal(result.reads.length,10)
    for(const r of result.reads){
      fields(r,arms.join(' '))
      for(const arm of arms){
        const a=r[arm]
        flags(a,'present cited asked answer supported ok unsupported invalid')
        assert.equal(a.ok,a.answer&&a.cited&&a.supported)
        if(a.cited)assert(a.present)
        if(a.ok)assert(!a.invalid&&!a.unsupported)
      }
      assert(r.supplied.present)
    }
  }
  for(const phase of phases){
    const c=data.costs[phase]
    fields(c,'calls completed input output ms')
    ints(c)
    assert.equal(c.calls,n*(phase==='write'?8:10))
    const invalid=data.results.reduce((total,row)=>total+(phase==='write'?
      row.writes.filter(w=>w.invalid).length:row.reads.filter(r=>r[phase].invalid).length),0)
    assert.equal(c.completed+invalid,c.calls)
  }
  const total=(key:keyof Cost)=>phases.reduce((sum,p)=>sum+data.costs[p][key],0)
  assert.equal(total('input'),data.usage.promptTokens)
  assert.equal(total('output'),data.usage.completionTokens)
  assert.equal(total('completed'),data.usage.completed)
  return data
}
export function summarize(data:Report){
  const n=data.results.length
  const rows=data.results.flatMap((r,i)=>r.reads.map((a,j)=>({...a,p:checks(episodes[i])[j]})))
  const writes=data.results.flatMap(r=>r.writes)
  const truth=(arm:Arm)=>rows.map(r=>r[arm].ok)
  const vs=(a:Arm,b:Arm)=>({from:a,to:b,...compare(truth(a),truth(b))})
  const needed=rows.filter(r=>r.p.want.length>0)
  return {
    writers:Object.fromEntries((Object.keys(writes[0]) as (keyof Write)[]).map(k=>[k,writes.filter(w=>w[k]).length])),
    byTurn:Array.from({length:8},(_,j)=>data.results.filter(r=>r.writes[j].exact).length),
    summary:arms.map(arm=>({arm,total:rows.length,exact:truth(arm).filter(Boolean).length,
      phraseOrQuestion:rows.filter(r=>r[arm].answer).length,citations:rows.filter(r=>r[arm].cited).length,
      evidenceNeeded:needed.length,covered:needed.filter(r=>r[arm].present).length,
      askedWhenNeeded:rows.filter(r=>!r.p.answer&&r[arm].asked).length,
      unnecessary:rows.filter(r=>r.p.answer&&r[arm].asked).length,
      unsupported:rows.filter(r=>r[arm].unsupported).length,invalid:rows.filter(r=>r[arm].invalid).length})),
    breakdown:arms.map(arm=>{
      // First unmet scoring condition. Missing IDs can be caused by either
      // extraction or retrieval. Correct IDs do not prove faithful wording.
      const bucket=rows.map(({[arm]:r})=>r.invalid?'invalid':!r.present?'missing':
        !r.answer?'decision':!r.cited?'attribution':!r.supported?'unbacked':'pass')
      const count=(label:string)=>bucket.filter(b=>b===label).length
      return {arm,invalid:count('invalid'),missing:count('missing'),decision:count('decision'),
        attribution:count('attribution'),unbacked:count('unbacked'),pass:count('pass')}
    }),
    issue:checks(episodes[0]).map(({group},i)=>({group,
      ...Object.fromEntries(arms.flatMap(a=>[
        [a+'Available',data.results.filter(r=>r.reads[i][a].present).length],
        [a+'Answer',data.results.filter(r=>r.reads[i][a].answer).length]
      ]))})),
    groups:checks(episodes[0]).map(({group},i)=>({group,total:n,
      ...Object.fromEntries(arms.map(a=>[a,data.results.filter(r=>r.reads[i][a].ok).length]))})),
    byOwner:data.results.map((r,i)=>({owner:i+1,...Object.fromEntries(arms.map(a=>[a,r.reads.filter(row=>row[a].ok).length]))})),
    pairs:[vs('original','learned'),vs('learned','reviewed'),vs('reviewed','supplied'),vs('original','reviewed')]
  }
}
export function load(path=referencePath,partial=false):Report{
  return validate(JSON.parse(readFileSync(path,'utf8')),partial)
}
if(import.meta.main){
  const path=process.argv[2]
  const data=load(path)
  console.log('Matches working protocol',protocol()===data.protocol)
  const report=summarize(data)
  console.log('Seconds',data.elapsedMs/1000,'writes',report.writers,'by turn',report.byTurn)
  for(const table of [report.summary,report.groups,report.breakdown,report.byOwner,report.pairs,data.costs])console.table(table)
  if(path){
    const base=load()
    assert.equal(base.protocol,data.protocol,'Different protocol. Keep these results separate.')
    const bits=(d:Report,a:Arm)=>d.results.flatMap(r=>r.reads.map(item=>item[a].ok))
    const outcomes=arms.map(arm=>({arm,...compare(bits(base,arm),bits(data,arm))}))
    console.table(outcomes)
    if(outcomes.some(row=>row.lost))process.exitCode=outcomes.some(row=>row.lost&&!row.gained)?1:2
  }
}
