import { readFileSync } from 'node:fs'
import { contrast,summary,type Study } from './field-score.ts'
import { hash } from './working-bank.ts'
import { requireThat } from '../src/policy.ts'

const load=(name:string)=>JSON.parse(readFileSync(new URL('../tests/fixtures/'+name+'.json',import.meta.url),'utf8'))
const data:Study=load('field-scores')
const prior=load('working-scores')
requireThat(prior.hash===hash)
const results={astra:prior.results.frontier,previousPair:prior.results.evolving,...data.results}
console.log('EXP-041 · 18 feasible briefs and 6 withdrawals, earlier references listed first')
console.table(summary({...data,results}))
console.log('Costs include whole-machine energy when measured. Shared calls charged to each procedure.')
console.table(Object.entries(results).map(([arm,r])=>({arm,calls:r.calls,input:r.input,output:r.output,
  seconds:(r.ms/1000).toFixed(1),replyBytes:r.bytes,workerMiB:r.stats?.peakKiB&&arm!=='inkling-medium'?Math.round(r.stats.peakKiB/1024):'—',
  totalWh:r.stats?.grossWh??'—'})))
if(data.pairedStats)console.log('Combined collaboration run, each shared call executed once',data.pairedStats)
if(data.transferStats){
  console.log('Exploratory Qwen synthesis comparison, shared calls executed once',data.transferStats)
  console.log('Later cases with high effort, reviewed vs fixed',contrast(data.results['high-evolving'],data.results['high-fixed']))
}
if(data.results.evolving){
  console.log('Transfer · updated lessons against each control on the last 12 feasible briefs')
  console.table(['requester','cold','fixed'].map(against=>({against,...contrast(data.results.evolving,data.results[against])})))
}
