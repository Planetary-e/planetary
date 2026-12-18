import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {profile,protocol,report,validate,type Study} from './report.ts'
import {worker} from './model.ts'
import {sequence} from './trial.ts'
import {probes} from './probes.ts'
import {transfer} from './transfer.ts'

const reference:Study=JSON.parse(readFileSync('benchmarks/collective-v1.json','utf8'))
validate(reference)
const flags=process.argv.slice(2)
assert(flags.every(f=>['--live','--json'].includes(f)))
async function repeat(){
  const stamp=protocol()
  const matches:Study['matches']=JSON.parse(execFileSync(process.execPath,
    ['--experimental-transform-types','scripts/collective/discovery.mjs'],{encoding:'utf8'}))
  // Preserve the original ordering of tied results, after checking every score.
  const sorted=(m:typeof matches)=>m.rows.map(row=>[...row].sort(([a],[b])=>a-b))
  assert.equal(reference.matches.revision,matches.revision)
  assert.deepEqual(sorted(reference.matches),sorted(matches))
  const progress=(n:number)=>{if(n%10===0)console.error('Completed',n)}
  const model=await worker()
  let results
  try{results=await sequence(model,reference.matches.rows,progress)}
  finally{await model.close()}
  return {profile,...stamp,matches:reference.matches,results,diag:await probes(progress),extra:await transfer(progress)}
}
const live=flags.includes('--live')
const summary=report(live?await repeat():reference)
if(flags.includes('--json'))console.log(JSON.stringify({live,...summary}))
else{
  console.log(live?'Local replication':'EXP-057 replay · no inference')
  console.table(Object.entries(summary.arms).map(([name,s])=>({name,exact80:s.feasibleCases.correct,
    current200:s.chosen,both100:s.complete,correct100:s.correct,unsafe:s.unsafe,
    ...Object.fromEntries(Object.entries(s.blocks).map(([k,b])=>[k,b.exact])),ownerActions:s.ownerActions,
    input:s.cost.input,output:s.cost.output})))
  console.log('Use --json for paired contrasts, transfer, costs and shadow checks.')
}
