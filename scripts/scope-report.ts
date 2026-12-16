import { readFileSync } from 'node:fs'
import { requireThat } from '../src/policy.ts'
import { fresh,controls,holdout,repeatBank,answerBank,pending } from './scope-fresh.ts'
import { contexts,scoreVerification } from './verification-score.ts'
import { digest } from './frontier-bank.ts'
import { cases,hash } from './working-bank.ts'
import { summary } from './field-score.ts'

const load=(name:string)=>JSON.parse(readFileSync(new URL('../tests/fixtures/'+name+'.json',import.meta.url),'utf8'))
const current=load('scope-scores')
const old=load('working-scores')
const previous=load('verification-scores')
requireThat(old.hash===hash && current.working.hash===hash)
scoreVerification(previous)
const base=old.results.evolving
const updated=current.working
const reviewed=current.reviewed
for(const run of [updated,reviewed]){
  requireThat(run.hash===hash && run.routes.length===cases.length && /^[OCRAU]+$/.test(run.routes))
  const advances=[...run.routes].filter(v=>v==='R'||v==='C').length
  const gapStops=run.calls-2*cases.length-2*advances
  requireThat(gapStops>=0 && gapStops<=[...run.routes].filter(r=>r==='U').length)
  for(const [i,grade] of [...run.grades].entries()){
    requireThat((grade==='H')==='OAU'.includes(run.routes[i]))
  }
}
// No byte measurement was taken. The scorer validates but never uses this field.
console.table(summary({hash,results:{base,updated:{...updated,bytes:0},reviewed:{...reviewed,bytes:0}}}))
console.table(Object.entries({base,updated,reviewed}).map(([arm,{calls,input,output,ms}])=>({arm,calls,input,output,ms})))
const bank=contexts()
const reference=previous.rows.map((r:{scope:string,alternative:number})=>
  r.scope==='objective'?'O':r.scope==='clear'?'C':r.scope==='unknown'?'U':r.alternative?'R':'A').join('')
function audit(name:string,records:{expected:string}[],routes:string){
  requireThat(routes.length===records.length && /^[OCRAU]+$/.test(routes))
  const allowed=(r:string)=>r==='R'||r==='C'
  return ['approach','clear','objective','unknown'].map(expected=>{
    const decisions=[...routes].filter((_,i)=>records[i].expected===expected)
    return {name,expected,total:decisions.length,drafting:decisions.filter(allowed).length,
      review:decisions.filter(r=>r==='O').length,seek:decisions.filter(r=>r==='A').length,
      clarify:decisions.filter(r=>r==='U').length}
  })
}
const followups=[...bank.filter(t=>t.answer),...fresh.filter(t=>t.answer),...controls]
for(const [name,records] of [
  ['verification',bank],['baseline',fresh],['fresh',fresh],['updates',followups],
  ['heldOld',holdout],['heldNew',holdout],['recheck',repeatBank],['answers',answerBank]
] as const){
  const run=current[name]
  requireThat(run.hash===digest(records) && /^[OCRAU]+$/.test(run.routes) && run.routes.length===records.length)
  if(name==='baseline' || name==='heldOld'){
    requireThat(run.calls===records.length && [run.input,run.output,run.ms].every(n=>Number.isSafeInteger(n)&&n>0))
    continue
  }
  const advances=[...run.routes].filter(r=>r==='C'||r==='R').length
  const gapStops=run.calls-records.length-advances
  requireThat([run.calls,run.input,run.output,run.ms].every(n=>Number.isSafeInteger(n)&&n>0) &&
    gapStops>=0 && gapStops<=[...run.routes].filter(r=>r==='U').length)
}
// Only the approved-answer prompt changed after the first two runs.
let offset=0
function revised(records:{answer:string}[],routes:string){
  return records.map((r,i)=>r.answer?current.updates.routes[offset++]:routes[i]).join('')
}
console.table([...audit('previous',bank,reference),
  ...audit('first pass',bank,current.verification.routes),
  ...audit('updated',bank,revised(bank,current.verification.routes)),
  ...audit('fresh previous',fresh,current.baseline.routes),
  ...audit('fresh first pass',fresh,current.fresh.routes),
  ...audit('fresh revisited',fresh,revised(fresh,current.fresh.routes)),
  ...audit('held previous',holdout,current.heldOld.routes),
  ...audit('held revised',holdout,current.heldNew.routes),
  ...audit('answer controls',controls,current.updates.routes.slice(offset)).filter(r=>r.total)])

// The isolated-answer prompt was rejected. Only the answer branch changed.
// Replace all and only those decisions with the measured full-record run.
let answerIndex=0
const finalRoutes=repeatBank.map((t,i)=>t.answer?
  current.answers.routes[answerIndex++]:current.recheck.routes[i]).join('')
const extra=current.answers.routes.slice(answerIndex)
requireThat(extra.length===pending.length)
let start=0
console.table(([['held',holdout],['fresh',fresh],['controls',controls],['verification',bank]] as const)
  .flatMap(([name,group])=>{
    const decisions=finalRoutes.slice(start,start+group.length)
    start+=group.length
    return audit(name,group,decisions).filter(r=>r.total)
  }))
console.table(audit('additional pending',pending,extra).filter(r=>r.total))
console.table(audit('combined', [...repeatBank,...pending],finalRoutes+extra))
