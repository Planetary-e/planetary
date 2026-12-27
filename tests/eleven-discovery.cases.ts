import test from 'node:test'
import assert from 'node:assert/strict'
import {pilot} from '../scripts/eleven-discovery.ts'
import {studyTurns} from '../scripts/eleven-study.ts'

test('Discovery screening · bounded owner-specific prompts contain only earlier authorized messages',async()=>{
  const owners=studyTurns()
  let steps=0,calls=0
  await pilot(async job=>{
    calls++
    const content=job.messages[0].content
    const data=JSON.parse(content.split('\n').at(-1)!)
    const series=owners[Math.floor(steps/4)],day=[18,22,23,25][steps%4]
    assert.equal(data.objective,series.find(([d])=>d===day)![1])
    assert.deepEqual(data.history.map((entry:{user:string})=>entry.user),series.filter(([d])=>d<day&&d>day-7).map(([,s])=>s))
    const raw=JSON.stringify(data.candidate?{decision:'accept',feedback:'none'}:
      {action:'answer',proposal:'Check receipt dates with the organizer before recording any change.',evidence:'none',question:'none',next:'none'})
    return {raw,input:1,output:1}
  },result=>{
    assert.equal(Reflect.get(result,'tool'),null)
    steps++
  })
  assert.equal(steps,12)
  assert.equal(calls,24)
})
test('Discovery screening · provider unavailability stops all subsequent owners',async()=>{
  let calls=0
  await assert.rejects(pilot(async()=>{calls++;throw Error('No allowance')},()=>{}),/No allowance/)
  assert.equal(calls,1)
})

test('Guest authoring · one explicit request without history, records or a predetermined structure',async()=>{
  const {guestTrial,guestObjective}=await import('../scripts/eleven-discovery.ts')
  let calls=0
  await guestTrial(async job=>{
    const data=JSON.parse(job.messages[0].content.split('\n').at(-1)!)
    assert.equal(data.objective,guestObjective)
    assert.deepEqual(data.history,[])
    assert.deepEqual(data.knowledge,[])
    calls++
    const raw=JSON.stringify(data.candidate?{decision:'accept',feedback:'none'}:
      {action:'answer',proposal:'Please confirm what information the borrower may see.',evidence:'none',question:'none',next:'none'})
    return {raw,input:1,output:1}
  },result=>assert.equal(Reflect.get(result,'tool'),null))
  assert.equal(calls,2)
})

// Before seeing the answer, require a private reference, one guest boolean,
// an outstanding-only first view, no contact, manual review and fresh entries.
// No developer repair or retry if the agent returns a different kind of tool.
