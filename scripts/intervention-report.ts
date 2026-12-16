import { readFileSync } from 'node:fs'
import { report,workload } from './intervention-score.ts'
const data=JSON.parse(readFileSync(new URL('../tests/fixtures/intervention-scores.json',import.meta.url),'utf8'))
const metrics=report(data)
if(process.argv[2]==='--json')console.log(JSON.stringify({metrics,usage:data.usage,workload:workload(data)}))
else{
 console.log('36 feasible plans, 6 withdrawals, 6 missing facts. Review counts include controls. Partial credit out of 144.')
 console.table(metrics)
 console.table(workload(data))
 console.table(data.usage)
}
