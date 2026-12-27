// Grading only. Freeze the narrow evidence before running the comparison.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {load} from '../scripts/eleven-strategy.ts'
import {selectiveMethod,shortComposition,type Calibration} from '../src/eight/strategy.ts'

const inputs:string[]=load('./eleven-practice.json','6614a6b2193674aeb4354b5d84b38633b9f04b42479daa1e7da76f0f7713eacb')
const key=load('../tests/eleven-practice-key.json','e6c095f7c723ab5f4a3e3adb8ea7619f45e0e66b4a559c603901655ce204a658')
const rows=readFileSync(0,'utf8').trim().split('\n').map(line=>JSON.parse(line))
const grades:number[]=JSON.parse(readFileSync(process.argv[2],'utf8'))
for(const list of [rows,grades,inputs,key])assert.equal(list.length,10)
const profile:Calibration={model:'gpt-6.3-astra',effort:'high',method:selectiveMethod,trials:[]}
const usage={calls:0,input:0,output:0,ms:0}
const outcomes=rows.map((row,index)=>{
  assert.equal(row.index,index)
  assert.deepEqual(row.steps,['strategy'])
  assert([0,1].includes(grades[index]))
  usage.calls++
  for(const field of ['input','output','ms'] as const){
    assert(Number.isFinite(row[field])&&row[field]>0)
    usage[field]+=Math.round(row[field])
  }
  const passed=grades[index]===1
  const reason=row.family!=='compose'?'route':shortComposition(inputs[index],row.text)?'eligible':'veto'
  if(reason==='eligible')profile.trials.push({id:'practice-'+index,passed,family:'compose'})
  return {reason,passed}
})
console.log(JSON.stringify({...profile,outcomes,usage},null,2))
