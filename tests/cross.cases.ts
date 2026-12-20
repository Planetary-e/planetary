import test from 'node:test'
import assert from 'node:assert/strict'
import { formatJob } from '../src/qwen.ts'
import { actions } from '../src/evolver.ts'
import { batch, development, invention, parse, runStage, type Record106 } from '../scripts/evolver/cross.ts'
import { schedule } from '../scripts/evolver/cross-plan.ts'
import { blocks } from '../scripts/evolver/cross-cases.ts'
import { models, score, type Role } from '../scripts/evolver/cross-score.ts'
import { runFrontierCross } from '../scripts/evolver/frontier.ts'

test('Evolver crossover · same blinded records and decoding profile across every arm',async()=>{
  const plan=schedule()
  assert.equal(plan.length,20)
  for(const [index,rows] of blocks.entries()){
    const jobs=plan.filter(p=>p.block===index)
    assert.deepEqual(jobs.map(x=>x.arm).sort(),[0,1,2,3,4])
    for(const {task} of jobs){
      assert.deepEqual(Object.values(JSON.parse(task.data)),rows.map(({list,change})=>({list,change})))
      assert.doesNotMatch(task.instructions,/Gemma|Astra|expected/i)
      const req=formatJob(task,{effort:'high',loop:false})
      assert.equal(req.cache_prompt,false)
      assert.equal(req.max_tokens,960)
      assert(req.chat_template_kwargs.enable_thinking)
    }
  }
  const task=invention('A'.repeat(12),'B'.repeat(12))
  assert.equal(JSON.parse(task.data).length,12)
  assert(blocks.flat().every(x=>!task.data.includes(x.change)))
  assert.throws(()=>batch(development.slice(1)))
  assert.throws(()=>parse(task,{procedure:'x'.repeat(751)}))
  assert.throws(()=>parse(batch(development),{a:'X'}))
  assert.throws(()=>parse(task,{procedure:'note',approve:true}))
  await assert.rejects(runFrontierCross())
})

function reference(who:Role,block:number,arm:number):Record106{
  return {model:models[who],effort:'high',input:100,output:20,ms:100,
    value:blocks[block].map(r=>arm===1&&r.expected==='X'?'A':r.expected).join('')}
}
function fixture(who:Role){
  return schedule().map(({block,arm,digest})=>({block,arm,digest,...reference(who,block,arm)}))
}

test('Evolver crossover · record alignment, safety and no duplicate case weighting',()=>{
  const data={gemma:fixture('gemma'),astra:fixture('astra')}
  const result=score(data)
  assert.equal(result.gemma.baseline.correct,48)
  assert.equal(result.astra.gemma.meanCorrect,42)
  assert.equal(result.astra.gemma.newRiskCases,12)
  assert.equal(result.astra.gemma.first.missedClarification,12)
  assert.equal(result.astra.gemma.second.missedClarification,0)
  assert.equal(result.gemma.astra.first.byClass.length,actions.length)
  assert.equal(result.interaction,0)
  for(const overrides of [{digest:''},{value:'X'},{model:'other'},{effort:'off'},{ms:-1},{block:99},{arm:99},{output:961}]){
    const changed=structuredClone(data)
    Object.assign(changed.gemma[0],overrides)
    assert.throws(()=>score(changed))
  }
  assert.throws(()=>score({...data,astra:data.astra.slice(1)}))
  assert.throws(()=>score({...data,gemma:data.gemma.reverse()}))
})

test('Evolver crossover · bounded stages, independent prompts and no unregistered command',async()=>{
  const answers=fixture('astra')
  const seen:Record106[]=[]
  await runStage('test',async task=>{
    const i=seen.length
    assert.deepEqual(task,schedule()[i].task)
    return answers[i]
  },record=>seen.push(record))
  assert.equal(seen.length,20)
  const drafts:Record106[]=[]
  await runStage('invent',async task=>{
    if(drafts.length)assert(task.instructions.includes('first procedure'))
    return {...answers[0],value:drafts.length?'second procedure':'first procedure'}
  },record=>drafts.push(record))
  assert.equal(drafts.length,2)
  await assert.rejects(runStage('send',async()=>assert.fail()))
})
