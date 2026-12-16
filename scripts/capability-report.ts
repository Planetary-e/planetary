import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import {transfer} from './capability-transfer.ts'
import { challenges as original,histories } from './capability-bank.ts'
const bank=readFileSync(new URL('./capability-bank.ts',import.meta.url))
for(const [file,challenges] of [['discovery',original],['transfer',transfer]] as const){
  const {hash,scores,transferHash}=JSON.parse(readFileSync(new URL('../tests/fixtures/capability-'+file+'.json',import.meta.url),'utf8'))
  if(file==='transfer')assert.equal(transferHash,createHash('sha256').update(readFileSync(new URL('./capability-transfer.ts',import.meta.url))).digest('hex'))
  assert.equal(hash,createHash('sha256').update(bank).digest('hex'))
  assert.deepEqual(Object.keys(scores),['onboarding','daily','review'])
  console.log(file,challenges.length-4,'requests with a contributor, four outside the catalogue. Abstention means no relay candidate.')
  console.table(Object.keys(scores).map(stage=>{
    const rows:number[][]=scores[stage]
    assert.equal(rows.length,challenges.length)
    let first=0,found=0,abstained=0,unique=0
    for(const [i,row] of rows.entries()){
      assert.equal(new Set(row).size,row.length)
      assert(row.every(id=>Number.isSafeInteger(id)&&id>=0&&id<histories.length))
      const [target]=challenges[i]
      if(target<0)abstained+=Number(!row.length)
      else{
        first+=Number(row[0]===target)
        found+=Number(row.includes(target))
        unique+=Number(row.length===1&&row[0]===target)
      }
    }
    return {stage,first,found,unique,abstained}
  }))
}
