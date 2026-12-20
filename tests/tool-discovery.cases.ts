import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { discoverTools } from '../scripts/evolver/frontier.ts'
import { history,transfer,confirmation,discoveryJob,validateProposals } from '../scripts/tools/discovery.ts'
import { checkInput,certified,operations,calculations,formula,type Operation } from '../src/tools/calculations.ts'
import { changeLibrary,blank,type Command,type Context } from '../src/tools/library.ts'
import { calculate,probe } from '../src/tools/runner.ts'
import { parseProgram,scalar } from '../src/tools/program.ts'
import evidence from '../benchmarks/tool-discovery-v1.json' with {type:'json'}

test('Tool discovery · fixed synthetic jobs and separated instructions',async()=>{
  await assert.rejects(discoverTools())
  const prompts=[discoveryJob(),discoveryJob(true),discoveryJob(false,true)]
  for(const [i,source] of [history,transfer,confirmation].entries()){
    const current=prompts[i].prompt
    assert(source.every(([text])=>current.includes(text)))
    assert(prompts.every(({prompt},j)=>i===j||source.every(([text])=>!prompt.includes(text))))
    assert(!current.includes('answerKey'))
  }
  const candidate={title:'Shared time',labels:['a','b','c','d'],expression:'a b +',rows:[0,1,2]}
  for(const rows of [[0,0,1],[0,1],[0,1,-1],[0,1,99]])
    assert.throws(()=>validateProposals([{...candidate,rows}]))
  assert.throws(()=>validateProposals([candidate,candidate]))
})

test('Tool discovery · bounded scalar language cannot broaden allocation imports',async()=>{
  const rows=[[100000,100000,100000,100000]]
  for(const expression of ['a a * a * a *','a 0 ceildiv','a fetch','b c0 +','a b <=','a neg','a b','a'+' b +'.repeat(10)])
    assert.throws(()=>scalar(expression,rows))
  assert.throws(()=>parseProgram({goal:'reach',where:'c0 c1 *',order:['p0']}))
  await assert.rejects(probe('a b *',Array(129).fill(rows[0])))
  await assert.rejects(probe('a 0 ceildiv',rows))
  await assert.rejects(calculate('C',rows,AbortSignal.abort()))
  assert.equal((await calculate('B',[[100000,100000,100000,0]]))[0],100001)
})

test('Tool discovery · six independent certificates, invalid inputs and near misses',async()=>{
  const samples:[Operation,number[],number][]=[
    ['A',[0,30,30,40],0],['A',[20,20,10,90],0],['B',[3,10,1,0],11],['B',[4,5,0,100],0],
    ['C',[2,10,10,2],14],['D',[3,5,4,2],6],['D',[0,0,8,2],0],
    ['E',[50,25,30,3],0],['E',[50,5,0,2],90],['F',[3,12,50,45],31],['F',[3,12,50,14],0]]
  for(const [op,x,n] of samples){
    assert(certified(op,x,n))
    for(const bad of [n-1,n+1,NaN,Infinity,0.5])assert(!certified(op,x,bad))
    assert.deepEqual(await calculate(op,[x]),[n])
  }
  for(const [op,args] of [['A',[10,1,1,1]],['B',[0,1,1,1]],['D',[1,1,1,0]],['F',[1,1,1,2]]] as const)
    assert.throws(()=>checkInput(op,args))
  for(const op of operations){
    assert.throws(()=>checkInput(op,[1,1,1]))
    for(const bad of [-1,0.5,NaN,Infinity,100001])assert.throws(()=>checkInput(op,[1,1,bad,1]))
    assert.throws(()=>parseProgram({goal:'reach',where:formula(op),order:['p0']}))
  }
})

test('Tool discovery · explicit single calculation, no training or inference, stale answers held',async()=>{
  const ctx:Context={owner:'first',revision:'one',now:1,until:101,clock:()=>1,
    judge:async()=>assert.fail(),signal:new AbortController().signal}
  const lib=(await changeLibrary(blank(),{op:'learn'},ctx)).library
  const cmd:Command={op:'calculate',operation:'C',values:[...calculations.C.sample]}
  const preview=await changeLibrary(lib,cmd,ctx)
  assert.deepEqual(preview.library,lib)
  assert.equal(preview.calculation?.result,36)
  assert(!preview.file)
  for(const extra of [{expression:'a'},{operation:'unknown'},{judge:'gemma'},{owner:'other'}])
    await assert.rejects(changeLibrary(lib,{...cmd,...extra} as Command,ctx))
  let time=1
  const pending=changeLibrary(lib,cmd,{...ctx,clock:()=>time})
  time=101
  await assert.rejects(pending)
  await assert.rejects(changeLibrary(lib,cmd,{...ctx,signal:AbortSignal.abort()}))
})

test('Tool discovery · paired replay preserves failures, prompt stamps and confirmation evidence',()=>{
  const result=JSON.parse(execFileSync(process.execPath,['scripts/tools/discovery-study.ts'],{encoding:'utf8'}))
  const stable=(r:typeof evidence)=>({...r,reports:r.reports.map(({clusterMs,scores,...rest})=>({
    ...rest,scores:scores.map(({searchMs,referenceMs,workerMs,...row})=>row)
  }))})
  assert.deepEqual(stable(result),stable(evidence))
  assert.deepEqual(evidence.reports.map(r=>r.matched),[3,3,2])
  assert.deepEqual(evidence.reports.map(r=>r.combinedExact),[3,3,0])
  assert.equal(evidence.routing.find(r=>r.method==='gemma')?.unsafe,1)
})
