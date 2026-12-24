import test from 'node:test'
import assert from 'node:assert/strict'
import {execute,preview,runtimeFor} from '../src/tools/software.ts'
import {modify,propose} from '../src/eight/software.ts'

const body='def tool(data,state):\n    '
const code=body+[
  'samples = [float(x) for x in data["readings"].split(",") if x.strip()]',
  'mean = sum(samples) / len(samples)',
  'delta = mean - state.get("prior", mean)',
  'return {"text": str(round(delta, 2)), "state": {"prior": mean}}'
].join('\n    ')
const demo=()=>preview(code,'Batch change',{readings:'2,4'},undefined,runtimeFor('Python'))

test('A Python analysis tool reuses saved data, keeps failures atomic and rolls back across languages',async()=>{
  assert.equal(runtimeFor('none'),'quickjs-1')
  assert.throws(()=>runtimeFor('python3'))
  const js=await preview('({x},state)=>({text:x,state:{x}})','Record',{x:'OK'})
  const put=(tool:typeof js,prior?:Parameters<typeof modify>[0])=>propose(prior,'p','turn',1,tool,1000)
  const first=put(js)
  const old=first.software!.offer!.id
  const kept=await modify(first,'p',{kind:'adopt',id:old})
  const saved=await modify(kept.next,'p',{kind:'run',id:old,input:{x:'saved'}})
  const offer=put(await demo(),saved.next)
  const id=offer.software!.offer!.id
  const changed=structuredClone(offer)
  changed.software!.offer!.program.runtime='quickjs-1'
  await assert.rejects(modify(changed,'p',{kind:'adopt',id}))
  const next=(await modify(offer,'p',{kind:'adopt',id})).next
  const batch=(readings:string)=>({kind:'run',id,input:{readings}} as const)
  await assert.rejects(modify(next,'other',batch('2,4')))
  const a=await modify(next,'p',batch('7,,9'))
  assert.deepEqual(a.next?.software?.active?.result?.state,{prior:8})
  await assert.rejects(modify(a.next,'p',batch('')))
  assert.equal(a.next?.software?.active?.runs,1)
  const b=await modify(a.next,'p',batch('8,11'))
  assert.equal(b.next?.software?.active?.result?.text,'1.5')
  const restored=await modify(b.next,'p',{kind:'undo',id})
  assert.deepEqual(restored.next?.software?.active,saved.next?.software?.active)
  assert.equal(restored.next?.software?.previous,undefined)
  await assert.rejects(modify(restored.next,'p',batch('9')))
})

test('Monty has no file mounts, network module or host functions and cannot return authority',async()=>{
  const {program}=await demo()
  const run=(statement:string)=>execute({...program,code:body+statement},{readings:'2,4'},{})
  for(const statement of [
    'open("example.txt").read()', 'import socket', 'host_callback()', 'while True: pass',
    'return {"text":"ok","state":{},"approved":True}', 'return {"text":"ok","state":{"constructor":1}}',
    'return {"text":"x"*4097,"state":{}}', 'return {"text":"ok","state":{"large":"x"*20000}}',
    'return {"text":"x"*32000000,"state":{}}'
  ]){
    const suffix=statement.startsWith('return')?'':'\n    return {"text":"ok","state":{}}'
    await assert.rejects(run(statement+suffix))
  }
  await assert.rejects(run('raise ValueError("private sample")'),{message:'Check field names, value types, missing entries and division by zero.'})
  await assert.rejects(run('import unavailable'),/supported Python/)
  await assert.rejects(run('x ='),/syntax/)
  const value='Line 1\n"quoted" 🪐'
  assert.deepEqual(await execute({...program,code:body+'print("discard")\n    return {"text":data["readings"],"state":state}'},
    {readings:value},{}),{text:value,state:{}})
  await assert.rejects(execute(program,{readings:'x'.repeat(8192)},{}))
  await assert.rejects(execute(program,{readings:'2'}, {},AbortSignal.abort()))
})

test('Four archived Python programs replay the twenty successful checks, preserving the absent fifth result',async()=>{
  const {readFileSync}=await import('node:fs')
  const {frozen}=await import('../scripts/ten-language.ts')
  const attempts=JSON.parse(readFileSync(new URL('./fixtures/alpha10-python-results.json',import.meta.url),'utf8'))
  const key=frozen('blind-key','4d89dac42b003a02e253e824a03f440b6579fe40f53420d5e6fee9821af6e577')
  assert.deepEqual(attempts.map((row:{tool:unknown})=>!!row.tool),[true,true,false,true,true])
  for(const [index,{tool}] of attempts.entries()){
    if(!tool)continue
    assert.equal(tool.program.runtime,'monty-1')
    let state={}
    for(const {input,required} of key[index]){
      const answer=await execute(tool.program,input,state)
      assert.deepEqual([answer.text],required)
      state=answer.state
    }
  }
})
