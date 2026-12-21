import test from 'node:test'
import assert from 'node:assert/strict'
import { inputs } from './alpha-five-models.ts'
import { run } from './alpha-five-writer.ts'
import { withinAllowance } from './alpha-five-astra.ts'
import { evaluate,overlap } from './alpha-five-model-report.ts'
import { formatJob } from '../src/qwen.ts'
import { checkClaim } from '../src/objective/claim.ts'

test('Transfer probes have independent, current supporting records and no orphan keys',()=>{
  const {histories,rubric}=inputs('transfer')
  assert.equal(histories.length,6)
  assert.equal(rubric.length,histories.length)
  for(const [i,c] of histories.entries()){
    const k=rubric[i]
    assert.equal(k.id,c.id)
    assert.equal(k.claims.length,3)
    assert.equal(k.claims.filter(x=>x.status==='denied').length,1)
    assert.deepEqual(k.answers.map(x=>x.required.length).sort(),[0,2])
    for(const [j,t] of c.turns.entries()){
      const {id,...ref}=k.claims[j]
      assert.equal(id,t.id)
      assert.ok(t.age<t.days&&!t.replace)
      checkClaim({speaker:t.speaker,text:t.text},ref)
    }
    for(const [j,a] of k.answers.entries()){
      assert.equal(a.id,c.questions[j].id)
      assert.equal(a.required.length,new Set(a.required).size)
      assert.equal(!!a.answer,!!a.required.length)
      assert.ok(a.required.every(id=>k.claims.some(x=>x.id===id&&x.status!=='uncertain')))
    }
  }
})

test('Reader-only jobs omit answer keys, project IDs, writer calls and withheld evidence',async()=>{
  const tasks=inputs('transfer'),seen:string[]=[]
  const result=await run({...tasks,readerOnly:true,before:async()=>{},start:async()=>({
    closed:false,close:async()=>{},async choose(input){
      const job=formatJob(input,{effort:'medium',loop:false})
      assert.equal(job.max_tokens,448)
      assert.equal(job.response_format.json_schema.name,'timelineRead')
      const data=JSON.parse(job.messages[1].content)
      assert.deepEqual(Object.keys(data),['question','sources'])
      const i=Math.floor(seen.length/2)
      const allowed=tasks.rubric[i].claims.filter(x=>x.status!=='uncertain')
      assert.equal(data.sources.length,allowed.length)
      for(const row of data.sources){
        assert.deepEqual(Object.keys(row),['number','text'])
        assert.ok(allowed.some(x=>row.text.includes(x.quote)))
      }
      seen.push(data.question)
      return JSON.stringify({answer:'',question:'Which record?',source:0,other:0})
    }
  })})
  assert.deepEqual(seen,tasks.histories.flatMap(c=>c.questions.map(q=>q.question)))
  const trial={...result,model:'fixture',set:'transfer' as const,effort:'medium'}
  assert.equal(evaluate(trial,trial).strict,6)
  assert.equal(result.writes.length,0)
  const reversed={...trial,results:[...trial.results].reverse()}
  assert.equal(evaluate(reversed,trial).gains,0)
  reversed.results[0]=reversed.results[1]
  assert.throws(()=>evaluate(reversed,trial))
})

test('Astra gate refuses incomplete or exhausted included usage and reserves headroom',()=>{
  const codex={primary:{usedPercent:1},secondary:{usedPercent:40},rateLimitReachedType:null,spendControlReached:false}
  const result={ordinaryUsageAllowed:true,rateLimitsByLimitId:{codex}}
  assert.equal(withinAllowance(result),true)
  for(const ordinaryUsageAllowed of [null,false,undefined]){
    assert.equal(withinAllowance({...result,ordinaryUsageAllowed}),false)
  }
  for(const patch of [{primary:null},{primary:{usedPercent:null}},{primary:{usedPercent:80}},
    {secondary:{usedPercent:90}},{spendControlReached:true},{rateLimitReachedType:'spent'}]){
    assert.equal(withinAllowance({...result,rateLimitsByLimitId:{codex:{...codex,...patch}}}),false)
  }
})

test('Isolated writer never asks a reader and overlap excludes unattempted cases',async()=>{
  const tasks=inputs('transfer')
  const seen:string[]=[]
  const result=await run({...tasks,conditions:[],before:async()=>{},start:async()=>({
    closed:false,close:async()=>{},async choose(input){
      const job=formatJob(input)
      const data=JSON.parse(job.messages[1].content)
      assert.equal(job.response_format.json_schema.name,'attribution')
      assert.deepEqual(Object.keys(data),['speaker','text'])
      seen.push(data.text)
      return '{}'
    }
  })})
  assert.deepEqual(seen,tasks.histories.flatMap(c=>c.turns.map(t=>t.text)))
  assert.equal(result.results.length,0)
  assert.equal(result.writes.length,18)
  const trial={...result,model:'fixture',set:'transfer' as const,effort:'off'}
  const partial={...trial,writes:trial.writes.slice(3)}
  assert.deepEqual(overlap([trial,partial]).map(s=>s.rejected),[15,15])
})
