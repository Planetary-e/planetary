import test from 'node:test'
import assert from 'node:assert/strict'
import {discoverApps,discoveryBank} from '../scripts/twelve-discovery.ts'
import {queueCode} from './application-fixture.ts'

test('EXP-175 · the real dispatch path can propose a new unsolicited app, with no case or history leak',async()=>{
  const bank=discoveryBank()
  const rows:object[]=[]
  await discoverApps(async job=>{
    const current=rows.length,owner=Math.floor(current/3),index=current%3
    const prompt=job.messages[0].content
    const fields=JSON.parse(prompt.split('\n').at(-1)!)
    assert.equal(fields.objective??fields.message,bank[owner][index])
    assert(!/EXPECT|Transfer to|HOLD-06|EXP-175/.test(prompt))
    assert(!bank.flat().some((m,i)=>i!==current&&(i>current||Math.floor(i/3)!==owner)&&prompt.includes(m)))
    const key=(job.response_format.json_schema.schema as {required:string[]}).required[0]
    assert.equal(fields.history?.length??0,key==='mode'?0:index)
    const result=key==='mode'?{mode:'delegate',reply:'Checking.'}:key==='route'?{route:'local',question:'none'}:
      key==='decision'?{decision:'accept',feedback:'none'}:
      current===2&&!fields.software?{action:'build',question:'app',next:'Example',proposal:queueCode,evidence:'{"action":"start","values":"{}"}'}:
      {action:'answer',proposal:'Fictional answer '+current,evidence:'Example',question:'none',next:'none'}
    return {raw:JSON.stringify(result),input:1,output:1}
  },row=>rows.push(row))
  assert.equal(rows.length,9)
  for(const [i,r] of rows.entries()){
    const item=r as {offer?:{program:{runtime:string}},eligible:boolean,grammar:boolean,repeat:boolean,blank:boolean}
    assert.equal(item.offer?.program.runtime,i===2?'app-1':undefined)
    assert(item.grammar)
    assert.equal(item.eligible,i%3===2)
    assert.equal(item.repeat,i%3===2)
    assert.equal(item.blank,i%3===2&&i!==2)
  }
})

test('EXP-175 · stop on an unavailable provider without another request',async()=>{
  let calls=0
  const rows:object[]=[]
  await assert.rejects(discoverApps(async()=>{calls++;throw Error('Unavailable')},r=>rows.push(r)),/Unavailable/)
  assert.equal(calls,1)
  assert.equal(rows.length,1)
})
