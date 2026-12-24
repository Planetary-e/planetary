import {readFileSync} from 'node:fs'
import {frozen} from '../scripts/ten-language.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {execute,preview} from '../src/tools/software.ts'
import {execution} from '../src/eight/execution.ts'
import {change,fresh} from '../src/objective/workspace.ts'
import type {ProjectTurn} from '../src/eight/mac-roles.ts'
import type {SoftwareAction} from '../src/eight/software.ts'
import {hour} from '../src/policy.ts'

const code='({step},{n=0})=>({text:String(n+step),state:{n:n+step}})'
const demo=()=>preview(code,'Counter',{step:4})

test('Untrusted functions cannot use ambient authority, change their contract or hold the process open',async()=>{
  const {program}=await demo()
  const run=(code:string)=>execute({...program,code},{step:2},{})
  const safe=await run('()=>({text:[typeof fetch,typeof process,typeof require,typeof Date,typeof WebAssembly,typeof Math.random].join(","),state:{}})')
  assert.equal(safe.text,Array(6).fill('undefined').join(','))
  for(const body of ['while(true){}','throw new Error()','return {text:"ok",state:{},send:true}',
    'return {text:"ok",state:{permissions:1},approved:true}','return {text:"x".repeat(9000),state:{}}',
    'return {text:"ok",state:{constructor:{}}}','return {text:"ok",state:{data:"a".repeat(20000)}}',
    'return {text:"ok",state:[]}','return {text:"x".repeat(32*1024*1024),state:{}}'])
    await assert.rejects(run('()=>{'+body+'}'))
  await assert.rejects(execute({...program,runtime:'python'},{step:2},{}))
  await assert.rejects(execute(program,{step:'2'},{}))
  await assert.rejects(execute(program,{step:2,also:true},{}))
  await assert.rejects(execute(program,{step:2},{},AbortSignal.abort()))
})

const generated=JSON.parse(readFileSync(new URL('./fixtures/alpha10-software-results.json',import.meta.url),'utf8'))
const bank=frozen('blind-key','4d89dac42b003a02e253e824a03f440b6579fe40f53420d5e6fee9821af6e577')
test('All five generated programs reproduce each full answer on unseen inputs without a provider',async()=>{
  assert.equal(generated.length,5)
  for(const [index,{tool}] of generated.entries()){
    let state={}
    assert.equal(bank[index].length,5)
    for(const {input,required} of bank[index]){
      const answer=await execute(tool.program,input,state)
      assert.deepEqual([answer.text],required)
      state=answer.state
      if(index===3)assert.deepEqual(state,{})
    }
  }
})

test('A hand-written Python implementation resumes an Astra-generated register and returns it to QuickJS',async()=>{
  const {program}=generated[2].tool
  const first=await execute(program,{action:'place',prop:'Moon',shelf:'Left'},{})
  // Compatibility fixture only. No generated source or user files go to Python.
  const input={action:'place',prop:'River',shelf:'Rear'}
  const next=spawnSync('python3',['-I','-S','-c',[
    'import json,sys','r=json.load(sys.stdin)','entries=dict(r["state"]["entries"])','item=r["input"]',
    'assert item["action"]=="place"','entries[item["prop"]]=item["shelf"]',
    'text="on %s, %d stored" % (item["shelf"], len(entries))',
    'print(json.dumps({"text":text,"state":{"entries":list(entries.items())}}))'].join('\n')],
    {input:JSON.stringify({input,state:first.state}),encoding:'utf8',timeout:3000})
  assert.equal(next.status,0)
  const result=JSON.parse(next.stdout)
  assert.deepEqual(result,await execute(program,input,first.state))
  const resumed=await execute(program,{action:'find',prop:'River',shelf:''},result.state)
  assert.equal(resumed.text,'on Rear, 2 stored')
  assert.deepEqual(resumed.state,result.state)
})

test('A project alone can review, start empty, resume, revoke, replace and restore a version',async()=>{
  let time=Date.now()
  type Ledger=Parameters<Parameters<typeof execution>[0]['storage']['save']>[0]
  let saved:Ledger|undefined
  const state=await change(fresh(time,true),{kind:'new',goal:'Check the batches',criterion:''},time,new AbortController().signal)
  const project=state.selected!
  const start=()=>execution({state:()=>state,roles:()=>undefined,available:()=>true,clock:()=>time,
    storage:{read:()=>structuredClone(saved),save:value=>{saved=structuredClone(value)}}})
  let queue=start()
  const status=()=>queue.snapshot()
  const apply=async(software:SoftwareAction,token=status().token,current=()=>true)=>
    queue.change({op:'software',token,project,software,approved:true},current)
  const offer=async()=>{
    const turn:ProjectTurn={source:'chatgpt',message:'Make a counter',answer:'Try this.',at:time,work:{kind:'answer',actions:['built','reviewed']}}
    ;(state.goals[0].thread??=[]).push(turn)
    queue.proposeTool(project,turn,await demo())
    return status().software!.offer!.id
  }
  const id=await offer()
  const initial=status().token,software={kind:'adopt',id} as const
  await assert.rejects(async()=>queue.change({op:'software',token:initial,project,software}))
  await assert.rejects(async()=>queue.change({op:'software',token:initial,project:'other',software,approved:true}))
  const run={kind:'run',id,input:{step:3}} as const
  await assert.rejects(apply(run))
  await apply(software)
  assert(!status().software?.active?.result)
  await assert.rejects(apply(run,initial))
  await apply(run)
  await queue.close()
  queue=start()
  assert.equal(status().software?.active?.result?.text,'3')
  let allowed=true
  const inFlight=apply(run,status().token,()=>allowed)
  allowed=false
  await assert.rejects(inFlight)
  assert.equal(status().software?.active?.runs,1)
  await apply(run)
  time++
  const second=await offer()
  await apply({kind:'adopt',id:second})
  assert(!status().software?.active?.result)
  await apply({kind:'undo',id:second})
  assert.equal(status().software?.active?.result?.text,'6')
  await apply({kind:'reset',id})
  assert(!status().software?.active?.result)
  await apply({kind:'forget',id})
  assert(!status().software)
  await offer()
  state.goals[0].thread=[]
  assert(!status().software)
  await offer()
  time+=169*hour
  assert(!status().software)
  assert(!saved?.shelves?.length)
  await queue.close()
})
