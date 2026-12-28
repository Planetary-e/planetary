import test from 'node:test'
import assert from 'node:assert/strict'
import {applications,objectives} from '../scripts/twelve-applications.ts'

test('EXP-174 · two isolated briefs, no acceptance cases and five calls per app at most',async()=>{
  let calls=0
  const rows:object[]=[]
  await applications(async job=>{
    const prompt=job.messages[0].content
    const input=JSON.parse(prompt.split('\n').at(-1)!)
    assert.equal(input.objective,objectives[Math.floor(calls/5)])
    assert.deepEqual(input.history,[])
    assert.deepEqual(input.knowledge,[])
    assert(!/PX-413|CHECK-45|HOLD-06|DUE-72|Running total — 62/.test(prompt))
    assert.equal(input.calculations?.length??0,calls%5)
    const raw=JSON.stringify({action:'calculate',proposal:'2+'+(++calls),question:'none',evidence:'none',next:'none'})
    return {raw,input:1,output:1}
  },row=>rows.push(row))
  assert.equal(calls,10)
  assert.equal(rows.length,2)
  for(const [index,row] of rows.entries()){
    assert.deepEqual(row,{index,calls:5,input:5,output:5,ms:(row as {ms:number}).ms,app:false,tool:null,stopped:'study ceiling'})
  }
})

test('EXP-174 · provider failure stops the study with no retry or next app',async()=>{
  const rows:object[]=[]
  let calls=0
  await assert.rejects(applications(async()=>{
    calls++
    throw Error('Unavailable')
  },row=>rows.push(row)),/Unavailable/)
  assert.equal(calls,1)
  assert.equal(rows.length,1)
  assert.equal((rows[0] as {stopped:string}).stopped,'interrupted')
})
