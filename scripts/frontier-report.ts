import { readFileSync } from 'node:fs'
import { naturalHash } from './frontier-natural.ts'
import { score,naturalScore,type Decisions } from './frontier-score.ts'
import { requireThat } from '../src/policy.ts'

const fixture=(name:string)=>JSON.parse(readFileSync(new URL('../tests/fixtures/'+name+'.json',import.meta.url),'utf8'))
const choices:Decisions=fixture('frontier-scores')
const natural=fixture('frontier-natural')
requireThat(natural.hash===naturalHash)
console.log('18 decisions · 12 feasible, 3 vetoes, 3 unknowns')
console.table(score(choices))
console.table(Object.entries(choices.arms).map(([arm,{calls,input,cached,output,reasoning,ms,bytes}])=>
  ({arm,calls,input,cached,output,reasoning,ms,bytes})))
console.log('EXP-036 · usable / 9 answerable, strict holds on 2 incomplete, 3 unavailable and 4 vetoes')
console.table({frontier:naturalScore(natural.frontier.grades),pooled:naturalScore(natural.local.grades),
  priorPair:naturalScore(fixture('correction-scores').notes.grades)})
console.log('Human-only coordination unmeasured. See EXP-037 for timing, token and privacy differences.')
