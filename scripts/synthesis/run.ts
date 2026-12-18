import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { generate,profiles,type Batch } from './generate.ts'
import { collect,definition,report,type Snapshot } from './report.ts'

export const referencePath=fileURLToPath(new URL('../../benchmarks/synthesis-v1.json',import.meta.url))
const flags=process.argv.slice(2)
const json=flags.includes('--json'),save=flags.includes('--snapshot'),live=flags.includes('--live')||save
let stage='arguments'

async function run(){
  assert(flags.every(f=>['--live','--json','--snapshot'].includes(f))&&(!save||flags.length===1))
  const initial=definition()
  stage='reference'
  const reference:Snapshot|undefined=save?undefined:JSON.parse(readFileSync(referencePath,'utf8'))
  if(reference)report(reference)
  let current=reference
  if(live){
    const batches:Batch[]=[]
    for(const profile of profiles){
      stage=profile+' synthesis'
      batches.push(await generate(profile,n=>{if(n%6===0)console.error(stage,n)}))
    }
    stage='blinded observer'
    current=await collect(batches,n=>{if(n%24===0)console.error(stage,n)})
  }
  stage='comparison'
  assert(current)
  assert.deepEqual(initial,definition())
  const result=report(current,live?reference:undefined)
  const evidence=live?'Fresh local inference':'Recorded decisions and current fixed reader checks'
  if(save){
    console.log(JSON.stringify(current,null,2))
    return
  }
  if(json)console.log(JSON.stringify({evidence,...result},null,2))
  else{
    console.log(evidence)
    if(!result.sourceMatches)console.log('Reference product differs from this checkout. Repeat with --live.')
    console.log('Same proposal scored twice. Baseline uses the leading label. Current uses the blinded reader.')
    for(const arm of result.results){
      console.log(arm.profile,'· EXP-053 leading labels reproduced',arm.strictReproduced,'· mentions reproduced',arm.mentionsReproduced)
      console.table({original:arm.original,firstBatch:arm.firstBatch,transfer:arm.transfer,fresh:arm.fresh,...arm.cohorts})
      if(arm.semanticChange)console.log('Semantic change against the recorded product',arm.semanticChange)
      console.log('Generation',arm.usage)
    }
    console.log('Semantic change from quick to high',result.thinkingEffect)
    console.log('Thinking effect on the untouched transfer cohort',result.transferThinking)
    console.log('Final reader holdout',result.holdout)
    console.log('Direct object checks',result.objectChecks)
    console.log('Diagnostic observer only. Agreement requires an explicit A, B or C in both readings.',result.observerUsage)
  }
  // Withheld or unsupported outputs remain in the denominator. The new
  // metric never overrides a failed baseline or authorizes a product action.
  if(result.results.some(r=>!r.strictReproduced||!r.mentionsReproduced||r.semanticChange?.lost)||
    (!result.sourceMatches&&!live))process.exitCode=2
}
if(import.meta.main)try{await run()}catch{
  const blocked={status:'blocked',stage}
  if(json)console.log(JSON.stringify(blocked))
  else console.error('Synthesis evaluation blocked at',stage)
  process.exitCode=1
}
