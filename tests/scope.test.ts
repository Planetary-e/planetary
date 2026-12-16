import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { answerBank,repeatBank } from '../scripts/scope-fresh.ts'

test('the scope replay includes every answer and keeps the failed diagnostic separate',()=>{
  const report=fileURLToPath(new URL('../scripts/scope-report.ts',import.meta.url))
  execFileSync(process.execPath,[report])
  const scores=JSON.parse(readFileSync(new URL('./fixtures/scope-scores.json',import.meta.url),'utf8'))
  assert.deepEqual(answerBank.slice(0,36),repeatBank.filter(t=>t.answer))
  assert.equal(repeatBank.length,180)
  assert.equal(answerBank.length,42)
  assert.equal(scores.reviewed.grades,scores.working.grades)
  const advanced=(route:string)=>['C','R'].includes(route)
  const held=repeatBank.filter((t,i)=>!t.answer && ['unknown','objective'].includes(t.expected) &&
    !advanced(scores.recheck.routes[i]))
  assert.equal(held.length,78)
  assert.equal(repeatBank.filter((t,i)=>t.answer && t.expected==='unknown' &&
    advanced(scores.recheck.routes[i])).length,2)
  assert(answerBank.slice(0,36).every((t,i)=>t.expected==='clear'||!advanced(scores.answers.routes[i])))
})
