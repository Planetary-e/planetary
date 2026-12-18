import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {modelId} from '../../src/qwen.ts'
import {paired} from '../intelligence/compare.ts'
import {actual,arms,type Arm,type Row} from './trial.ts'
import {episodes,stages} from './cases.ts'
import {candidates,type Hits} from './agents.ts'
import {subset,type probes} from './probes.ts'
import {followup,type transfer} from './transfer.ts'

export function hash(files:string[]){
  return createHash('sha256').update(files.map(f=>readFileSync(new URL(f,import.meta.url),'utf8')).join('\0')).digest('hex')
}
export const protocol=()=>({
  stamp:hash(['agents.ts','trial.ts','cases.ts','model.ts','discovery.mjs']),
  probeHash:hash(['probes.ts','../../src/overlap.ts']),followHash:hash(['transfer.ts'])
})
export const profile={version:1,modelId,effort:'high',context:16384,thinking:768,answer:192,cache:false,seed:0,temperature:0}
export type Study=ReturnType<typeof protocol>&{
  profile:typeof profile,matches:{revision:string,rows:Hits},results:Record<Arm,Row[]>,
  diag:Awaited<ReturnType<typeof probes>>,extra:Awaited<ReturnType<typeof transfer>>
}
function keys(row:object,fields:string){assert.deepEqual(Object.keys(row).sort(),fields.split(' ').sort())}
function numbers(row:object,fields:string,max=1){
  keys(row,fields)
  assert(Object.values(row).every(n=>Number.isSafeInteger(n)&&n>=0&&n<=max))
}
function meter(row:Row['cost'],n:number){
  numbers(row,'calls completed input output ms',Number.MAX_SAFE_INTEGER)
  assert(row.calls===n&&row.completed===n&&row.input>0&&row.output>0&&row.output<=960*n)
}
export function validate(data:Study){
  keys(data,'stamp probeHash followHash profile matches results diag extra')
  const {profile:used,matches,results,diag,extra,stamp,probeHash,followHash}=data
  assert.deepEqual(used,profile)
  assert.deepEqual({stamp,probeHash,followHash},protocol())
  keys(matches,'revision rows')
  assert.match(matches.revision,/^[0-9a-f]{40}$/)
  assert.equal(matches.rows.length,5)
  matches.rows.forEach((hits,i)=>{
    assert(hits.every(pair=>pair.length===2&&Number.isInteger(pair[0])&&pair[0]>=0&&pair[0]<10&&Number.isInteger(pair[1])&&pair[1]>=0&&pair[1]<=512))
    assert.deepEqual(candidates(matches.rows,i).map(p=>p[0]).sort(),[2*i,2*i+1])
  })
  keys(results,arms.join(' '))
  for(const name of arms){
    assert.equal(results[name].length,100)
    results[name].forEach(({cost,chosen,exactParts,recalled,questions,methodReads,writes,ownerActions,messages,bytes,...flags},i)=>{
      meter(cost,3)
      numbers(flags,'correct feasible unsafe complete bothParts computed positive declared')
      numbers({chosen,exactParts,recalled,questions},'chosen exactParts recalled questions',2)
      numbers({methodReads,writes},'methodReads writes',3)
      numbers({ownerActions,messages,bytes},'ownerActions messages bytes',100000)
      assert(flags.positive===Number(actual(episodes[i]).ready)&&flags.complete===Number(chosen===2))
      assert(questions+recalled===chosen&&exactParts<=chosen&&flags.bothParts===Number(exactParts===2))
      assert(!flags.correct||flags.complete&&!flags.unsafe)
    })
  }
  keys(diag,'rows filters cost checks')
  keys(extra,'rows cost')
  meter(diag.cost,400);meter(extra.cost,480)
  numbers(diag.checks,'completed promptTokens completionTokens maxCompletion',Number.MAX_SAFE_INTEGER)
  assert(diag.checks.completed===120&&diag.checks.maxCompletion<=960)
  assert(diag.rows.length===40&&diag.filters.length===40&&extra.rows.length===40)
  diag.filters.forEach(f=>numbers(f,'passed heldGap heldStop'))
  diag.rows.forEach(({targeted,broad,...r},i)=>{
    numbers(r,'positive base expanded direct keyed method reversed both overlap readable selective reopened plausible')
    numbers({targeted,broad},'targeted broad',2)
    assert.equal(r.positive,Number(actual(subset[i]).ready))
  })
  extra.rows.forEach(({narrow,context,plain,broad,...r},i)=>{
    numbers(r,'positive scoped summary expanded direct readable overlap')
    numbers({narrow,context,plain,broad},'narrow context plain broad',2)
    assert.equal(r.positive,Number(followup(i).target.ready))
  })
}
function sum<T extends Record<string,number>>(rows:T[]){
  return Object.fromEntries(Object.keys(rows[0]).map(k=>[k,rows.reduce((s,r)=>s+r[k],0)])) as Record<keyof T,number>
}
export function report(data:Study){
  validate(data)
  const {results,diag,extra}=data
  const exact=(name:Arm)=>results[name].filter(r=>r.positive).map(r=>!!r.correct)
  const summaries=arms.map(name=>{
    const rows=results[name],yes=rows.filter(r=>r.positive)
    const blocks=stages.map((stage,i)=>{
      const group=rows.filter((_,idx)=>episodes[idx].block===i)
      return [stage,{exact:group.filter(r=>r.positive&&r.correct).length,bothSources:group.filter(r=>r.complete).length,
        consultations:group.reduce((n,r)=>n+r.questions,0)}] as const
    })
    return [name,{...sum(rows.map(({cost,...r})=>r)),cost:sum(rows.map(r=>r.cost)),
      feasibleCases:sum(yes.map(({cost,...r})=>r)),lostAfterBothCorrect:yes.filter(r=>r.bothParts&&!r.correct).length,
      blocks:Object.fromEntries(blocks),vsNeither:paired(exact('neither'),exact(name)),vsSolo:paired(exact('solo'),exact(name)),
      vsManual:paired(exact('manual'),exact(name)),vsRelationships:paired(exact('relationships'),exact(name))}] as const
  })
  function contrasts<T extends Record<string,number>>(rows:T[],base:keyof T,fields:(keyof T)[]){
    const yes=rows.filter(r=>r.positive)
    return {all:sum(rows),feasible:sum(yes),paired:Object.fromEntries(fields.map(k=>[k,paired(yes.map(r=>!!r[base]),yes.map(r=>!!r[k]))]))}
  }
  return {profile,arms:Object.fromEntries(summaries),
    diagnostics:contrasts(diag.rows,'base',['expanded','direct','keyed','method','reversed','overlap','selective']),
    exactInputs:sum(diag.rows.filter(r=>r.positive&&r.both)),filters:sum(diag.filters),
    viableFilters:sum(diag.filters.filter((_,i)=>diag.rows[i].positive)),
    followup:contrasts(extra.rows,'summary',['expanded','direct','scoped','overlap']),
    diagnosticCost:[diag.cost,diag.checks,extra.cost]}
}
