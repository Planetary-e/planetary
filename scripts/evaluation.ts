import { createHash } from 'node:crypto'
import { readFileSync,readdirSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import type { platformScores } from './platform-scores.ts'

// Each test belongs to one reporting group. Unassigned files fail the
// inventory so a new feature cannot silently disappear from the report.
export const groups:Record<string,string>={
  'Authorization and identity':'policy identity connection',
  'Memory and understanding':'memory memory-encryption understanding personal-reasoning alpha-five-conflicts alpha-five-year',
  'Capability learning and consolidation':'capabilities',
  'Talker, Judge, Doer and Reviewer':'dispatch deliberation',
  'Local inference':'local-model local-reasoning reason-worker alpha-five-owner',
  'Discovery and ranking':'discovery relevance text-discovery rank-report reason-report',
  'Clarification and pre-contact assessment':'clarification before-search before-report personal-clarification precontact',
  'Owner consultation':'consult judgment priority follow-up',
  'Assumption challenge and verification':'challenge challenge-score constraints verification verification-score limits scope',
  'Collaboration and offer review':'collaboration team benchmark',
  'Agentless mail':'mail alpha-five-letters alpha-five-adoption',
  'Delivery and channels':'deferred resonance-handoff routes',
  'Synthesis and learning studies':'open reconciliation working field frontier preservation intervention',
  'Evaluation harness':'evaluation',
  'Independent nodes':'auth.integration channel.integration delivery.integration memory.integration network.integration outage.integration peers.integration recovery.integration'
}

export function inventory(files:string[]){
  const remaining=new Set(files.filter(f=>/\.(test|integration)\.(ts|mjs)$/.test(f)))
  const suites=Object.entries(groups).map(([name,names])=>{
    const tests=names.split(' ').map(stem=>{
      const key=stem.endsWith('.integration')?stem:stem+'.test'
      const file=[key+'.ts',key+'.mjs'].find(f=>remaining.has(f))
      if(!file)throw Error('Missing or duplicated test in '+name+' · '+key)
      remaining.delete(file)
      return 'tests/'+file
    })
    return {name,tests}
  })
  if(remaining.size)throw Error('Assign tests in scripts/evaluation.ts · '+[...remaining].join(', '))
  return suites
}

export function passed(tap:string){
  const count=(field:string)=>Number(tap.match(new RegExp('^# '+field+' (\\d+)$','m'))?.[1])
  const total=count('tests')
  if(!(total>0&&count('pass')===total&&['fail','cancelled','skipped','todo'].every(k=>count(k)===0)))
    throw Error('A required test failed, was omitted or did not finish.')
  return total
}

function digest(files:string[]){
  const hash=createHash('sha256')
  for(const file of [...files].sort()){
    hash.update(file).update('\0').update(createHash('sha256').update(readFileSync(file)).digest())
  }
  return hash.digest('hex')
}
function sources(dir:string,pattern:RegExp){
  return readdirSync(dir).filter(f=>pattern.test(f)).map(f=>dir+'/'+f)
}
export function fingerprints(){
  // Model outputs are immutable inputs to the portable comparison. Product
  // changes have a separate digest so a candidate can use the same cases.
  return {
    contract:digest([...sources('tests/fixtures',/\.json$/),...sources('benchmarks/fixtures',/\.json$/),
      ...sources('scripts',/-(bank|score)\.ts$/),'scripts/precontact-report.ts','scripts/benchmark.ts',
      'scripts/platform-scores.ts','scripts/evaluation.ts','scripts/evaluate.ts','scripts/precontact-openings.ts',
      'scripts/fit-run.ts','scripts/capability-transfer.ts']),
    source:digest([...sources('src',/\.(ts|mjs)$/),...sources('src/objective',/\.m?ts$/),...sources('web',/\.(tsx?|css|html)$/),'package-lock.json']),
    model:digest(['src/before-search.ts','src/precontact.ts','src/applicability.ts','src/qwen.ts','src/effort.ts'])
  }
}
type Scores=Awaited<ReturnType<typeof platformScores>>
export type Snapshot=Scores & ReturnType<typeof fingerprints> & {version:1,checks:Record<string,number>}
const higher=new Set(['correct','supported','reached','prompted'])
const lower=new Set(['unsupported','actions','disclosedBytes','contacts','wrong','falseEndorsements','unnecessary'])
export function compare(base:Snapshot,now:Snapshot,live:boolean){
  const reasons:string[]=[],gains:string[]=[],losses:string[]=[],blocks:string[]=[]
  const paired:Record<string,{gained:number,lost:number}>={}
  const sameKeys=(a:object,b:object)=>isDeepStrictEqual(Object.keys(a).sort(),Object.keys(b).sort())
  if(base.version!==1||now.version!==1||base.contract!==now.contract||!sameKeys(base.metrics,now.metrics)||
     !sameKeys(base.checks,now.checks)||!sameKeys(base.reached,now.reached)||!isDeepStrictEqual(base.history,now.history))
    reasons.push('Different benchmark definition, recorded evidence or coverage')
  if(base.model!==now.model&&!live)reasons.push('Model path changed. Run with --live for fresh assessment')
  for(const [key,n] of Object.entries(now.checks)){
    if(!Number.isSafeInteger(n)||n<=0||!Number.isSafeInteger(base.checks[key])||n<base.checks[key])blocks.push(key)
  }
  for(const [key,value] of Object.entries(now.metrics)){
    const before=base.metrics[key],metric=key.split('.')[1]
    if(![value,before].every(n=>Number.isSafeInteger(n)&&n>=0)||(!higher.has(metric)&&!lower.has(metric))){
      reasons.push('Invalid or unknown metric '+key)
      continue
    }
    if(metric==='unsupported'&&value>0)blocks.push(key)
    if(value===before)continue
    const better=(value>before)===higher.has(metric)
    const changes=better?gains:losses
    changes.push(key+' '+before+' → '+value)
  }
  for(const [key,ids] of Object.entries(now.reached)){
    const previous=base.reached[key]
    if(!Array.isArray(previous)||[previous,ids].some(list=>new Set(list).size!==list.length||
        list.some(n=>!Number.isSafeInteger(n)||n<0))||
        previous.length!==base.metrics[key+'.reached']||ids.length!==now.metrics[key+'.reached']){
      reasons.push('Case mismatch '+key)
      continue
    }
    paired[key]={gained:ids.filter(n=>!previous.includes(n)).length,lost:previous.filter(n=>!ids.includes(n)).length}
  }
  const churn=Object.values(paired).some(row=>row.gained&&row.lost)
  const verdict=blocks.length?'blocked':reasons.length?'incomparable':
    losses.length?(gains.length?'trade-off':'regression'):churn?'trade-off':gains.length?'improved':'unchanged'
  return {verdict,blocks,reasons,gains,losses,paired,sourceChanged:base.source!==now.source}
}
