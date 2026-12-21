import { readFileSync } from 'node:fs'
import { startGemma,type Usage } from '../src/qwen.ts'
import { readReview,reviewJob } from '../src/objective/review.ts'
import { requireThat } from '../src/policy.ts'

// Exploratory transfer after unmasking. Apply the unchanged artifact prompt
// to the actual answer the owner would see. Neither key nor grades are input.
type Masked={id:string,question:string,criterion:string,masked:{text:string,context:string[]}[]}
const rows:Masked[]=readFileSync(process.argv[2],'utf8').trim().split('\n').map(x=>JSON.parse(x))
requireThat(rows.length===30&&rows.every(r=>r.masked.length===2))
const usage:Usage={completed:0,promptTokens:0,completionTokens:0,maxCompletion:0}
const signal=AbortSignal.timeout(600000)
const began=performance.now()
const worker=await startGemma(signal,usage)
const load=Math.round(performance.now()-began)
const results=[]
try{
  for(const {id,question,criterion,masked} of rows){
    const labels=[]
    for(const {text,context} of masked){
      if(!text){labels.push('empty');continue}
      const item={goal:question,criterion,deliverable:text,notes:context}
      try{
        const review=readReview(await worker.choose(reviewJob(item),signal),item)
        requireThat(review.kind==='artifact')
        labels.push(review.issue)
      }catch{signal.throwIfAborted();labels.push('invalid')}
    }
    results.push({id,labels})
  }
}finally{await worker.close()}
console.log(JSON.stringify({load,ms:Math.round(performance.now()-began)-load,usage,results}))
