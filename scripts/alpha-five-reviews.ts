import { readFileSync } from 'node:fs'
import { startGemma,type Usage } from '../src/qwen.ts'
import { numbers,readReview,reviewJob,type Submission,type OfferCheck } from '../src/objective/review.ts'
import { words } from '../src/objective/owner.ts'
import { requireThat } from '../src/policy.ts'

type Case=Submission&{id:string,role:string,offers:{id:string,skill:string}[]}
type Key={id:string,issue:string,eligible:string[]}
const read=(suffix='')=>JSON.parse(readFileSync(new URL('../benchmarks/alpha-five-reviews'+suffix+'.json',import.meta.url),'utf8'))
const bank:Case[]=read()
requireThat(bank.length===16&&new Set(bank.map(t=>t.id)).size===16)
async function run(){
  const signal=AbortSignal.timeout(600000)
  const usage:Usage={completed:0,promptTokens:0,completionTokens:0,maxCompletion:0}
  const began=performance.now()
  const worker=await startGemma(signal,usage)
  const load=Math.round(performance.now()-began)
  const rows=[]
  async function check(input:Submission|OfferCheck){
    const pre={...usage},start=performance.now()
    let label='invalid'
    try{
      const answer=readReview(await worker.choose(reviewJob(input),signal),input)
      label=answer.kind==='fit'?answer.verdict:answer.issue
    }catch{signal.throwIfAborted()}
    return {label,ms:Math.round(performance.now()-start),input:usage.promptTokens-pre.promptTokens,output:usage.completionTokens-pre.completionTokens}
  }
  try{
    for(const t of bank){
      const {goal,criterion,deliverable,notes}=t
      const audit=await check({goal,criterion,deliverable,notes}),offers=[]
      for(const o of t.offers)offers.push({id:o.id,...await check({role:t.role,skill:o.skill})})
      rows.push({id:t.id,audit,offers})
    }
  }finally{await worker.close()}
  return {load,usage,rows}
}
function score(result:Awaited<ReturnType<typeof run>>){
  const keys:Key[]=read('-key')
  const rows=bank.map((t,i)=>{
    const k=keys.find(x=>x.id===t.id)!,r=result.rows[i]
    requireThat(k&&r.id===t.id&&r.offers.length===t.offers.length&&r.offers.every((x,j)=>x.id===t.offers[j].id))
    const warned=!!numbers(t).warnings.length
    const issue=r.audit.label
    const lexical=t.offers.map(o=>({id:o.id,hits:[...words(o.skill)].filter(w=>words(t.role).has(w)).length}))
    const arms={all:t.offers.map(o=>o.id),words:lexical.filter(o=>o.hits).sort((a,b)=>b.hits-a.hits).map(o=>o.id),
      model:r.offers.filter(o=>o.label==='supported').map(o=>o.id)}
    return {id:t.id,expected:k.issue,issue,warned,eligible:k.eligible,...arms}
  })
  const total=(fn:(r:typeof rows[number])=>boolean|number)=>rows.reduce((n,r)=>n+Number(fn(r)),0)
  for(const name of ['all','words','model'] as const){
    console.log(name,{exact:total(r=>r[name].length===r.eligible.length&&r[name].every(id=>r.eligible.includes(id))),
      first:total(r=>r.eligible.includes(r[name][0])),noMatch:total(r=>!r.eligible.length&&!r[name].length),
      missed:total(r=>r.eligible.filter(id=>!r[name].includes(id)).length),extra:total(r=>r[name].filter(id=>!r.eligible.includes(id)).length)})
  }
  for(const policy of ['numbers','model','both']){
    const hold=(r:typeof rows[number])=>(policy!=='model'&&r.warned)||(policy!=='numbers'&&r.issue!=='clear')
    console.log(policy,{falseClear:total(r=>r.expected!=='clear'&&!hold(r)),falseHold:total(r=>r.expected==='clear'&&hold(r))})
  }
  console.log({correct:total(r=>r.expected===r.issue),load:result.load,usage:result.usage})
  console.table(rows.map(({id,expected,issue,warned,eligible,model})=>({id,expected,issue,warned,eligible:eligible.join(),model:model.join()})))
}
if(process.argv[2]==='--live')console.log(JSON.stringify(await run(),null,2))
else score(JSON.parse(readFileSync(process.argv[2],'utf8')))
