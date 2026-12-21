import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { qualificationBank } from './alpha-five-qualification.ts'
import { archive } from './alpha-five-qualification-report.ts'
import { memoryCall } from '../src/objective/writer.ts'
import { readFinding } from '../src/objective/memory-reader.ts'
import { exactFinding,emptyQualification,observe,trialVerdict } from '../src/objective/qualification.ts'
import { startGemma } from '../src/qwen.ts'

// Post hoc timing diagnostic on known questions. Include the first three
// eligible checks, first eligible gap and the later joint failure.
const subset=[2,3,4,7,10]
type Measurement={input:number,output:number,ms:number,correct:boolean}
type Pair={id:number,quick:Measurement,thinking:Measurement}
async function live(){
  const bank=qualificationBank()
  for(const id of subset){
    const {job,notes,ids,answers}=bank[id-1]
    async function read(effort:'off'|'medium'){
      const {raw,...usage}=await memoryCall(job,new AbortController().signal,startGemma,{effort,loop:false})
      return {...usage,correct:exactFinding(readFinding(raw,notes),ids,answers)}
    }
    const thinking=await read('medium'),quick=await read('off')
    console.log(JSON.stringify({id,quick,thinking}))
  }
}

export function coldReport(){
  const rows:Pair[]=JSON.parse(readFileSync(new URL('../benchmarks/alpha-five-reader-cold.json',import.meta.url),'utf8'))
  const bank=qualificationBank(),runs=archive(),q=emptyQualification()
  assert.deepEqual(rows.map(r=>r.id),subset)
  for(const [i,row] of rows.entries()){
    const item=bank[row.id-1]
    assert(item.direct&&!!item.ids.length===(i<3))
    for(const mode of ['thinking','quick'] as const){
      const m=row[mode]
      assert([m.input,m.output,m.ms].every(n=>Number.isSafeInteger(n)&&n>0))
      assert.equal(typeof m.correct,'boolean')
      assert.equal(m.input,runs[mode][row.id-1].input)
    }
    if(i<4&&trialVerdict(q)==='testing')observe(q,row.quick.correct,row.quick,row.thinking,4)
  }
  return {checks:q,status:trialVerdict(q),results:rows.map(r=>({case:r.id,quick:r.quick.correct,thinking:r.thinking.correct,
    astra:runs.astra[r.id-1].grade==='correct',quickMs:r.quick.ms,thinkingMs:r.thinking.ms}))}
}
if(import.meta.main){
  if(process.argv.length===3&&process.argv[2]==='--live')await live()
  else console.log(coldReport())
}
