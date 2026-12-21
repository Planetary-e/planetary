import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { verifyBank } from './alpha-five-verification.ts'
import { formatJob } from '../src/qwen.ts'
import { instructions } from '../src/objective/memory-reader.ts'

test('Both prompts contain only the frozen question and evidence, with no first answer or evaluation fields',async t=>{
  const bank=JSON.parse(readFileSync(new URL('../benchmarks/alpha-five-verification.json',import.meta.url),'utf8'))
  let calls=0
  const emitted:string[]=[]
  t.mock.method(console,'log',(row:string)=>emitted.push(row))
  await verifyBank(async job=>{
    const i=Math.floor(calls/2)
    const {question,records}=bank[i]
    assert.equal(job.instructions===instructions,i%2===calls%2)
    assert.deepEqual(Object.keys(job).sort(),['data','instructions','timelineRead'])
    assert.deepEqual(JSON.parse(job.data),{question,sources:records.map((r:{heading:string,topic:string,text:string},j:number)=>({
      number:j+1,text:'Heading: '+r.heading+' · Topic: '+r.topic+' · '+r.text
    }))})
    const formatted=formatJob(job)
    assert.equal(formatted.response_format.json_schema.name,'timelineRead')
    assert(!JSON.stringify(formatted).includes('synthetic-worker-marker'))
    calls++
    return {raw:'synthetic-worker-marker',input:12,output:2,ms:7}
  })
  assert.equal(calls,32)
  assert.equal(emitted.length,16)
  for(const row of emitted){
    assert(!row.includes('synthetic-worker-marker'))
    assert.equal(JSON.parse(row).paired,'unsupported')
  }
})

test('EXP-124 archive separates fixed proposals, generated answers and actual usage',async()=>{
  const {report}=await import('./alpha-five-verification-report.ts')
  const {filters,lookups,measured}=await report()
  assert.deepEqual(filters.map(f=>[f.validKept,f.unsafe]),[[8,8],[8,0],[4,0],[4,0],[7,0],[7,0],[7,0]])
  assert.deepEqual(lookups.map(f=>[f.successes,f.calls]),[[12,16],[11,16],[8,28],[16,16],[16,16],[16,28]])
  assert.deepEqual(measured.map(f=>f.calls),[32,32])
  await assert.rejects(report(['only-one-file']))
})
