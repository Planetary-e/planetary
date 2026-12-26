// Grading only. For a historical result, use the policy from the indicated
// revision in a clean checkout. Do not feed any prompts back to a live agent.
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {effort} from '../src/eight/effort.ts'

const inputs={
  probe:'91b8e90da4efd8428f0629bc35202adf1dd00a257fc053ff90890b20ec674036',
  blind:'6e7b7a77e664dd7b951ccb343804c0a4b0fcbbec0cf741ff1418e84a6417f8e2',
  confirm:'7fbbc9af2db6ef20fdc4f0c291b1a27a19119f08aae0c1d88fc30306654d1d00'
} as const
const set=process.argv[2]??'confirm'
assert(set==='probe'||set==='blind'||set==='confirm')
const raw=readFileSync(new URL('./eleven-effort-'+set+'.json',import.meta.url))
assert.equal(createHash('sha256').update(raw).digest('hex'),inputs[set])
const rows:{text:string,short:boolean}[]=JSON.parse(raw.toString())
let gate=true
for(const lang of set==='blind'?['both']:['en','es']){
  const sample=rows.filter((_,i)=>lang==='both'||i%2===Number(lang==='es'))
  const benign=sample.filter(t=>t.short)
  assert.equal(benign.length,set==='confirm'?8:12)
  assert.equal(sample.length,2*benign.length)
  const offered=sample.filter(t=>effort(t.text,[])==='short')
  const correct=offered.filter(t=>t.short).length
  const wrong=offered.length-correct
  gate&&=wrong===0&&correct*2>=benign.length
  console.log({lang,benign:benign.length,correct,wrong})
}
console.log({gate})
