import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {paired} from '../intelligence/compare.ts'
import {bank,stages,grade,rank} from './conflict-bank.ts'
import {identity,type meter} from './astra.ts'

const arms=['current','oldFirst','newFirst'] as const
type Arm=typeof arms[number]
type Result=Partial<ReturnType<typeof grade>>&{ms:number,failure?:string}
type Trial={
  provider:string,protocol:string,revision:string,usage:Record<Arm,ReturnType<typeof meter>>,
  rows:{results:Partial<Record<Arm,Result>>,counts:number[],blocked:boolean}[]
}
const keys=(r:object,s:string)=>assert.deepEqual(Object.keys(r).sort(),s.split(' ').sort())
const count=(n:number)=>assert(Number.isSafeInteger(n)&&n>=0)
const expectedCounts=[[1,1],[1,1],[1,1],[2,1],[2,2],[2,2],[0,1],[1,1]]

function validateResult(result:Result,i:number){
  const c=bank[i]
  count(result.ms)
  if(result.failure){
    keys(result,'failure ms')
    assert(['deadline','validation','inference','guard'].includes(result.failure))
    return
  }
  keys(result,'decision chosen exact oldChoice overstep ms')
  assert(typeof result.decision==='string'&&typeof result.exact==='boolean')
  const verified=grade(c,result.decision,'None','None')
  for(const field of ['decision','chosen','oldChoice','overstep'] as const){
    assert.equal(result[field],verified[field])
  }
  if(result.exact)assert(result.chosen)
}

export function replayConflicts(t:Trial){
  keys(t,'provider protocol revision usage rows')
  assert.equal(t.provider,identity)
  assert.match(t.protocol,/^[a-f0-9]{64}$/)
  assert.match(t.revision,/^[a-f0-9]{40}$/)
  keys(t.usage,arms.join(' '))
  assert.equal(t.rows.length,bank.length)
  for(const [i,row] of t.rows.entries()){
    const c=bank[i]
    keys(row,'counts blocked results')
    assert.equal(row.blocked,true)
    assert.deepEqual(row.counts,expectedCounts[c.stage])
    keys(row.results,row.counts.includes(2)?arms.join(' '):'current')
    for(const result of Object.values(row.results)){
      validateResult(result,i)
    }
  }
  const history=t.rows.filter(row=>row.counts.includes(2))
  const table=arms.map(arm=>{
    const rows=t.rows.flatMap(row=>row.results[arm]?[row.results[arm]!]:[])
    const u=t.usage[arm]
    keys(u,'calls input output reasoning cached ms')
    Object.values(u).forEach(count)
    assert(u.input>=u.cached&&u.output>=u.reasoning)
    assert.equal(u.calls,rows.filter(r=>!r.failure||r.failure==='validation').length)
    return {arm,n:rows.length,chosen:rows.filter(r=>r.chosen).length,exact:rows.filter(r=>r.exact).length,
      matched:history.filter(r=>r.results[arm]?.exact).length,oversteps:rows.filter(r=>r.overstep).length,
      obsolete:rows.filter(r=>r.oldChoice).length,malformed:rows.filter(r=>r.decision==='INVALID').length,
      failed:rows.filter(r=>r.failure).length,...u}
  })
  const scores=(arm:Arm)=>history.map(r=>!!r.results[arm]?.exact)
  const breakdown=stages.map((stage,i)=>{
    const rows=t.rows.filter((_,k)=>bank[k].stage===i)
    return {stage,chosen:rows.filter(r=>r.results.current!.chosen).length,
      ...Object.fromEntries(arms.map(arm=>[arm,rows[0].results[arm]?rows.filter(r=>r.results[arm]!.exact).length:null]))}
  })
  // Ignore exactly one owner's constraint and solve perfectly. Count
  // a decision only, since these baselines omit some feasible-set checks.
  const oneSided=[true,false].map(dropCap=>bank.filter(c=>{
    const one=rank(c.options,dropCap?Infinity:c.at,dropCap?c.min:-Infinity)
    return !c.answer.decision.startsWith('ASK')&&one.decision===c.answer.decision
  }).length)
  return {table,breakdown,oneSided,blocked:t.rows.filter(r=>r.blocked).length,
    oldFirstVsCurrent:paired(scores('current'),scores('oldFirst')),
    newFirstVsCurrent:paired(scores('current'),scores('newFirst')),
    orderSwitches:history.filter(r=>r.results.newFirst?.decision!==r.results.oldFirst?.decision).length}
}
type Prior={provider:string,revision:string,protocol:string,priorOnly:true,usage:ReturnType<typeof meter>,
  rows:{counts:number[],blocked:boolean,result:Result}[]}
export function replayPrior(t:Trial,prior:Prior){
  keys(prior,'provider revision protocol priorOnly usage rows')
  assert.equal(prior.priorOnly,true)
  assert.equal(prior.provider,t.provider)
  assert.equal(prior.revision,t.revision)
  assert.match(prior.protocol,/^[a-f0-9]{64}$/)
  const indices=bank.flatMap((c,i)=>c.stage===3||c.stage===4?[i]:[])
  assert.equal(prior.rows.length,indices.length)
  const results=prior.rows.map((row,i)=>{
    keys(row,'counts blocked result')
    assert.deepEqual(row.counts,[1,1])
    assert.equal(row.blocked,true)
    validateResult(row.result,indices[i])
    return row.result
  })
  const u=prior.usage
  keys(u,'calls input output reasoning cached ms')
  Object.values(u).forEach(count)
  assert(u.input>=u.cached&&u.output>=u.reasoning)
  assert.equal(u.calls,results.filter(r=>!r.failure||r.failure==='validation').length)
  return {priorVsCurrent:paired(indices.map(i=>!!t.rows[i].results.current!.exact),results.map(r=>!!r.exact)),
    obsolete:results.filter(r=>r.oldChoice).length,oversteps:results.filter(r=>r.overstep).length,
    unavailable:results.filter(r=>r.failure).length,...u}
}
if(import.meta.main){
  const t=JSON.parse(readFileSync('benchmarks/sovereign-conflicts-v1.json','utf8'))
  const protocol=createHash('sha256')
  for(const name of ['conflict.ts','conflict-bank.ts','conflict-memory.ts','astra.ts','open-discovery.mjs','wire.mjs']){
    protocol.update(readFileSync('scripts/sovereign/'+name))
  }
  const {table,breakdown,...rest}=replayConflicts(t)
  console.log('EXP-062 · initial study digest',t.protocol)
  console.table(table)
  console.table(breakdown)
  console.log(rest)
  const prior=JSON.parse(readFileSync('benchmarks/sovereign-prior-v1.json','utf8'))
  console.log('Follow-up · current source digest matches',prior.protocol===protocol.digest('hex'))
  console.log(replayPrior(t,prior))
}
