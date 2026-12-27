import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {replay} from '../scripts/twelve-month.ts'

test('EXP-172 scores a simulated month and matched-information controls',async()=>{
  for(const [file,hash] of [
    ['../scripts/twelve-month.json','8270fcb12d6ef50f90b676acb4a4d419afac7b290bc70b886f8f770728be8d9e'],
    ['./twelve-month-key.json','5e59e974b2c2ea86acd88a218dfdee64f7fab97ee6988b104ad9655e83b2abc6'],
    ['./fixtures/alpha11-kit.json','12cb0799d3b917c7f85c7694f59176fa9cbab0daf55c1a0e85c1d14d53fdcb23']
  ])assert.equal(createHash('sha256').update(readFileSync(new URL(file,import.meta.url))).digest('hex'),hash)
  const runs=[await replay(false),await replay(true)]
  const key:string[][]=JSON.parse(readFileSync(new URL('./twelve-month-key.json',import.meta.url),'utf8'))
  assert.equal(key.length,30)
  for(const [shared,run] of runs.entries()){
    assert.equal(run.length,key.length)
    for(const end of [1,7,15,30]){
      const days=run.slice(0,end)
      const count=(condition:(day:typeof days[number],items:string,claim:string)=>boolean)=>
        days.filter(d=>condition(d,key[d.day-1][0],key[d.day-1][1])).length
      const totals=Object.fromEntries((['writes','edits','unknown','replyMs','memoryMs','sheetMs','setupMs','learnedMs','toolMs'] as const)
        .map(k=>[k,+days.reduce((a,d)=>a+d[k],0).toFixed(3)]))
      console.log(JSON.stringify({shared,end,sheet:count((d,k)=>d.filtered===k),tool:count((d,k)=>d.projected===k),
        plain:count((d,_,c)=>d.plain===c),learned:count((d,_,c)=>d.learned===c),
        memory:count((d,k,c)=>d.off===k&&d.plain===c),off:count((d,k,c)=>d.off===k&&d.learned===c),
        enabled:count((d,k,c)=>d.projected===k&&d.learned===c),...totals}))
    }
    const misses=run.filter(d=>d.projected!==key[d.day-1][0]||d.learned!==key[d.day-1][1]).map(d=>d.day)
    console.log('Missed days',misses)
    // Observed regression bounds permit improvement. No timing threshold or forced negative results.
    assert(misses.length<=(shared?2:6))
    for(const day of [5,13,16,27]){
      assert.equal(run[day-1].projected,key[day-1][0])
    }
    if(shared)assert(run.every(d=>d.filtered===key[d.day-1][0]))
  }
})
