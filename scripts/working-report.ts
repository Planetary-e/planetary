import { readFileSync } from 'node:fs'
import { methods,pairedChange,score,type Results } from './working-score.ts'
const data:Results=JSON.parse(readFileSync(new URL('../tests/fixtures/working-scores.json',import.meta.url),'utf8'))
console.log('Open-ended actions · 6 first, 12 transfer, 6 matched withdrawals')
console.table(score(data))
console.log('Later feasible cases · evolving versus each baseline')
console.table(methods.filter(m=>m!=='evolving').map(m=>{
  const delta=pairedChange(data,m)
  return {...delta,byPair:delta.byPair.join(', ')}
}))
console.log('Logical resources per procedure · bytes count contributor reply and source only')
console.table(methods.map(arm=>{
  const {calls,input,output,ms,bytes}=data.results[arm]
  return {arm,calls,input,output,ms,bytes}
}))
