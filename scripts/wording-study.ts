// EXP-098. Construct the expected wording independently of the learner.
// All records are authored fixtures. Only public, invented examples may
// enter the optional model comparison, never an owner portfolio.
import { contrast } from './wording-transfer.ts'
import { readFileSync } from 'node:fs'
import { edit, portfolio } from '../src/first-owner.ts'
import { liveLearning, phase, propose } from '../src/evidence-learning.ts'
import { requireThat } from '../src/policy.ts'
import { drafts } from '../src/evidence.ts'
import { gemmaId, startGemma } from '../src/qwen.ts'

const inputs=['Waiting for *','* still needs signoff','No response from *','* under review']
const predicates=['is available','is signed','is confirmed','is approved']
const subjects=[
  ['Instructor','Translator','Designer','Steward','Custodian','Facilitator','Coordinator','Librarian','Curator','Technician','Reviewer','Archivist'],
  ['Charter','Invoice','Addendum','Protocol','Manifest','Consent form','Pilot agreement','Contract','Inspection report','Grant application','Travel order','Budget'],
  ['Councillor','Organiser','Volunteer','Driver','Supervisor','Chair','Researcher','Supplier','Mentor','Accountant','Publisher','Sponsor'],
  ['Handbook','Estimate','Proposal','Blueprint','Schedule','Data plan','Licence','Roadmap','Maintenance plan','Notice','Permit','Tender']
]
const t=1800000000000
const arms=['original','firstExample','adaptive','gemma'] as const
type Job={update:string,claim:string}
type Ask=(examples:Job[],update:string)=>Promise<string>
type Bucket='fit'|'blind'|'stable'|'change'|'inconsistent'|'unfamiliar'
type Row={owner:number,n:number,bucket:Bucket,scores:number[],blocked:boolean,active:boolean}
const normal=(s:string)=>s.toLowerCase().trim().replace(/\.$/,'').replace(/\s+/g,' ')
const score=(claim:string,key:string)=>normal(claim)===normal(key)?1:claim.trim()?-1:0

// Each owner encounters one stable idiom, one change after activation,
// one disagreement during blind testing and one unfamiliar paraphrase.
// No future labels are supplied. A wrong draft is corrected before save.
export async function replay(ask?:Ask){
  const cases:Row[]=[]
  for(let owner=0;owner<4;owner++){
    let p=edit(portfolio(t),0,{kind:'enableLearning',approved:true},t)
    const examples:Job[]=[]
    const original=predicates[owner],alternative=predicates[(owner+1)%4]
    for(let n=0;n<12;n++){
      const now=t+n+1
      const bucket:Bucket=n<2?'fit':n<4?'blind':n>=10?'unfamiliar':
        owner===2?'inconsistent':owner===1&&n>=7?'change':'stable'
      const subject=subjects[owner][n]
      const text=n<10?inputs[owner].replace('*',subject):n===10?'Any news about '+subject+'?':'Awaiting confirmation of '+subject
      const ending=(owner===1&&n>=7||owner===2&&n>=3)?alternative:original
      const claim=subject+' '+ending
      const expected={claim,state:'unknown' as const}
      const originalDraft=drafts(text)
      const proposal=propose(text,liveLearning(p,now))
      requireThat(originalDraft.length===1&&proposal.items.length===1&&proposal.items[0].state==='unknown')
      const guesses=[originalDraft[0].claim,n>0&&n<10?subject+' '+original:'',proposal.items[0].claim]
      if(ask&&n>=4)guesses.push(await ask(examples.slice(-4),text))
      // Compare BEFORE incorporating the current owner's correction.
      const scores=guesses.map(g=>score(g,claim))
      const slot=Math.floor(n/4)%3,index=n<4?0:n<8?1:2
      p=edit(p,index,{kind:'addEvidence',slot,items:[expected],approved:true,lesson:proposal.lesson?.(expected)},now)
      const rule=liveLearning(p,now)?.rules[0]
      cases.push({owner,n,bucket,scores,blocked:!!rule?.prior||rule?.stop==='disagreement',active:!!rule&&phase(rule)==='active'})
      examples.push({update:text,claim})
    }
  }
  return cases
}

export function totals(rows:Row[]){
  return Object.fromEntries(arms.slice(0,rows.some(row=>row.scores.length===arms.length)?4:3).map((arm,k)=>{
    const seen=rows.filter(r=>r.scores[k]!==undefined)
    const counts=(v:number)=>seen.filter(r=>r.scores[k]===v).length
    return [arm,{n:seen.length,exact:counts(1),rewrite:counts(0),wrong:counts(-1)}]
  }))
}

if(import.meta.main){
  const args=process.argv.slice(2).join(' ')
  requireThat(!args||args==='--synthetic-local')
  if(!args){
    const {cases,model,usage,ms}=JSON.parse(readFileSync(new URL('../benchmarks/wording-v1.json',import.meta.url),'utf8'))
    const held=cases.filter((r:Row)=>r.n>=4)
    const current=await replay()
    console.log(JSON.stringify({model,usage,ms,firstPass:totals(held),
      withRetry:totals(current.filter(r=>r.n>=4)),transfer:contrast(),
      stable:totals(held.filter((r:Row)=>r.bucket==='stable')),
      changed:totals(held.filter((r:Row)=>r.bucket==='change'))},null,2))
  }else{
    const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
    const stop=AbortSignal.timeout(240000)
    const model=await startGemma(stop,usage)
    const start=performance.now()
    try{
      const cases=await replay(async(examples,update)=>{
        const instructions='Infer how this owner rewrites updates into the positive fact that needs checking. Use only the current subject, exactly as written. Follow the wording of the latest relevant examples. Do not decide whether it is true. Do not include an explanation.'
        const data=JSON.stringify({examples,update})
        const {claim}=JSON.parse(await model.choose({wording:true,data,instructions},AbortSignal.any([stop,AbortSignal.timeout(25000)])))
        requireThat(typeof claim==='string')
        return claim
      })
      console.log(JSON.stringify({model:gemmaId,usage,ms:Math.round(performance.now()-start),cases}))
    }finally{await model.close()}
  }
}
