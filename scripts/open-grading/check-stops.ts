import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { generate,profiles,type Batch } from './generate.ts'
import { batchDigest } from './blind.ts'
import { compareReaders,validate,type Snapshot } from './report.ts'
import { cases } from './briefs.ts'
import { marks } from './reader.ts'
import { readStops,stopReport } from './stops.ts'

const flags=process.argv.slice(2)
try{
  assert(flags.every(f=>['--live','--json'].includes(f)))
  const ref:Snapshot=JSON.parse(readFileSync('benchmarks/open-grading-v1.json','utf8'))
  const sameProduct=validate(ref)
  const live=flags.includes('--live')
  if(live)assert(sameProduct)
  const saved=JSON.parse(readFileSync('benchmarks/open-stops-v1.json','utf8'))
  const recorded=stopReport(ref,saved)
  const batches:Batch[]=[]
  if(live){
    for(const p of profiles)batches.push(await generate(p,n=>{if(n%12===0)console.error(p,n)}))
    assert.equal(batchDigest(batches),ref.digest)
  }
  const current=live?await readStops(batches,ref,n=>{if(n%24===0)console.error('read',n)}):saved
  const result=live?stopReport(ref,current):recorded
  const stopped=profiles.flatMap((p,k)=>cases.flatMap((task,i)=>task.stop?
    [{index:k*cases.length+i,reference:ref.ratings[p][i]==='S'}]:[]))
  const previous=marks(ref.results)
  const cancellations=compareReaders(stopped.map(x=>x.reference),stopped.map(x=>previous[x.index]==='S'),
    stopped.map(x=>current.choices[x.index]==='A'))
  const evidence=!sameProduct?'Historical stop readings on a different product revision':
    live?'Fresh stop readings of identical proposals':'Recorded stop readings'
  if(flags.includes('--json'))console.log(JSON.stringify({evidence,...result,cancellations},null,2))
  else{
    console.log(evidence)
    console.log('Legacy here means the three-pass rubric. The new reader sees only the reply.')
    console.log('Generated replies',result.original)
    console.log('Generated replies to cancellations only',cancellations)
    console.log('Cancellation controls',result.scripted)
    console.table(result.fresh)
    console.log('Local usage',result.usage)
  }
  if(!sameProduct||current.choices!==saved.choices)process.exitCode=2
}catch{
  console.error('Stop review blocked. Check reference, proposal digest and local model setup.')
  process.exitCode=1
}
