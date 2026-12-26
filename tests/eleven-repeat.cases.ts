import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {repeat} from '../scripts/eleven-compare.ts'
import type {Inputs} from '../src/tools/software.ts'

const raw=readFileSync(new URL('./eleven-repeat.json',import.meta.url))
assert.equal(createHash('sha256').update(raw).digest('hex'),'b9a79397f1b7ff2b9cd6310fb076cc1075e76f94a2a49f1873997a31aaf12453')
const tests:{fields:string[],rows:Inputs[string][][],expected:string[][]}[][]=JSON.parse(raw.toString())
test('Fresh tables · no answer keys, previous replies or other projects in the repeated direct requests',async()=>{
  let n=0
  await repeat(async job=>{
    const {fields,rows}=tests[Math.floor(n/4)][Math.floor(n/2)%2]
    const payload=JSON.parse(job.messages[0].content.split('\n').at(-1)!)
    assert.deepEqual(Object.keys(payload),['original','current','table'])
    assert.deepEqual(payload.table,{fields,rows})
    n++
    return {raw:'{"ids":[]}',input:1,output:1}
  },()=>{})
  assert.equal(n,12)
})
