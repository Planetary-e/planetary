import test from 'node:test'
import assert from 'node:assert/strict'
import {dailyInputs,directly} from '../scripts/twelve-direct.ts'

test('Direct reference has no future messages, recipient hints, keys or prior cohorts',()=>{
  const days=dailyInputs()
  assert.equal(days.length,30)
  for(const [i,day] of days.entries()){
    const text=day.messages[0].content
    const records=JSON.parse(text.slice(text.indexOf('[{')))
    assert.equal(records.length,i%7+1)
    for(const r of records)assert.deepEqual(Object.keys(r),['context','changes','message'])
    assert(!/Bea\/poster|Omar\/badges|PRIVATE-PEER|twelve-month-key/.test(text))
  }
  assert(!days[0].messages[0].content.includes('Omar'))
  assert(!days[7].messages[0].content.includes('Porto'))
})

test('A provider restriction preserves earlier rows and stops the entire reference',async()=>{
  let calls=0
  const rows:object[]=[]
  await assert.rejects(directly(async()=>{
    if(++calls===2)throw Error('Unavailable')
    return {raw:JSON.stringify({outstanding:['?zed','box'],followUp:'review'}),input:1,output:1}
  },row=>rows.push(row)),/Unavailable/)
  assert.equal(calls,2)
  assert.equal(rows.length,1)
  assert.equal((rows[0] as {items:string}).items,'box ?zed')
})
