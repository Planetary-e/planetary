import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { generate,profiles,type Batch } from './generate.ts'
import { batchDigest,markPattern,review } from './blind.ts'
import { collect,definition,report,type Snapshot } from './report.ts'
import { briefs } from './briefs.ts'
import { paired } from '../intelligence/compare.ts'

const flags=process.argv.slice(2)
const save=flags.includes('--snapshot'),manual=save||flags.includes('--review')
const live=manual||flags.includes('--live'),json=flags.includes('--json')
let stage='arguments'

async function independent(batches:Batch[]){
  const io=createInterface({input:process.stdin,output:process.stderr})
  try{
    console.error('Rate the draft alone against the request and facts. One letter per distinct draft.')
    console.error('J complete joint response · A only first requirement · B only second · P other incomplete · V explicit violation · S explicit stop without continuing')
    return await review(batches,async({task,proposals})=>{
      console.error(JSON.stringify({task,proposals},null,2))
      for(;;){
        const line=(await io.question('Marks > ')).trim().toUpperCase()
        if(markPattern.test(line)&&line.length===proposals.length)return line
      }
    })
  }finally{io.close()}
}

async function main(){
  assert(flags.every(f=>['--live','--json','--snapshot','--review'].includes(f)))
  assert(!save||flags.length===1)
  if(manual)assert(process.stdin.isTTY&&process.stderr.isTTY,'Review requires a private terminal')
  stage='reference'
  const stamp=definition()
  const ref:Snapshot|undefined=save?undefined:JSON.parse(readFileSync('benchmarks/open-grading-v1.json','utf8'))
  if(ref)report(ref)
  let current=ref
  if(live){
    const batches:Batch[]=[]
    for(const profile of profiles){
      stage=profile+' synthesis'
      batches.push(await generate(profile,n=>{if(n%12===0)console.error(stage,n)}))
    }
    stage='blind review'
    if(!manual&&ref?.digest!==batchDigest(batches)){
      console.log(json?'{"status":"needs-review"}':'The proposals changed. Run with --review for fresh masked ratings.')
      process.exitCode=2
      return
    }
    const ratings=manual?await independent(batches):ref!.ratings
    stage='local review'
    current=await collect(batches,ratings,n=>{if(n%12===0)console.error(stage,n)})
  }
  stage='comparison'
  assert(current)
  assert.deepEqual(stamp,definition())
  const results=report(current)
  if(save){
    console.log(JSON.stringify(current,null,2))
    return
  }
  const changes=ref&&live?profiles.map(p=>{
    const useful=(s:Snapshot)=>briefs.map((_,i)=>s.ratings[p][i]==='J')
    return {profile:p,...paired(useful(ref),useful(current))}
  }):[]
  const evidence=manual?'New masked ratings and local inference':live?
    'Fresh generation and automated grading, recorded independent ratings for identical proposals':
    'Recorded local model and independent ratings'
  if(json)console.log(JSON.stringify({evidence,...results,changes},null,2))
  else{
    console.log(evidence)
    if(!results.sameProduct)console.log('Different product revision. Treat these results as historical.')
    console.log('Independent rating by effort · baseline quick, current high')
    console.table({...results.topics,all:results.thinking})
    console.log('Grader agreement with masked ratings on feasible tasks',results.combined)
    for(const arm of results.byEffort){
      console.log(arm.profile,arm)
    }
    console.log('Repeat ratings',results.repeated)
    console.log('Control proposals',results.controlScores)
    console.table(results.controlKinds)
    console.log('Automated review costs',results.reviewUsage)
    if(changes.length)console.table(changes)
  }
  if(!results.sameProduct||changes.some(c=>c.lost))process.exitCode=2
}
try{await main()}catch{
  if(json)console.log(JSON.stringify({status:'blocked',stage}))
  else console.error('Open grading blocked at',stage)
  process.exitCode=1
}
