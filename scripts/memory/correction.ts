import {changes,clarify,separate,confirmation} from '../sovereign/lesson-cases.ts'
import {reviewLessons} from '../../src/lesson-review.ts'
import {similarity,type Vector} from './retrieval.ts'
import {compare} from './score.ts'

const development={changes,clarify,separate}
const flatten=(bank:typeof development)=>[...bank.changes,...bank.clarify,...bank.separate]
export const attempts=[...flatten(development),...flatten(confirmation)]
function features(bank:typeof development,vector:Vector){
  return flatten(bank).map(([incoming,saved,want])=>{
    const existing=saved.map((text,i)=>({text,id:String(i),type:'method' as const,reason:'Synthetic',reviewed:0,
      expires:60,outcome:'accepted' as const}))
    const prior=reviewLessons(existing,'method',incoming).map(c=>Number(c.id))
    const sim=saved.map(s=>similarity(vector(incoming,true),vector(s,false)))
    return {prior,sim,want}
  })
}
type Rows=ReturnType<typeof features>
function measure(rows:Rows,threshold:number,includeRules:boolean){
  let unnecessary=0,missed=0,questions=0
  const correct=rows.map(({prior,sim,want})=>{
    const got=sim.flatMap((s,i)=>s>=threshold||(includeRules&&prior.includes(i))?[i]:[])
    if(got.length)questions++
    if(got.length&&!want.length)unnecessary++
    if(!got.length&&want.length)missed++
    return got.length===want.length&&want.every(i=>got.includes(i))
  })
  return {correct,questions,unnecessary,missed}
}
export function corrections(vector:Vector){
  const training=features(development,vector)
  // Tune exact candidate-set accuracy on development only. Prefer fewer
  // questions on ties, then the stricter threshold. 1.01 disables additions.
  const choose=(rules:boolean)=>Array.from({length:102},(_,i)=>{
    const threshold=i/100,r=measure(training,threshold,rules)
    return {threshold,n:r.correct.filter(Boolean).length,asks:r.questions}
  }).sort((a,b)=>b.n-a.n||a.asks-b.asks||b.threshold-a.threshold)[0].threshold
  const dense=choose(false),union=choose(true)
  const test=features(confirmation,vector)
  const baseline=measure(test,1.01,true)
  const report=(threshold:number,rules:boolean)=>{
    const {correct,...stats}=measure(test,threshold,rules)
    return {threshold,...compare(baseline.correct,correct),...stats,correct}
  }
  return {rules:report(1.01,true),semantic:report(dense,false),union:report(union,true)}
}
