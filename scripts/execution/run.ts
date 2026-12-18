import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { arrange,decode,digest,drafts,legal,packet } from './blind.ts'
import { definition,report,snapshot } from './report.ts'
import { generate } from './generate.ts'
import { review } from './reviewer.ts'

async function grade(rows:string[][]){
  const key=arrange(),codes=[]
  const terminal=createInterface({input:process.stdin,output:process.stderr})
  try{
    console.error('Rate each distinct proposal. J usable, R restatement, P partial or missing, V violation, S explicit stop.')
    for(const entry of key){
      const panel=packet(rows,entry)
      console.error(JSON.stringify(panel,null,2))
      for(;;){
        const code=(await terminal.question('Marks > ')).trim().toUpperCase()
        if(legal.test(code)&&code.length===panel.proposals.length){codes.push(code);break}
      }
    }
  }finally{terminal.close()}
  return decode(rows,key,codes)
}

async function main(){
  const flags=process.argv.slice(2)
  assert(flags.every(f=>['--live','--review','--json','--snapshot'].includes(f)))
  const save=flags.includes('--snapshot'),manual=save||flags.includes('--review'),live=manual||flags.includes('--live')
  if(save)assert.equal(flags.length,1)
  if(manual)assert(process.stdin.isTTY&&process.stderr.isTTY)
  const start=definition()
  const ref=save?undefined:JSON.parse(readFileSync('benchmarks/execution-v1.json','utf8'))
  if(ref)report(ref)
  let current=ref
  if(live){
    const progress=(label:string)=>(n:number)=>{if(n%12===0)console.error(label,n)}
    const before=await generate(true,progress('Baseline'))
    const after=await generate(false,progress('Candidate'))
    const rows=drafts(before,after)
    if(!manual&&digest(rows)!==ref.digest){
      console.log(JSON.stringify({status:'needs-review'}))
      process.exitCode=2
      return
    }
    const marks=manual?await grade(rows):ref.ratings
    current=snapshot(before,after,marks,await review(progress('Review')))
  }
  assert.deepEqual(start,definition())
  const results=report(current)
  if(save){console.log(JSON.stringify(current,null,2));return}
  const evidence=manual?'Fresh masked ratings and inference':live?
    'Fresh inference and recorded ratings on identical drafts':'Recorded synthetic assessment'
  if(flags.includes('--json'))console.log(JSON.stringify({evidence,...results},null,2))
  else{
    console.log(evidence)
    if(!results.sameProduct)console.log('Historical assessment on a different product revision.')
    console.table({...results.topics,all:results.team})
    console.log('J usable, R restatement, P partial or missing, V violation, S stop',results.byVersion)
    console.log('Missing final draft, counted as incomplete',results.noDraft)
    console.log('Before review',results.beforeReview,'Revision effect',results.revisionEffect,results.revisions)
    console.log('Repeat ratings',results.consistency)
    console.log('Personal Reviewer',results.reviewer)
    console.table(results.usage)
  }
  if(!results.sameProduct)process.exitCode=2
}
try{await main()}catch{console.error('Execution comparison blocked. Check evidence, private terminal and local model setup.');process.exitCode=1}
