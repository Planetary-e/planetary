import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { passed } from '../evaluation.ts'
import { controls } from './controls.ts'
import { measure } from './measure.ts'
import { network } from './network.ts'
import { coverage,compareRows,contrasts,snapshot,stamp,verdict,type Reference } from './compare.ts'

const flags=process.argv.slice(2)
const json=flags.includes('--json'),save=flags.includes('--snapshot')
let stage='options'
function progress(label:string){
  stage=label
  if(!json&&!save)console.error('Running',stage)
}
// Keep child output private even on errors. No participant-supplied paths,
// model settings, transcripts or external service fallback.
function run(args:string[],allowed=[0],discovery?:{checkout:string,dependencies:string}){
  // Optional discovery changes the workspace exercised by platform v1.
  // Limit its checkout and transform settings to the dedicated adapter.
  const env={...process.env}
  for(const name of Object.keys(env))if(name.startsWith('RESONANCE_'))delete env[name]
  if(discovery){
    env.RESONANCE_CHECKOUT=discovery.checkout
    env.RESONANCE_DEPENDENCIES=discovery.dependencies
    env.RESONANCE_MODELS=process.env.RESONANCE_MODELS
  }
  const result=spawnSync(process.execPath,args,{env,encoding:'utf8',timeout:3600000,maxBuffer:8*1024*1024})
  assert(result.status!==null&&allowed.includes(result.status))
  return JSON.parse(result.stdout)
}
async function evaluate(){
  assert(flags.length<=1&&flags.every(f=>['--json','--snapshot'].includes(f)))
  const checkout=process.env.RESONANCE_CHECKOUT??'../resonance'
  const dependencies=process.env.RESONANCE_DEPENDENCIES??checkout
  assert(process.env.RESONANCE_MODELS)
  const initial=stamp()
  const ref='benchmarks/intelligence-v1.json'
  const base:Reference|undefined=save?undefined:JSON.parse(readFileSync(ref,'utf8'))
  if(base&&base.contract!==initial.contract){
    console.log(json?'{"verdict":"incomparable"}':'Incomparable evaluation definition. Preserve the reference and review changes.')
    process.exitCode=2
    return
  }
  let comparatorTests=0
  if(base){
    progress('comparison tests')
    const tests=spawnSync(process.execPath,['--test','--test-reporter=tap','scripts/intelligence/compare.test.ts'],
      {encoding:'utf8',timeout:60000})
    assert.equal(tests.status,0)
    comparatorTests=passed(tests.stdout)
  }
  progress('offline discovery')
  const matches=run(['--experimental-transform-types','scripts/capability-discovery.mjs','--precontact','--audit'],[0],{checkout,dependencies})
  progress('workspace and agentless controls')
  const local=await controls()
  progress('native and Resonance delivery')
  const delivery=run(['--experimental-transform-types','tests/transport-benchmark.local.mjs',checkout,dependencies],[0,2])
  const trial=network(matches,delivery)
  progress('platform v1 with live pre-contact and offer decisions')
  const platform=run(['scripts/evaluate.ts','--live','--json'],[0,1,2])
  assert(platform.current&&platform.current.source===initial.source)
  progress('quick local component probes')
  const quick=await measure()
  progress('high thinking team and consolidation probes')
  const high=await measure(true)
  progress('comparison')
  const current=snapshot(quick,high,local,trial)
  assert.deepEqual(stamp(),initial)
  const status=verdict(base??current,current,platform.comparison.verdict)
  if(save){
    assert(status==='unchanged')
    console.log(JSON.stringify(current,null,2))
    return
  }
  assert(base)
  if(status==='incomparable'){
    console.log(json?'{"verdict":"incomparable"}':'Incomparable models, retrieval revision or platform evidence.')
    process.exitCode=2
    return
  }
  const metrics=compareRows(base.rows,current.rows)
  const effects=contrasts(current.rows)
  if(json)console.log(JSON.stringify({verdict:status,coverage,comparatorTests,metrics,effects,platform:platform.comparison,
    baselineCosts:base.costs,baselineDeliveries:base.deliveries,current},null,2))
  else{
    console.log(comparatorTests,'comparator tests passed')
    console.log('Platform v1',platform.comparison)
    console.log('Paired outcomes by fixed synthetic case. Higher is better. Target mentions are diagnostic only.')
    console.table(metrics)
    console.log('Within-run comparisons')
    console.table(effects)
    console.log('Costs, reference then current',base.costs,current.costs)
    console.log('Delivery successes by condition, reference then current',base.deliveries,current.deliveries)
    console.log('Fresh retrieval lists identical to EXP-051',current.retrievalReproduced,'of',matches.rows.length)
    console.log('Measured quality',status.toUpperCase(),'· Review costs separately.')
  }
  if(status!=='unchanged'&&status!=='improved')process.exitCode=status==='trade-off'?2:1
}
try{await evaluate()}catch{
  if(json)console.log(JSON.stringify({verdict:'blocked',stage}))
  else console.error('Evaluation blocked at',stage,'· Check the local prerequisites and run guide.')
  process.exitCode=1
}
