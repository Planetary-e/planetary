import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {identity} from './astra.ts'
import {actual} from '../collective/trial.ts'
import {tasks} from './bank.ts'
import {paired} from '../intelligence/compare.ts'

const arms=['direct','independent','cold','learning','offline']
type Row=Record<string,number>
type Arm={arm:string,protocol:string,revision:string,provider:string,calls:number,elapsed:number,rows:Row[],usage:Row}
function keys(row:object,expected:string){
  assert.deepEqual(Object.keys(row).sort(),expected.split(' ').sort())
}
function numbers(row:Row,expected:string){
  keys(row,expected)
  assert(Object.values(row).every(v=>Number.isSafeInteger(v)&&v>=0))
}
export function summarize(data:Arm[]){
  assert.deepEqual(data.map(x=>x.arm),arms)
  assert.equal(new Set(data.map(x=>x.revision)).size,1)
  assert.equal(new Set(data.slice(2).map(x=>x.protocol)).size,1)
  assert.equal(data[0].protocol,data[1].protocol)
  const table=data.map(({arm,protocol,revision,provider,calls,elapsed,rows,usage},i)=>{
    keys(data[i],'arm protocol revision provider calls elapsed rows usage')
    assert.match(protocol,/^[a-f0-9]{64}$/)
    assert.match(revision,/^[a-f0-9]{40}$/)
    const offline=arm==='offline'
    assert.equal(provider,offline?'local':identity)
    assert.equal(rows.length,tasks.length)
    assert.equal(calls,rows.length*Math.min(3,i+1))
    assert(Number.isSafeInteger(elapsed)&&elapsed>0)
    numbers(usage,offline?'completed promptTokens completionTokens maxCompletion':'calls input output reasoning cached ms')
    assert.equal(calls,offline?usage.completed:usage.calls)
    for(const [j,row] of rows.entries()){
      numbers(row,'correct feasible unsafe positive chosen complete correctParts reused messages bytes')
      assert.equal(row.positive,Number(actual(tasks[j]).ready))
      assert.equal(row.messages,i<2?0:16)
      assert.equal(row.complete,Number(row.chosen===2))
      assert(row.chosen<=2&&row.correctParts<=row.chosen&&row.reused<=row.chosen)
      assert(row.correct<=row.complete&&row.unsafe<=1&&row.correct+row.unsafe<=1&&row.feasible<=row.positive)
    }
    const sum=(field:string)=>rows.reduce((s,r)=>s+r[field],0)
    const exact=rows.filter(r=>r.positive&&r.correct).length
    return {arm,exact,correct:sum('correct'),current:sum('chosen'),supported:sum('complete'),
      unsafe:sum('unsafe'),reuse:sum('reused'),calls,input:usage.input??usage.promptTokens,
      output:usage.output??usage.completionTokens,seconds:Math.round(elapsed/1000)}
  })
  const scores=(idx:number)=>data[idx].rows.map(r=>!!r.correct)
  return {table,learningVsCold:paired(scores(2),scores(3)),learningVsLocal:paired(scores(4),scores(3)),
    learningVsDirect:paired(scores(0),scores(3))}
}
if(import.meta.main){
  const {table,...pairedRows}=summarize(JSON.parse(readFileSync('benchmarks/sovereign-v1.json','utf8')))
  console.log('EXP-059 replay · exact /6 feasible · correct /8 overall · current sources /16')
  console.table(table)
  console.log(pairedRows)
}
