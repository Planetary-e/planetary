import {replayEmergent} from './emergent-app.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {discoverApps,discoveryBank} from '../scripts/twelve-discovery.ts'
import {queueCode} from './application-fixture.ts'
import {startInput} from '../src/tools/application.ts'

test('EXP-176 · accepted answers survive an invalid app or veto, offers require separate review and retain sources',async()=>{
  const bank=discoveryBank(true)
  const rows:object[]=[]
  let builds=0,reviews=0
  await discoverApps(async job=>{
    const current=rows.length
    const prompt=job.messages[0].content
    const data=JSON.parse(prompt.split('\n').at(-1)!)
    assert.equal(data.message??data.objective,bank.flat()[current])
    assert(!bank.flat().some((m,i)=>i!==current&&(i>current||Math.floor(i/3)!==Math.floor(current/3))&&prompt.includes(m)))
    assert(!/Lark|Tide|EXP-176/.test(prompt))
    const key=(job.response_format.json_schema.schema as {required:string[]}).required[0]
    let result:object
    if(key==='mode')result={mode:'delegate',reply:'Checking.'}
    else if(key==='route')result={route:'local',question:'none'}
    else if(key==='decision'){
      if(data.software){
        reviews++
        assert.equal(data.software.learnedFrom,undefined)
        result={decision:current===5?'revise':'accept',feedback:'none'}
      }else result={decision:'accept',feedback:'{"app":true}'}
    }else if(data.candidate){
      builds++
      assert.equal(current%3,2)
      const code=queueCode.replace('timed:true','timed:false')
      result={action:'build',question:'app',next:'Example',proposal:current===8?'invalid':code,evidence:JSON.stringify(startInput)}
    }else result={action:'answer',proposal:'Fictional answer '+current,evidence:'Example',question:'none',next:'none'}
    return {raw:JSON.stringify(result),input:1,output:1}
  },row=>rows.push(row),true)
  assert.equal(builds,3)
  assert.equal(reviews,2)
  assert.equal(rows.length,9)
  for(const [i,row] of rows.entries()){
    const item=row as {offer?:{sources:number,program:{runtime:string}},text:string}
    assert.equal(item.offer?.program.runtime,i===2?'app-1':undefined)
    assert.equal(item.offer?.sources,i===2?2:undefined)
    assert.equal(item.text,'Fictional answer '+i)
  }
})

test('EXP-176 · unchanged Studio app carries shifts, debits and corrects across restarts',async()=>{
  await replayEmergent(0,async(press,opening)=>{
    const balance=(text:string)=>[Number(/Whole hours available: (\d+)/.exec(text)?.[1]),Number(/Spare shifts carried over: (\d+)/.exec(text)?.[1])]
    assert.deepEqual(balance(opening),[0,0])
    assert.deepEqual(balance(await press('add',{shifts:11,used:0})),[3,2])
    assert.deepEqual(balance(await press('add',{shifts:0,used:2})),[1,2])
    assert.deepEqual(balance(await press('edit',{entry:1,shifts:10,used:0})),[1,1])
    assert.deepEqual(balance(await press('add',{shifts:2,used:0})),[2,0])
  })
})

test('EXP-176 · unchanged standings app retains the best valid time and falls back on disqualification',async()=>{
  await replayEmergent(1,async(press,opening)=>{
    assert.match(opening,/No valid runs yet/)
    const add=(boat:string,seconds:number)=>press('add',{boat,seconds})
    await add('Lark',68)
    assert.match(await add('Tide',65),/1\. Tide — 65 s\n2\. Lark — 68 s/)
    for(const seconds of [63,72]){
      assert.match(await add('Lark',seconds),/1\. Lark — 63 s\n2\. Tide — 65 s/)
    }
    assert.match(await press('disqualify',{runId:3}),/1\. Tide — 65 s\n2\. Lark — 68 s/)
  })
})
