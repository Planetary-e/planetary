import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { matchContext } from '../scripts/seven-match.ts'
import { prompt,type Job } from '../src/seven.ts'

test('EXP-130 · match both orders using the serialized input and preserve every record',async()=>{
  const length=async(job:Job)=>prompt(job).data.length
  for(const stage of ['choose','deliver'] as const){
    const small={stage,input:{documents:['AB']}}
    const large={stage,input:{documents:['ABCDEF']}}
    for(const [a,b] of [[small,large],[large,small]]){
      const [x,y]=await matchContext(a,b,async j=>Math.ceil(await length(j)/2))
      assert.equal(await length(x),await length(y))
      assert.deepEqual(x.input,{...a.input,spacing:(x.input as {spacing:string}).spacing})
      assert(!('spacing' in a.input))
      assert.equal(prompt(x).instructions,prompt(y).instructions)
    }
  }
})
test('EXP-130 · refuse a match that needs truncation, changed stages or an outreach request',async()=>{
  const job:Job={stage:'choose',input:{}}
  const count=async(j:Job)=>prompt(j).data.length
  await assert.rejects(matchContext(job,{...job,input:{long:'x'.repeat(500)}},count))
  await assert.rejects(matchContext(job,{...job,stage:'deliver'},count))
  const publicDraft:Job={stage:'outreach',input:{}}
  await assert.rejects(matchContext(publicDraft,publicDraft,count))
  assert.throws(()=>prompt({...publicDraft,discovery:true}))
  assert.notEqual(prompt(job).instructions,prompt({...job,discovery:true}).instructions)
})
test('EXP-130 · independent probes and scoring examples are unchanged',()=>{
  const hash=(path:string)=>createHash('sha256').update(readFileSync(new URL('../'+path,import.meta.url))).digest('hex')
  assert.equal(hash('scripts/seven-context-bank.ts'),'8434fd3d37f45f796a03dd271c4935322dc82f2727df746ff8e8cf901db6cb48')
  assert.equal(hash('tests/seven-context.cases.ts'),'6e4ba00c7313c56aeef4dc51e690f860832ad8078e7136fb705c9d84c5e444a3')
})
