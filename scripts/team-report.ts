import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { offers,requests } from './team-bank.ts'
import { strongMatch } from '../src/team.ts'

const raw=readFileSync(new URL('../tests/fixtures/team-discovery.json',import.meta.url),'utf8')
const fixture:{hash:string,rows:[number,number][][]}=JSON.parse(raw)
assert.equal(fixture.hash,createHash('sha256').update(readFileSync(new URL('./team-bank.ts',import.meta.url))).digest('hex'))
assert.equal(fixture.rows.length,requests.length)
console.table(['relay','team'].map(stage=>{
  let found=0,first=0,held=0,irrelevant=0,closeHeld=0,indirect=0
  for(const [n,[target]] of requests.entries()){
    const candidates=fixture.rows[n]
    assert.equal(new Set(candidates.map(([i])=>i)).size,candidates.length)
    for(const [i,score] of candidates){
      assert(Number.isInteger(i)&&i>=0&&i<offers.length&&Number.isInteger(score)&&score>=359&&score<=512)
    }
    const ids=candidates.filter(([,score])=>stage==='relay'||strongMatch(score/512)).map(([i])=>i)
    irrelevant+=ids.filter(i=>i!==target).length
    if(target>=0){
      found+=Number(ids.includes(target))
      first+=Number(ids[0]===target)
      if(n>=8)indirect+=Number(ids.includes(target))
    }else if(!ids.length){
      held++
      if(n<24)closeHeld++
    }
  }
  return {stage,found,first,indirect,held,closeHeld,irrelevant}
}))
