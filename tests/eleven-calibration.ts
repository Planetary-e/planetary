// Grading side only. No private prompt, model answer or rubric enters the profile.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {method,type Calibration} from '../src/eight/strategy.ts'

const key=readFileSync(new URL('./eleven-training-key.json',import.meta.url))
assert.equal(createHash('sha256').update(key).digest('hex'),'f3427abcbc91faf0f65468cee1f9adcf4a232b87fb696a53fbdb26f756b46fe2')
const {families:grades,grades:passes}:{families:('edit'|'compose')[],grades:number[]}=JSON.parse(readFileSync(process.argv[2],'utf8'))
assert.equal(grades.length,8)
for(const name of ['edit','compose'])assert.equal(grades.filter(g=>g===name).length,4)
const rows=readFileSync(0,'utf8').trim().split('\n').map(s=>JSON.parse(s))
assert.equal(rows.length,8)
assert.equal(passes.length,8)
const usage={calls:0,input:0,output:0,ms:0}
const profile:Calibration={
  model:'gpt-6.3-astra',effort:'high',method,
  trials:rows.map((r,i)=>{
    assert.equal(r.index,i)
    assert.deepEqual(r.steps,['strategy'])
    assert(passes[i]===0||passes[i]===1)
    usage.calls++
    for(const k of ['input','output','ms'] as const){
      assert(Number.isFinite(r[k])&&r[k]>0)
      usage[k]+=Math.round(r[k])
    }
    return {id:'training-'+i,family:grades[i],passed:!!passes[i]&&r.family===grades[i]}
  })
}
console.log(JSON.stringify({...profile,usage},null,2))
