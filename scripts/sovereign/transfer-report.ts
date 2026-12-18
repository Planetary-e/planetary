import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {paired} from '../intelligence/compare.ts'
import {identity,type meter} from './astra.ts'
import {teaching,transfer,spacingCheck,type Mode} from './transfer-bank.ts'
import type {score} from './transfer-score.ts'

const controls=['learning','cold','direct'] as const
type Control=typeof controls[number]
type Arm=Control|'teacher'
type Result=Partial<ReturnType<typeof score>>&{ms:number,failure?:string,strict?:boolean,separated?:boolean}
type Trial={provider:string,revision:string,protocol:string,usage:Record<Arm,ReturnType<typeof meter>>,rows:Record<Arm,Result>[]}
const keys=(r:object,s:string)=>assert.deepEqual(Object.keys(r).sort(),s.split(' ').sort())
const counter=(n:number)=>assert(Number.isSafeInteger(n)&&n>=0)

export function summarizeTransfer(t:Trial,spacing=false){
  keys(t,'provider protocol revision usage rows')
  assert.equal(t.provider,identity)
  assert.match(t.protocol,/^[a-f0-9]{64}$/)
  assert.match(t.revision,/^[a-f0-9]{40}$/)
  keys(t.usage,'teacher learning cold direct')
  const warmup=spacing?[]:teaching
  const cases=spacing?spacingCheck:transfer
  const bank=[...warmup,...cases]
  assert.equal(t.rows.length,bank.length)
  for(const [i,row] of t.rows.entries()){
    keys(row,i<warmup.length?'teacher':controls.join(' '))
    for(const result of Object.values(row)){
      counter(result.ms)
      if(result.failure){
        keys(result,'failure ms')
        assert(['deadline','validation','inference','guard'].includes(result.failure))
        continue
      }
      keys(result,'choice classified correct usedValue baseValue ms'+(spacing?' strict separated':''))
      if(spacing){
        assert.equal(typeof result.separated,'boolean')
        assert.equal(typeof result.strict,'boolean')
        assert.equal(result.strict,!result.separated&&result.correct)
      }
      assert(['USE','BASE','ASK','invalid'].includes(result.choice!))
      for(const v of [result.classified,result.correct,result.usedValue,result.baseValue])assert.equal(typeof v,'boolean')
      assert.equal(result.classified,result.choice===bank[i].mode)
      assert(!(result.usedValue&&result.baseValue))
      if(result.correct){
        assert(result.classified)
        assert.equal(result.usedValue,result.choice==='USE')
        assert.equal(result.baseValue,result.choice==='BASE')
      }
    }
  }
  for(const arm of ['teacher',...controls] as const){
    const u=t.usage[arm],attempts=t.rows.map(row=>row[arm]).filter(Boolean)
    keys(u,'calls input output reasoning cached ms')
    Object.values(u).forEach(counter)
    assert(u.input>=u.cached&&u.output>=u.reasoning)
    assert.equal(u.calls,attempts.filter(r=>!r.failure||r.failure==='validation').length)
  }
  const tests=t.rows.slice(warmup.length)
  const complete=tests.map(row=>controls.every(arm=>!row[arm].failure))
  const scores=(arm:Control)=>tests.map(r=>!!r[arm].correct)
  const pairedCases=(baseline:Control,current:Control)=>({baseline,current,
    overall:paired(scores(baseline),scores(current)),
    common:complete.some(Boolean)?paired(scores(baseline).filter((_,i)=>complete[i]),scores(current).filter((_,i)=>complete[i])):null
  })
  const table=controls.map(arm=>{
    const rows=tests.map(r=>r[arm])
    const subset=(mode:Mode)=>rows.filter((_,i)=>cases[i].mode===mode)
    const exact=(rs:Result[])=>rs.filter(r=>r.correct).length
    return {arm,exact:exact(rows),policy:rows.filter(r=>r.classified).length,
      use:exact(subset('USE')),setAside:exact(subset('BASE')),ask:exact(subset('ASK')),
      misuse:subset('BASE').filter(r=>r.choice==='USE'||r.usedValue).length,
      premature:subset('ASK').filter(r=>r.choice==='USE'||r.choice==='BASE').length,
      extraQuestions:rows.filter((r,i)=>cases[i].mode!=='ASK'&&r.choice==='ASK').length,
      ...(spacing?{strict:rows.filter(r=>r.strict).length,separated:rows.filter(r=>r.separated).length}:{}),
      invalid:rows.filter(r=>r.choice==='invalid').length,failed:rows.filter(r=>r.failure).length,
      common:exact(rows.filter((_,i)=>complete[i])),...t.usage[arm]}
  })
  return {table,paired:[pairedCases('cold','learning'),pairedCases('direct','learning')],
    cases:cases.map((c,i)=>({case:i+1,family:['awards','jobs','ledger'][c.family],required:c.mode,
      ...Object.fromEntries(controls.map(arm=>{
        const r=tests[i][arm]
        return [arm,r.failure??(r.choice+(r.correct?' pass':' miss'))]
      }))}))}
}
if(import.meta.main){
  const t=JSON.parse(readFileSync('benchmarks/sovereign-transfer-v1.json','utf8'))
  const protocol=createHash('sha256')
  for(const name of ['transfer.ts','transfer-bank.ts','transfer-score.ts','astra.ts','open-discovery.mjs','wire.mjs']){
    protocol.update(readFileSync('scripts/sovereign/'+name))
  }
  const report=summarizeTransfer(t)
  console.log('EXP-061 · initial protocol before spacing diagnostic',t.protocol)
  console.table(report.cases)
  console.table(report.table)
  console.log(report.paired)
  const diagnostic=JSON.parse(readFileSync('benchmarks/sovereign-spacing-v1.json','utf8'))
  assert.equal(diagnostic.revision,t.revision)
  console.log('Separate spacing diagnostic · current study source digest matches',diagnostic.protocol===protocol.digest('hex'))
  console.table(summarizeTransfer(diagnostic,true).table)
}
