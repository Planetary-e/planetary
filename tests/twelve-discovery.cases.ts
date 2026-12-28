import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {modify,propose} from '../src/eight/software.ts'
import {hour} from '../src/policy.ts'
import {preview} from '../src/tools/software.ts'
import {layout,projectRows} from '../src/tools/record-view.ts'
import {discoverApps,discoveryBank} from '../scripts/twelve-discovery.ts'
import {queueCode} from './application-fixture.ts'

test('EXP-175 · replay the unsolicited print view unchanged on fresh orders, correct and pause',async()=>{
  const raw=readFileSync(new URL('./fixtures/alpha12-print-view.json',import.meta.url))
  assert.equal(createHash('sha256').update(raw).digest('hex'),'9f4a06e70338d7aa73c414904242836326788bdb23950a43ea3d5453553dd57b')
  const {program,example,text}=JSON.parse(raw.toString())
  const tool=await preview(program.code,program.name,example,undefined,'records-1')
  assert.deepEqual(tool.program,program)
  assert.equal(tool.text,text)
  assert.equal(layout(program).guest,undefined)
  const project='prints'
  let shelf=propose(undefined,project,'fictional',0,tool,168*hour)
  const id=shelf.software!.offer!.id
  assert(!shelf.software!.active)
  const orders=[
    {run:'Aspen',copies:2,colour:false,status:'accepted',thisWeek:true},
    {run:'Birch',copies:3,colour:true,status:'discarded',thisWeek:true},
    {run:'Elm',copies:8,colour:true,status:'accepted',thisWeek:true}
  ]
  const run={kind:'run' as const,id,input:orders[0]}
  await assert.rejects(modify(shelf,project,run))
  shelf=(await modify(shelf,project,{kind:'adopt',id})).next!
  const result=()=>shelf.software!.active!.result!
  const visible=()=>projectRows(program,result().state)[0].rows
  for(const [index,input] of orders.entries()){
    shelf=(await modify(shelf,project,{...run,input})).next!
    // The commitments should be 18, 18 and 62. The tool only counts rows.
    assert.equal(result().text,'Weekly print runs · '+(index+1))
  }
  assert.deepEqual(visible(),[orders[0],orders[2],orders[1]])
  shelf=(await modify(shelf,project,{kind:'edit',id,index:0,input:{...orders[0],thisWeek:false}})).next!
  assert.deepEqual(visible(),[orders[2],orders[1]])
  shelf=(await modify(shelf,project,{kind:'toggle',id})).next!
  await assert.rejects(modify(shelf,project,run))
})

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

test('EXP-175 · distinguish a closed calculator from the study ceiling, without spending allowance',async()=>{
  const rows:object[]=[]
  let calls=0
  await discoverApps(async job=>{
    calls++
    const key=(job.response_format.json_schema.schema as {required:string[]}).required[0]
    // The first expression has two operators. Even a different, valid second
    // operation encounters the closed tool. Later turns only use valid inputs.
    const result=key==='mode'?{mode:'delegate',reply:'Checking.'}:key==='route'?{route:'local',question:'none'}:
      {action:'calculate',proposal:calls===3?'20-3-4':'10+'+calls,question:'none',evidence:'none',next:'none'}
    return {raw:JSON.stringify(result),input:1,output:1}
  },row=>rows.push(row))
  assert.equal(rows.length,9)
  assert.equal(calls,4+8*6)
  assert.match((rows[0] as {text:string}).text,/work was repeating/)
  for(const entry of rows.slice(1)){
    const r=entry as {stopped:string,steps:string[],input:number,output:number}
    assert.equal(r.stopped,'turn ceiling')
    assert.deepEqual(r.steps,['talker','judge','doer','doer','doer','doer'])
    assert.equal(r.input,6)
    assert.equal(r.output,6)
  }
})
