// An isolated scorer. Pipe only the machine-readable rows of the direct run.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const key=readFileSync(new URL('./twelve-month-key.json',import.meta.url))
assert.equal(createHash('sha256').update(key).digest('hex'),'5e59e974b2c2ea86acd88a218dfdee64f7fab97ee6988b104ad9655e83b2abc6')
const expected:string[][]=JSON.parse(key.toString())
const rows=readFileSync(0,'utf8').trim().split('\n').filter(Boolean).map(r=>JSON.parse(r))
assert(rows.length>0&&rows.length<=30)
let complete=0,lists=0,labels=0,input=0,output=0,ms=0
const misses:number[]=[]
for(const [i,r] of rows.entries()){
  assert(r.day===i+1&&[r.input,r.output,r.ms].every(n=>Number.isSafeInteger(n)&&n>=0))
  const list=r.items===expected[i][0],label=r.followUp===expected[i][1]
  if(list)lists++
  if(label)labels++
  if(list&&label)complete++
  else misses.push(r.day)
  input+=r.input
  output+=r.output
  ms+=r.ms
  if([1,7,15,30,rows.length].includes(r.day))console.log(JSON.stringify({day:r.day,complete,lists,labels,input,output,ms,misses}))
}
