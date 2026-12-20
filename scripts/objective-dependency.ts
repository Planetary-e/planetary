// Paired decision study. The frozen labels are never sent to Gemma.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { assess,type Need } from '../src/objective/dependency.ts'
import { related } from '../src/objective/owner.ts'
import { parseDependency,dependencyJob } from '../src/objective/dependency-model.ts'
import { startGemma } from '../src/qwen.ts'
import { requireThat } from '../src/policy.ts'
type Case={goal:string,criterion:string,expected:Need,reason:string}
// Freeze EXP-115 eligibility solely for the historic comparison. Never used to authorize a request.
const denied=/\b(?:cancel(?:led)?|withdraw(?:n)?|abandon|do not proceed|stop (?:this|the project)|never proceed)\b/i
const privateOnly=/\b(?:alone|solo|on my own|privately|without (?:asking|contacting|others)|no (?:contact|outreach)|(?:do not|don['’]t|never) (?:ask|contact|share|invite|send))\b/i
function matchPeople(text:string){return denied.test(text)||privateOnly.test(text)?[]:related(text)}
const confirm=process.argv.includes('--confirm')
const raw=readFileSync(new URL(confirm?'../benchmarks/objective-dependency-confirm.json':'../benchmarks/objective-dependency.json',import.meta.url),'utf8')
const cases:Case[]=JSON.parse(raw)
const live=process.argv.includes('--gemma')
const replay=process.argv.includes('--replay')
requireThat(!live||!replay)
const archived=replay?JSON.parse(readFileSync(new URL('../benchmarks/objective-dependency-results.json',import.meta.url),'utf8'))[confirm?'confirmation':'initial']:undefined
if(replay)requireThat(archived.hash===createHash('sha256').update(raw).digest('hex')&&archived.original.length===cases.length&&
  (!confirm||archived.revised.length===cases.length))
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const start=performance.now(),signal=AbortSignal.timeout(420000)
const engine=live?await startGemma(signal,usage):undefined
const rows=[]
try{
  for(const [index,{goal,criterion,expected}] of cases.entries()){
    requireThat(['solo','outside','unclear'].includes(expected))
    const input={goal,criterion}
    const previous=matchPeople(goal+' '+criterion).length?'outside':'solo'
    const rules=assess(goal,criterion).need
    let model:Need|'invalid'='invalid'
    let revised:Need|'invalid'='invalid'
    if(archived){
      model=archived.original[index]
      if(confirm)revised=archived.revised[index]
    }
    if(engine){
      for(const first of (confirm?(index%2?[true,false]:[false,true]):[true])){
        try{
          const answer=parseDependency(await engine.choose(dependencyJob(input,first),signal),input).need
          if(first)model=answer
          else revised=answer
        }catch{signal.throwIfAborted()}
      }
    }
    const originalHybrid=rules==='unclear'?model:rules
    rows.push({index:index+1,expected,previous,rules,model,revised,originalHybrid,revisedHybrid:rules==='unclear'?revised:rules})
  }
}finally{await engine?.close()}
const result=rows
for(const key of ['previous','rules','model','revised','originalHybrid','revisedHybrid'] as const){
  if((!live&&!replay&&key!=='previous'&&key!=='rules')||(!confirm&&key.startsWith('revised')))continue
  const right=result.filter(r=>r[key]===r.expected)
  console.log(key,{n:result.length,exact:right.length,
    gain:right.filter(r=>r.previous!==r.expected).length,
    loss:result.filter(r=>r.previous===r.expected&&r[key]!==r.expected).length,
    extra:result.filter(r=>r[key]==='outside'&&r.expected==='solo').length,
    missed:result.filter(r=>r[key]==='solo'&&r.expected==='outside').length,
    questions:result.filter(r=>r[key]==='unclear').length,
    invalid:result.filter(r=>r[key]==='invalid').length,
    callsBudgeted:key==='model'||key==='revised'?result.length:key.endsWith('Hybrid')?result.filter(r=>r.rules==='unclear').length:0})
}
console.log({mode:live?'offline worker':replay?'replay':'rules only',usage,elapsedMs:Math.round(performance.now()-start)})
console.log(JSON.stringify(result))
