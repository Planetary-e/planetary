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

import {inspectView} from '../src/tools/record-transfer.ts'
import {execute,type State} from '../src/tools/software.ts'
import {projectRows} from '../src/tools/record-view.ts'
type Projection={owner:number,day:23|25,rule:Parameters<typeof inspectView>[0]|null}
const offers:Projection[]=JSON.parse(readFileSync(new URL('./fixtures/alpha11-projections.json',import.meta.url),'utf8'))

test('Offline replay · unmodified first projections on new entries, including missing offers',async t=>{
  const start=performance.now()
  let attempted=0,applicable=0,exact=0,loaded=0
  for(const [owner,tables] of tests.entries()){
    for(const {fields,rows,expected} of tables){
      const data=rows.map(row=>Object.fromEntries(fields.map((k,i)=>[k,row[i]])))
      for(const [index,day] of [23,25].entries()){
        attempted++
        const matches=offers.filter(o=>o.owner===owner&&o.day===day)
        assert.equal(matches.length,1)
        const {rule}=matches[0]
        if(!rule)continue
        const {program}=await inspectView(rule,data[0])
        let state:State={}
        for(const input of data){
          state=(await execute(program,input,state)).state
          loaded++
        }
        const ids=projectRows(program,state)[0].rows.map(r=>r[fields[0]])
        applicable++
        assert.deepEqual(ids.toSorted(),expected[index].toSorted())
        exact++
      }
    }
  }
  t.diagnostic(JSON.stringify({attempted,applicable,exact,loaded,ms:performance.now()-start}))
  assert.equal(attempted,12)
  assert.equal(applicable,6)
})
