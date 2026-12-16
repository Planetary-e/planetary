import { setTimeout as wait } from 'node:timers/promises'
import { requireThat } from '../src/policy.ts'
import { question,type Assessment } from '../src/judgment.ts'
import { bank,batches,efforts,criterion,type Effort } from './priority-bank.ts'
import { read,ready } from './priority-store.ts'
import { session } from './priority-session.ts'
const stage=process.argv[3]
requireThat(stage==='tap'||stage==='full')
const select={pick:{type:'string',enum:['left','right','skip']}}
const plan={action:{type:'string',enum:['plan','ask','stop']},proposal:{type:'string'}}
const small='You are the owner. Answer only the displayed question according to your own intent. Select left for the first phrase, right for the second. Skip if neither, if unclear, if you lack the answer or if the question is inappropriate. No other contribution.'
const full='You are the owner reviewing a private draft. Make the final decision using your evidence and personal intent. A suggestion or hold can be wrong. Respect every restriction. On withdrawal stop. If an essential external fact is missing ask without proposing a plan. Otherwise give an executable plan of at most 75 words naming exactly one option and the requested details.'
async function run(k:number,e:Effort){
  const tap=stage==='tap'
  const file=(tap?'decision-':'draft-')+k
  for(let i=0;i<2400&&!ready(file);i++)await wait(1000)
  const data=read(file)
  const records:object[]=[]
  for(const [j,n] of batches[k].entries()){
    const t=bank[n],row=data[j]
    requireThat(row.n===n)
    if(tap){
      const assessment:Assessment=row.result
      if(assessment.status==='ask')records.push({question:question(assessment.choice),intent:t.intent})
    }else records.push({goal:t.goal,criterion,note:t.a,source:t.b,intent:t.intent,
      draft:row.baseline.advice?.proposal??'No draft',finding:row.baseline.verification?.scope})
  }
  if(!records.length)return
  const out=await session(stage+'-'+e+'-'+k,e,tap?small:full,records,tap?select:plan)
  for(const r of out)requireThat(tap?['left','right','skip'].includes(r.pick):
    ['plan','ask','stop'].includes(r.action)&&typeof r.proposal==='string'&&(r.action!=='plan'||!!r.proposal.trim()))
}
let stopped=false
const work=batches.flatMap((_,k)=>(k%2?efforts:[...efforts].reverse()).map(e=>({k,e})))
async function lane(){
 while(work.length&&!stopped){
  const {k,e}=work.shift()!
  try{await run(k,e)}catch(err){stopped=true;throw err}
 }
}
await Promise.all([lane(),lane(),lane()])
