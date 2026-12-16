import { readFileSync } from 'node:fs'
import { hash,tasks } from './frontier-bank.ts'
import { digest,key } from './limit-bank.ts'
import { digest as proseHash,key as follow } from './limit-prose.ts'
import { limitScore,type Outcomes } from './limit-score.ts'
import { requireThat } from '../src/policy.ts'
const data=JSON.parse(readFileSync(new URL('../tests/fixtures/limit-scores.json',import.meta.url),'utf8'))
requireThat(data.prior.digest===hash && data.fresh.digest===digest && data.prose.digest===proseHash)
const methods=['private','shared']
console.log('Development · original EXP-037 decisions')
console.table(methods.map(arm=>({arm,...limitScore(tasks,data.prior[arm])})))
console.log('Primary · 30 new decisions before extending prose support')
console.table(['frontier','previous',...methods].map(arm=>({arm,...limitScore(key,data.fresh[arm])})))
console.log('Primary resource use · logical calls with within-case reuse charged to both methods')
console.table(['frontier','previous',...methods].map(arm=>{
  const {calls,input,output,bytes,ms}:Outcomes=data.fresh[arm]
  return {arm,calls,input,output,ms,replyBytes:arm==='frontier'?'—':bytes,promptBytes:arm==='frontier'?bytes:'—'}
}))
console.log('Exploratory · six reused and twelve new cases')
console.table((['reused','additional'] as const).flatMap(group=>methods.map(arm=>({group,arm,...limitScore(follow,data.prose[arm],group)}))))
console.log('Retrospective · original 30 after extending the reader, including a fixed rules control')
requireThat(data.recheck.digest===digest)
const {fixedComparison}=await import('./limit-control.ts')
console.table([...methods.map(arm=>({arm,...limitScore(key,data.recheck[arm])})),
  {arm:'rules',...limitScore(key,await fixedComparison('primary'))}])
console.log('Retrospective · rules alone on the 12 additional cases')
console.table([limitScore(follow,await fixedComparison('prose'),'additional')])
