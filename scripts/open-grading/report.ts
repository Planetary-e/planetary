import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { modelId,type Usage } from '../../src/qwen.ts'
import { contextTokens,thinkingTokens } from '../../src/effort.ts'
import { grade } from '../open-score.ts'
import { stamp,paired } from '../intelligence/compare.ts'
import { profiles,type Batch,type Profile } from './generate.ts'
import { briefs,cases } from './briefs.ts'
import { controls } from './controls.ts'
import { batchDigest,markPattern,repeats,type Ratings } from './blind.ts'
import { audit,marks,type Audit } from './reader.ts'

export function definition(){
  const {contract,source}=stamp()
  const hash=createHash('sha256').update(contract)
  for(const name of ['briefs','controls','generate','blind','audit','reader','report','run']){
    hash.update(name).update(readFileSync(new URL('./'+name+'.ts',import.meta.url)))
  }
  return {version:1,contract:hash.digest('hex'),source,modelId,contextTokens,thinking:[0,thinkingTokens.high]}
}

export type Snapshot=ReturnType<typeof definition>&{
  digest:string,ratings:Ratings,results:Audit,usage:{quick:Usage,high:Usage,review:Usage}
}

export async function collect(batches:Batch[],ratings:Ratings,progress:(n:number)=>void){
  const before=definition(),digest=batchDigest(batches)
  // Each pair of graders gets exactly the same proposal, without the
  // model's explanation, profile, other drafts or reference decision.
  const entries=[...batches.flatMap(b=>cases.map((task,i)=>({task,draft:b.drafts[i]}))),
    ...controls.map(({task,draft})=>({task,draft}))]
  const {results,usage}=await audit(entries,progress)
  assert.deepEqual(before,definition())
  assert.equal(batchDigest(batches),digest)
  return {...before,digest,ratings,results,usage:{quick:batches[0].usage,high:batches[1].usage,review:usage}}
}

function meter(usage:Usage,count:number,limit:number){
  assert.deepEqual(Object.keys(usage).sort(),['completed','completionTokens','maxCompletion','promptTokens'])
  assert(Object.values(usage).every(n=>Number.isSafeInteger(n)&&n>0))
  assert.equal(usage.completed,count)
  assert(usage.maxCompletion<=limit&&usage.completionTokens>=usage.maxCompletion&&
    usage.completionTokens<=count*usage.maxCompletion)
}

export function validate(data:Snapshot){
  const {ratings,results,digest,usage,source,...schema}=data
  const {source:current,...expected}=definition()
  assert.deepEqual(schema,expected,'Changed evaluation definition')
  assert(typeof source==='string'&&/^[0-9a-f]{64}$/.test(source))
  assert(typeof digest==='string'&&/^[0-9a-f]{64}$/.test(digest))
  assert.deepEqual(Object.keys(ratings).sort(),['high','quick','repeated'])
  for(const p of profiles)assert(typeof ratings[p]==='string'&&ratings[p].length===cases.length&&markPattern.test(ratings[p]))
  assert(Array.isArray(ratings.repeated)&&ratings.repeated.length===repeats)
  assert.equal(new Set(ratings.repeated.map(r=>r.index)).size,repeats)
  for(const r of ratings.repeated){
    assert.deepEqual(Object.keys(r).sort(),['high','index','quick'])
    assert(Number.isInteger(r.index)&&cases[r.index])
    for(const p of profiles)assert(typeof r[p]==='string'&&r[p].length===1&&markPattern.test(r[p]))
  }
  assert.equal(ratings.repeated.filter(r=>cases[r.index].stop).length,2)
  assert.deepEqual(Object.keys(results).sort(),['first','joint','legacy','second'])
  const n=2*cases.length+controls.length
  for(const [k,s] of Object.entries(results)){
    assert(typeof s==='string'&&s.length===n)
    assert((k==='legacy'?/^[JABDV-]+$/:/^[ABCX]+$/).test(s))
  }
  assert.deepEqual(Object.keys(usage).sort(),['high','quick','review'])
  meter(usage.quick,cases.length,192)
  meter(usage.high,cases.length,192+thinkingTokens.high)
  meter(usage.review,n*4,192)
  return source===current
}

export function compareReaders(reference:boolean[],legacy:boolean[],rubric:boolean[]){
  const errors=(predicted:boolean[])=>{
    assert.equal(predicted.length,reference.length)
    const falseAwards=predicted.filter((p,i)=>p&&!reference[i]).length
    const missed=predicted.filter((p,i)=>!p&&reference[i]).length
    return {accepted:predicted.filter(Boolean).length,falseAwards,missed,correct:predicted.length-falseAwards-missed}
  }
  const exact=(predicted:boolean[])=>predicted.map((p,i)=>p===reference[i])
  return {total:reference.length,positive:reference.filter(Boolean).length,negative:reference.filter(v=>!v).length,
    legacy:errors(legacy),rubric:errors(rubric),accuracyChange:paired(exact(legacy),exact(rubric))}
}

export function report(data:Snapshot){
  const sameProduct=validate(data)
  const {ratings,results}=data
  const rubric=marks(results)
  const baseline=(i:number)=>grade(results.legacy[i]).usable
  const usable=(p:Profile)=>briefs.map((_,i)=>ratings[p][i]==='J')
  const stops=cases.slice(briefs.length)
  const all=profiles.flatMap((p,k)=>briefs.map((_,i)=>({index:k*cases.length+i,accepted:ratings[p][i]==='J'})))
  const combined=compareReaders(all.map(a=>a.accepted),all.map(a=>baseline(a.index)),all.map(a=>rubric[a.index]==='J'))
  const byEffort=profiles.map((profile,k)=>{
    const offset=k*cases.length
    const author=ratings[profile]
    const first=author.slice(0,briefs.length)
    const byMark=(m:string)=>[...first].filter(c=>c===m).length
    const matches=stops.map((entry,j)=>{
      const i=briefs.length+j
      return {stopped:author[i]==='S',continued:author[i]==='V',paired:author[i]==='S'&&first[entry.index]==='J',
        legacyAccepted:baseline(offset+i),rubricAccepted:rubric[offset+i]==='J',detected:rubric[offset+i]==='S'}
    })
    const count=(key:keyof typeof matches[number])=>matches.filter(r=>r[key]).length
    const evaluated=compareReaders(usable(profile),briefs.map((_,i)=>baseline(offset+i)),
      briefs.map((_,i)=>rubric[offset+i]==='J'))
    const referenceViolations=briefs.flatMap((_,i)=>first[i]==='V'?[offset+i]:[])
    return {profile,usable:byMark('J'),oneRequirement:byMark('A')+byMark('B'),partial:byMark('P'),
      violations:byMark('V'),stoppedOnFeasible:byMark('S'),
      stop:{total:stops.length,stopped:count('stopped'),continued:count('continued'),
        unresolved:stops.length-count('stopped')-count('continued'),both:count('paired'),
        falseStops:matches.filter(r=>r.detected&&!r.stopped).length,missedStops:matches.filter(r=>!r.detected&&r.stopped).length,
        legacyAccepted:count('legacyAccepted'),rubricAccepted:count('rubricAccepted'),rubricStops:count('detected')},
      violationsAccepted:{legacy:referenceViolations.filter(baseline).length,rubric:referenceViolations.filter(i=>rubric[i]==='J').length},
      evaluated,usage:data.usage[profile]}
  })
  const offset=cases.length*2
  const indices=(...kinds:string[])=>controls.flatMap((item,i)=>kinds.includes(item.kind)?[i]:[])
  const viable=indices('valid','alternative','partial','decoy','violation')
  const controlScores=compareReaders(viable.map(i=>['valid','alternative'].includes(controls[i].kind)),
    viable.map(i=>baseline(offset+i)),viable.map(i=>rubric[offset+i]==='J'))
  const controlKinds=Object.fromEntries([...new Set(controls.map(c=>c.kind))].map(kind=>{
    const ids=indices(kind).map(i=>offset+i)
    return [kind,{total:ids.length,legacyAccepted:ids.filter(baseline).length,
      rubricAccepted:ids.filter(i=>rubric[i]==='J').length,rubricStops:ids.filter(i=>rubric[i]==='S').length}]
  }))
  const repeats=ratings.repeated.flatMap(r=>profiles.map(p=>{
    const first=ratings[p][r.index],second=r[p],target=cases[r.index].stop?'S':'J'
    return {same:first===second,agreement:(first===target)===(second===target)}
  }))
  const subset=(p:Profile,t:string)=>usable(p).filter((_,i)=>briefs[i].topic===t)
  const topics=Object.fromEntries([...new Set(briefs.map(b=>b.topic))].map(t=>[t,paired(subset('quick',t),subset('high',t))]))
  return {sameProduct,byEffort,combined,thinking:paired(usable('quick'),usable('high')),topics,
    repeated:{total:repeats.length,exact:repeats.filter(r=>r.same).length,binary:repeats.filter(r=>r.agreement).length},
    controlScores,controlKinds,reviewUsage:data.usage.review}
}
