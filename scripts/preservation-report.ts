import { readFileSync } from 'node:fs'
import { report } from './preservation-score.ts'
const data=JSON.parse(readFileSync(new URL('../tests/fixtures/preservation-scores.json',import.meta.url),'utf8'))
const summary=report(data)
if(process.argv[2]==='--json') console.log(JSON.stringify(summary))
else{
  console.log('60 feasible tasks, 6 written vetoes, 6 gaps per effort. Direct, plain owners, assisted owners.')
  console.table(summary.outcomes)
  console.log('Paired comparisons. Upper limit assumes independent tasks. Positive delta favours b.')
  console.table(summary.comparisons)
  console.log('Secondary draft diagnostics. Matching a name and number in prose is a proxy only.')
  console.table(summary.diagnostics)
  console.table(summary.families)
  console.log('Astra usage by role. Milliseconds summed across concurrent sessions.')
  console.table(summary.usage)
  console.log('Qwen contributor shared across efforts',summary.common)
  console.table(summary.local)
}
