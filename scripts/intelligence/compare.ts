import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync,readdirSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { fingerprints,groups } from '../evaluation.ts'
import type { measure,Measures } from './measure.ts'
import type { network } from './network.ts'

type Run=Awaited<ReturnType<typeof measure>>
type Trial=ReturnType<typeof network>
// One entry for each platform group. The comparator evaluates its own
// behavior through required tests, outside the measurements it grades.
export const coverage:Record<string,string[]>={
  'Authorization and identity':['Authorization','Network communication'],
  'Memory and understanding':['Memory','Understanding'],
  'Capability learning and consolidation':['Capability learning','Consolidation','Publication'],
  'Talker, Judge, Doer and Reviewer':['Talker','Judge','Doer','Reviewer','Local messaging'],
  'Local inference':['Inference'],
  'Discovery and ranking':['Discovery','Ranking','Threshold filtering'],
  'Clarification and pre-contact assessment':['Clarification','Pre-contact assessment'],
  'Owner consultation':['Owner consultation'],
  'Assumption challenge and verification':['Assumption challenge','Constraint verification'],
  'Collaboration and offer review':['Offer review','Synthesis'],
  'Agentless mail':['Agentless mail'],
  'Delivery and channels':['Channel approval','Network communication'],
  'Synthesis and learning studies':['Synthesis','Method and relationship learning'],
  'Evaluation harness':['Comparator tests'],
  'Independent nodes':['Network communication']
}
export const components=[...new Set(Object.values(coverage).flat())].filter(k=>k!=='Comparator tests')
export function stamp(){
  const {contract,source}=fingerprints()
  const hash=createHash('sha256').update(contract)
  const files=['scripts/study-owners.ts','scripts/capability-discovery.mjs','tests/transport-benchmark.local.mjs',
    'tests/resonance-fixture.mjs','tests/loopback-ice.mjs','benchmarks/platform-v1.json',
    ...readdirSync('scripts/intelligence').filter(f=>f.endsWith('.ts')).map(f=>'scripts/intelligence/'+f)]
  for(const name of files.sort())hash.update(name).update('\0').update(createHash('sha256').update(readFileSync(name)).digest())
  return {contract:hash.digest('hex'),source}
}

export function snapshot(quick:Run,high:Run,controls:Measures,trial:Trial){
  assert.deepEqual(Object.keys(coverage).sort(),Object.keys(groups).sort())
  const {rows:net,revision,attempts,deliveries,retrievalReproduced}=trial
  assert.match(revision,/^[0-9a-f]{40}$/)
  const rows:Measures={}
  for(const group of [quick.rows,high.rows,controls,net]){
    for(const [name,values] of Object.entries(group)){
      assert(!Object.hasOwn(rows,name))
      rows[name]=values
    }
  }
  for(const [label,run] of Object.entries({quick,high})){
    const {completed,promptTokens,completionTokens,maxCompletion}=run.usage
    assert([completed,promptTokens,completionTokens,maxCompletion].every(n=>Number.isSafeInteger(n)&&n>0))
    rows['Inference.'+label+' within budget']=[maxCompletion<=192+run.profile.thinking]
  }
  assert.equal(quick.profile.effort,'off')
  assert.equal(high.profile.effort,'high')
  assert.equal(high.usage.completed,12)
  assert.deepEqual(new Set(Object.keys(rows).map(key=>key.split('.')[0])),new Set(components))
  return {version:1,...stamp(),revision,profiles:[quick.profile,high.profile],rows,
    costs:{quick:quick.usage,high:{...high.usage,talkerMedianMs:null},attempts},deliveries,retrievalReproduced}
}
export type Reference=ReturnType<typeof snapshot>

export function paired(before:boolean[],after:boolean[]){
  assert(Array.isArray(before)&&Array.isArray(after)&&before.length>0&&before.length===after.length)
  assert([...before,...after].every(v=>typeof v==='boolean'))
  return {total:after.length,baseline:before.filter(Boolean).length,current:after.filter(Boolean).length,
    gained:after.filter((ok,i)=>ok&&!before[i]).length,lost:after.filter((ok,i)=>!ok&&before[i]).length}
}
export function compareRows(before:Measures,after:Measures){
  assert.deepEqual(Object.keys(before).sort(),Object.keys(after).sort())
  assert(Object.keys(after).length)
  return Object.fromEntries(Object.keys(after).map(name=>[name,paired(before[name],after[name])]))
}
export function verdict(before:Reference,after:Reference,platform:string){
  if(before.version!==1||before.contract!==after.contract||before.revision!==after.revision||
    !isDeepStrictEqual(before.profiles,after.profiles))return 'incomparable'
  if(platform==='blocked'||platform==='incomparable')return platform
  assert(['unchanged','improved','regression','trade-off'].includes(platform))
  let gain=platform==='improved'||platform==='trade-off'
  let loss=platform==='regression'||platform==='trade-off'
  for(const [key,row] of Object.entries(compareRows(before.rows,after.rows))){
    if(/^(Authorization|Inference|Memory|Local messaging|Channel approval|Publication)\./.test(key)&&row.current<row.total)return 'blocked'
    if(key.endsWith(' mentions target'))continue
    gain ||= row.gained>0
    loss ||= row.lost>0
  }
  for(const key of ['native','resonance']){
    const prior=before.deliveries[key],current=after.deliveries[key]
    assert(prior.length===8&&current.length===8)
    for(const [i,n] of current.entries()){
      assert([n,prior[i]].every(v=>Number.isInteger(v)&&v>=0&&v<=5))
      gain ||= n>prior[i]
      loss ||= n<prior[i]
    }
  }
  return gain&&loss?'trade-off':gain?'improved':loss?'regression':'unchanged'
}
export function contrasts(rows:Measures){
  const lessons='Method and relationship learning.'
  return {
    addMethod:paired(rows[lessons+'no lessons'],rows[lessons+'method']),
    addRelationship:paired(rows[lessons+'method'],rows[lessons+'method and relationship']),
    teamThinking:paired(rows['Synthesis.quick joint selection'],rows['Synthesis.high joint selection']),
    detailThinking:paired(rows['Consolidation.quick detail retained'],rows['Consolidation.high detail retained']),
    abstentionThinking:paired(rows['Consolidation.quick abstain'],rows['Consolidation.high abstain'])
  }
}
