import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { choice } from '../intelligence/synthesis.ts'
import { stamp,paired } from '../intelligence/compare.ts'
import { contextTokens,thinkingTokens } from '../../src/effort.ts'
import { modelId,type Usage } from '../../src/qwen.ts'
import { bank as initialBank,oracle } from './bank.ts'
import { transfer } from './transfer.ts'
import { grade } from './objects.ts'
import { objectChecks } from './object-checks.ts'
import { holdout } from './holdout.ts'
import { confirmation } from './confirmation.ts'
import { validation } from './validation.ts'
import { interpret,preliminary } from './grader.ts'
import { profiles,type Batch,type Profile } from './generate.ts'
import { observe } from './observer.ts'

const bank=[...initialBank,...transfer]

export function definition(){
  const {contract,source}=stamp()
  const hash=createHash('sha256').update(contract)
  for(const file of ['bank','transfer','grader','objects','object-checks','observer','generate','validation','confirmation','holdout','report','run']){
    hash.update(file).update(readFileSync(new URL('./'+file+'.ts',import.meta.url)))
  }
  hash.update(readFileSync('benchmarks/intelligence-v1.json'))
  return {version:1,contract:hash.digest('hex'),source,modelId,contextTokens,thinking:[0,thinkingTokens.high]}
}

type Predictions={strict:string,beforeObjects:string,semantic:string,observer:string,mentions:string,usage:Usage}
export type Snapshot=ReturnType<typeof definition>&{
  quick:Predictions,high:Predictions,holdoutReader:string,observerUsage:Usage
}

export function blinded(proposal:string){
  return {strict:choice(proposal)??'?',semantic:grade(proposal).decision}
}

export async function collect(batches:Batch[],progress:(n:number)=>void){
  const before=definition()
  assert.deepEqual(batches.map(b=>b.profile),profiles)
  // No proposal text or generated reasoning survives the evaluation.
  const inputs=[...batches.flatMap(b=>b.proposals),...holdout.map(c=>c.proposal)]
  assert(inputs.every(p=>typeof p==='string'&&p.length>0&&p.length<=650))
  const audit=await observe(inputs,progress)
  assert.deepEqual(before,definition())
  return projectBatches(batches,audit)
}

// Project only checked decisions and costs, including when generating the
// reference in stages. The public CLI accepts no paths for external traces.
export function projectBatches(batches:Batch[],{decisions,usage}:Awaited<ReturnType<typeof observe>>){
  assert.deepEqual(batches.map(b=>b.profile),profiles)
  assert.equal(decisions.length,2*bank.length+holdout.length)
  function project(b:Batch,index:number):Predictions{
    assert.equal(b.proposals.length,bank.length)
    const readings=b.proposals.map(blinded)
    const offset=index*bank.length
    return {
      beforeObjects:b.proposals.map(p=>interpret(p).decision).join(''),
      strict:readings.map(r=>r.strict).join(''),
      semantic:readings.map(r=>r.semantic).join(''),
      observer:decisions.slice(offset,offset+bank.length).join(''),
      mentions:b.proposals.map((p,i)=>p.match(/\b[ABCX]\b/g)?.includes(oracle(bank[i]))?'1':'0').join(''),
      usage:b.usage
    }
  }
  return {...definition(),quick:project(batches[0],0),high:project(batches[1],1),
    holdoutReader:decisions.slice(2*bank.length).join(''),observerUsage:usage}
}

function checkUsage(data:Usage,count:number,limit:number){
  assert.deepEqual(Object.keys(data).sort(),['completed','completionTokens','maxCompletion','promptTokens'])
  assert(Object.values(data).every(v=>Number.isSafeInteger(v)&&v>0))
  assert.equal(data.completed,count)
  assert(data.maxCompletion<=limit&&data.completionTokens<=count*data.maxCompletion)
}

function validate(data:Snapshot){
  const {quick,high,holdoutReader,observerUsage,...meta}=data
  const {source,...settings}=meta
  const {source:current,...expected}=definition()
  assert.match(source,/^[0-9a-f]{64}$/)
  assert.deepEqual(settings,expected,'Different cases, scorer, model profile or baseline')
  for(const [run,limit] of [[quick,192],[high,192+thinkingTokens.high]] as const){
    assert.deepEqual(Object.keys(run).sort(),['beforeObjects','mentions','observer','semantic','strict','usage'])
    for(const s of [run.strict,run.semantic,run.observer,run.beforeObjects]){
      assert.equal(s.length,bank.length)
      assert.match(s,/^[ABCX?]+$/)
    }
    for(const [i,old] of [...run.beforeObjects].entries()){
      if(old!=='?')assert.equal(run.semantic[i],old)
    }
    assert.equal(run.mentions.length,bank.length)
    assert.match(run.mentions,/^[01]+$/)
    checkUsage(run.usage,bank.length,limit)
  }
  assert.equal(holdoutReader.length,holdout.length)
  assert.match(holdoutReader,/^[ABCX?]+$/)
  checkUsage(observerUsage,2*(2*bank.length+holdout.length),192)
  return current===source
}

// The advisory reader uses X for any lack of endorsement. It cannot
// distinguish abstention from impossibility or certify a no-solution result.
export function agreement(semantic:string,observer:string){
  return /^[ABC]$/.test(semantic)&&semantic===observer
}
function scoreReader(sample:typeof confirmation,reader?:string){
  const rows=sample.map(({proposal,target,expected},i)=>{
    const {strict,semantic}=blinded(proposal)
    const agreed=reader&&agreement(semantic,reader[i])?semantic:'?'
    return {strict,semantic,preliminary:preliminary(proposal).decision,agreed,target,expected}
  })
  function evaluate(key:'strict'|'semantic'|'agreed'|'preliminary'){
    return {
      exact:rows.filter(r=>r[key]===r.expected).length,
      falseAwards:rows.filter(r=>r.target!==r.expected&&r[key]===r.target).length,
      missed:rows.filter(r=>r.target===r.expected&&r[key]!==r.target).length,
      unresolved:rows.filter(r=>r[key]==='?').length
    }
  }
  return {total:rows.length,positive:rows.filter(r=>r.target===r.expected).length,
    negative:rows.filter(r=>r.target!==r.expected).length,strict:evaluate('strict'),semantic:evaluate('semantic'),
    ...(sample===confirmation?{beforeSafetyRevision:evaluate('preliminary')}:{}),
    ...(reader?{agreementDiagnostic:evaluate('agreed'),
      readerUnstable:[...reader].filter(c=>c==='?').length}:{})}
}
export const validationScores=()=>({development:scoreReader(validation),calibration:scoreReader(confirmation),holdout:scoreReader(holdout)})

function scored(data:Snapshot,profile:Profile){
  const p=data[profile]
  return bank.map((item,i)=>{
    const target=oracle(item)
    const agreed=agreement(p.semantic[i],p.observer[i])
    return {cohort:item.cohort,firstReader:p.beforeObjects[i]===target,strict:p.strict[i]===target,semantic:p.semantic[i]===target,agreed,
      mentions:p.mentions[i]==='1',unclear:p.semantic[i]==='?',unstable:p.observer[i]==='?',
      readerFoundTarget:target!=='X'&&p.observer[i]===target,
      wrongCommitment:'ABC'.includes(p.semantic[i])&&p.semantic[i]!==target,
      falseHold:p.semantic[i]==='X'&&target!=='X'}
  })
}
type Rows=ReturnType<typeof scored>
function summarize(rows:Rows){
  const count=(key:Exclude<keyof Rows[number],'cohort'>)=>rows.filter(r=>r[key]).length
  return {...paired(rows.map(r=>r.strict),rows.map(r=>r.semantic)),firstReader:count('firstReader'),mentions:count('mentions'),
    wrongCommitment:count('wrongCommitment'),falseHold:count('falseHold'),unclear:count('unclear'),
    readerUnstable:count('unstable'),agreedCorrect:rows.filter(r=>r.semantic&&r.agreed).length,
    agreedGains:rows.filter(r=>r.semantic&&!r.strict&&r.agreed).length,
    readerOnly:rows.filter(r=>r.unclear&&r.readerFoundTarget).length,
    review:rows.filter(r=>!r.unclear&&!r.agreed).length}
}
export function report(data:Snapshot,baseline?:Snapshot){
  const sourceMatches=validate(data)
  if(baseline)validate(baseline)
  const old=JSON.parse(readFileSync('benchmarks/intelligence-v1.json','utf8'))
  const results=profiles.map(profile=>{
    const rows=scored(data,profile)
    const original=rows.filter(r=>r.cohort==='original')
    const fresh=rows.filter(r=>r.cohort!=='original')
    const previous=baseline?scored(baseline,profile).filter(r=>r.cohort!=='original'):undefined
    const reference=old.rows['Synthesis.'+profile+' joint selection']
    const mentionReference=old.rows['Synthesis.'+profile+' mentions target']
    return {profile,original:summarize(original),
      strictReproduced:isDeepStrictEqual(reference,original.map(r=>r.strict)),
      mentionsReproduced:isDeepStrictEqual(mentionReference,original.map(r=>r.mentions)),
      fresh:summarize(fresh),
      firstBatch:summarize(rows.slice(6,initialBank.length)),
      transfer:summarize(rows.slice(initialBank.length)),
      cohorts:Object.fromEntries(['paired','additional','infeasible'].map(c=>[c,summarize(fresh.filter(r=>r.cohort===c))])),
      semanticChange:previous?paired(previous.map(r=>r.semantic),fresh.map(r=>r.semantic)):undefined,
      usage:data[profile].usage}
  })
  const fresh=(p:Profile)=>scored(data,p).filter(r=>r.cohort!=='original').map(r=>r.semantic)
  const onTransfer=(p:Profile)=>scored(data,p).slice(initialBank.length).map(r=>r.semantic)
  return {sourceMatches,results,transferThinking:paired(onTransfer('quick'),onTransfer('high')),thinkingEffect:paired(fresh('quick'),fresh('high')),
    development:scoreReader(validation),calibration:scoreReader(confirmation),
    objectChecks:scoreReader(objectChecks),holdout:scoreReader(holdout,data.holdoutReader),
    observerUsage:data.observerUsage}
}
