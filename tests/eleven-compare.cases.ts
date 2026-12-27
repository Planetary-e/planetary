import test from 'node:test'
import assert from 'node:assert/strict'
import {compare} from '../scripts/eleven-compare.ts'
import {studyTurns} from '../scripts/eleven-study.ts'

test('Execution comparison · acquire method before viewing rows and never reveal future requests',async()=>{
  const owners=studyTurns()
  let rows=0,calls=0
  await compare(async job=>{
    calls++
    const text=job.messages[0].content
    const owner=Math.floor(rows/7),step=rows%7
    const change=owners[owner].at(-1)![1]
    if(step<4)assert(!text.includes(change))
    if(!step){
      assert(!text.includes('"rows":'))
      return {raw:JSON.stringify({method:'Advice for '+owner}),input:1,output:1}
    }
    const position=(step-1)%3
    if(position<2){
      const day=step<4?23:25
      assert.equal(text.includes('Advice for '+owner),position===(owner+day)%2)
      assert(text.includes('"rows":'))
      return {raw:'{"ids":[]}',input:1,output:1}
    }
    const data=JSON.parse(text.split('\n').at(-1)!)
    assert(data.knowledge[1].includes('Advice for '+owner))
    assert(JSON.parse(data.knowledge[0]).table.rows.length>0)
    const raw=JSON.stringify(data.candidate?{decision:'accept',feedback:'none'}:
      {action:'answer',proposal:'I need clarification about the request before changing any entries.',evidence:'none',question:'none',next:'none'})
    return {raw,input:1,output:1}
  },result=>{
    assert.equal(Reflect.get(result,'owner'),Math.floor(rows/7))
    rows++
  })
  assert.equal(rows,21)
  assert.equal(calls,27)
})
test('Execution comparison · unavailable allowance stops before subsequent requests',async()=>{
  let calls=0
  await assert.rejects(compare(async()=>{calls++;throw Error('Unavailable')},()=>{}),/Unavailable/)
  assert.equal(calls,1)
})
