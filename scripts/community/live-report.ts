import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gemmaId,modelId,type Usage} from '../../src/qwen.ts'
import {paired} from '../intelligence/compare.ts'
import {districts,solution} from './live-cases.ts'

type Row={current:number,shadow:number,falseHolds:number,staleListed:number,messages:number,feasible:boolean,
  direct:boolean,network:boolean,local:number,intersection:boolean,unsupported:boolean,abstained:boolean}
type Trial={modelId:string,revision:string,ms:number,roles:Record<'screen'|'specialist'|'joint'|'direct',Usage>,results:Row[]}
function exact(obj:object,keys:string){
  assert.deepEqual(Object.keys(obj).sort(),keys.split(' ').sort())
}
export function summarize(run:Trial){
  exact(run,'modelId revision ms roles results')
  assert(run.modelId===modelId||run.modelId===gemmaId)
  assert.equal(run.revision,'bfa248da85b1784ba3713c9a0b7d2c5bbe7143be')
  assert(Number.isSafeInteger(run.ms)&&run.ms>0)
  const rows=run.results,problems=districts.flatMap(d=>d.problems)
  assert.equal(rows.length,problems.length)
  for(const [i,r] of rows.entries()){
    exact(r,'current shadow falseHolds staleListed messages feasible direct network local intersection unsupported abstained')
    for(const n of [r.local,r.current,r.shadow,r.staleListed])assert([0,1,2].includes(n))
    assert([0,1,2,3].includes(r.falseHolds))
    for(const v of [r.feasible,r.direct,r.network,r.intersection,r.unsupported,r.abstained])assert.equal(typeof v,'boolean')
    assert.equal(r.feasible,solution(problems[i][3],problems[i][4])!=='X')
    assert.equal(r.messages,r.current===2?10:0)
    if(!r.messages)assert(!r.network&&!r.intersection&&!r.local&&!r.abstained&&!r.unsupported)
    if(r.local===2)assert(r.intersection)
    if(r.messages){
      assert.equal(r.unsupported,!r.network&&!r.abstained)
      if(!r.feasible)assert.equal(r.network,r.abstained)
      if(r.network&&r.feasible)assert(!r.abstained)
    }
  }
  const count=(k:keyof Row)=>rows.reduce((s,r)=>s+Number(r[k]),0)
  const completed=rows.filter(r=>r.messages).length
  const expected={screen:5*rows.length,direct:rows.length,joint:completed,specialist:2*completed}
  exact(run.roles,'screen specialist joint direct')
  for(const role of Object.keys(expected) as (keyof typeof expected)[]){
    const u=run.roles[role]
    exact(u,'promptTokens completionTokens maxCompletion completed')
    assert.equal(u.completed,expected[role])
    assert(Object.values(u).every(n=>Number.isSafeInteger(n)&&n>=0))
    assert(u.maxCompletion<=(role==='screen'?192:448))
    if(u.completed)assert(u.promptTokens>0&&u.maxCompletion>0&&u.completionTokens>=u.maxCompletion)
  }
  const score=(k:'direct'|'network'|'intersection')=>rows.map(r=>r[k])
  const calls=Object.values(run.roles).reduce((s,u)=>s+u.completed,0)
  const stages={
    missingTeam:rows.filter(r=>!r.messages).length,
    wrongLocalEvidence:rows.filter(r=>r.messages&&!r.network&&!r.intersection).length,
    lostAtSynthesis:rows.filter(r=>r.messages&&!r.network&&r.intersection).length,
    correctWithInexactLocalSet:rows.filter(r=>r.network&&r.local!==2).length
  }
  assert.equal(stages.missingTeam+stages.wrongLocalEvidence+stages.lostAtSynthesis+count('network'),rows.length)
  const cost=(u:Usage)=>u.promptTokens+u.completionTokens
  const networkTokens=cost(run.roles.screen)+cost(run.roles.specialist)+cost(run.roles.joint)
  return {modelId:run.modelId,calls,ms:run.ms,roles:run.roles,goals:rows.length,feasible:count('feasible'),completed,
    networkTokens,directTokens:cost(run.roles.direct),stages,
    staleListed:count('staleListed'),falseHolds:count('falseHolds'),before:count('shadow'),current:count('current'),
    messages:count('messages'),local:count('local'),direct:count('direct'),network:count('network'),
    intersection:count('intersection'),unsupported:count('unsupported'),
    correctEmpty:rows.filter(r=>!r.feasible&&r.network).length,
    networkVsDirect:paired(score('direct'),score('network')),
    intersectionVsNetwork:paired(score('network'),score('intersection'))}
}
export function compareModels(reference:Trial,candidate:Trial){
  const qwen=summarize(reference),gemma=summarize(candidate)
  assert.equal(qwen.modelId,modelId)
  assert.equal(gemma.modelId,gemmaId)
  const compare=(key:'network'|'direct'|'intersection')=>
    paired(reference.results.map(r=>r[key]),candidate.results.map(r=>r[key]))
  return {qwen,gemma,network:compare('network'),direct:compare('direct'),intersection:compare('intersection')}
}
if(import.meta.main){
  const read=(file:string)=>JSON.parse(readFileSync(file,'utf8'))
  const reference=read('benchmarks/community-live-v1.json')
  const trial=read(process.argv[2]??'benchmarks/community-live-gemma-v1.json')
  console.log(JSON.stringify(trial.modelId===gemmaId?compareModels(reference,trial):summarize(trial),null,2))
}
