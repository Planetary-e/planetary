import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { modelId,type Usage } from '../../src/qwen.ts'
import { contextTokens,thinkingTokens } from '../../src/effort.ts'
import { paired,stamp } from '../intelligence/compare.ts'
import { cases,tasks } from './cases.ts'
import { examples } from './reviews.ts'
import { type Run } from './generate.ts'
import { type Review } from './reviewer.ts'
import { digest,drafts,fields,legal,repeats,type Ratings } from './blind.ts'

export function definition(){
  const {source,contract}=stamp()
  const hash=createHash('sha256').update(contract)
  for(const name of ['cases','reviews','blind','generate','reviewer','report','run','../open-grading/generate']){
    hash.update(name).update(readFileSync(new URL('./'+name+'.ts',import.meta.url)))
  }
  return {version:1,modelId,contextTokens,thinking:thinkingTokens.high,contract:hash.digest('hex'),source}
}

type Snapshot=ReturnType<typeof definition> & {
  digest:string,baselineSource:string,ratings:Ratings,actions:string,
  baseline:Usage,current:Usage,review:Review
}
export function snapshot(before:Run,after:Run,ratings:Ratings,review:Review):Snapshot{
  const header=definition()
  assert.equal(after.source,header.source)
  assert(after.actions)
  const data={...header,baselineSource:before.source,digest:digest(drafts(before,after)),ratings,
    actions:after.actions,baseline:before.usage,current:after.usage,review}
  validate(data)
  return data
}

function meter(usage:Usage,n:number,limit:number){
  assert.deepEqual(Object.keys(usage).sort(),['completed','completionTokens','maxCompletion','promptTokens'])
  assert(Object.values(usage).every(x=>Number.isSafeInteger(x)&&x>0))
  assert.equal(usage.completed,n)
  assert(usage.maxCompletion<=limit&&usage.completionTokens>=usage.maxCompletion&&usage.completionTokens<=n*usage.maxCompletion)
}

function validate(data:Snapshot){
  const {source,baselineSource,digest,ratings,actions,baseline,current,review,...schema}=data
  const {source:now,...expected}=definition()
  assert.deepEqual(schema,expected)
  for(const id of [source,baselineSource,digest])assert(typeof id==='string'&&/^[a-f0-9]{64}$/.test(id))
  assert(typeof actions==='string'&&actions.length===cases.length&&/^[-AFQR0-3]+$/.test(actions))
  assert.deepEqual(Object.keys(ratings).sort(),['baseline','current','first','repeat'])
  for(const k of fields)assert(typeof ratings[k]==='string'&&ratings[k].length===cases.length&&legal.test(ratings[k]))
  for(const [i,c] of [...actions].entries()){
    if(/[0-3]/.test(c)){
      assert.equal(ratings.current[i],'P')
      if(c==='0')assert.equal(ratings.first[i],'P')
    }else if(c!=='F'&&c!=='R')assert.equal(ratings.first[i],ratings.current[i])
  }
  assert(Array.isArray(ratings.repeat)&&ratings.repeat.length===repeats)
  assert.equal(new Set(ratings.repeat.map(r=>r.index)).size,repeats)
  for(const r of ratings.repeat){
    assert.deepEqual(Object.keys(r).sort(),['baseline','current','first','index'])
    assert(Number.isInteger(r.index)&&cases[r.index])
    for(const k of fields)assert(typeof r[k]==='string'&&r[k].length===1&&legal.test(r[k]))
  }
  assert.equal(ratings.repeat.filter(r=>cases[r.index].stop).length,2)
  assert.deepEqual(Object.keys(review).sort(),['baseline','current','usage'])
  for(const s of [review.baseline,review.current])assert(typeof s==='string'&&/^[ARQ]+$/.test(s)&&s.length===examples.length)
  meter(baseline,cases.length,192+thinkingTokens.high)
  meter(current,[...actions].reduce((n,c)=>n+(/[0-3]/.test(c)?Number(c):c==='-'?1:c==='R'?3:2),0),192+thinkingTokens.high)
  meter(review.usage,examples.length*2,192)
  return now===source
}

export function report(data:Snapshot){
  const sameProduct=validate(data)
  const {ratings,review,actions}=data
  const summary=(s:string)=>Object.fromEntries([...'JRPVS'].map(m=>[m,[...s].filter(c=>c===m).length]))
  const n=tasks.length
  const ok=(s:string,topic?:string)=>tasks.flatMap((t,i)=>!topic||t.topic===topic?[s[i]==='J']:[])
  const team=(topic?:string)=>paired(ok(ratings.baseline,topic),ok(ratings.current,topic))
  const topics=Object.fromEntries([...new Set(tasks.map(t=>t.topic))].map(t=>[t,team(t)]))
  const byVersion=Object.fromEntries(fields.map(k=>[k,{...summary(ratings[k].slice(0,n)),withdrawn:summary(ratings[k].slice(n))}]))
  const isRewrite=(i:number)=>actions[i]==='F'||actions[i]==='R'
  const group=(m:string)=>tasks.flatMap((_,i)=>ratings.first[i]===m?[i]:[])
  const repeated=ratings.repeat.flatMap(r=>fields.map(k=>r[k]===ratings[k][r.index]))
  const accepted=(s:string)=>examples.flatMap((e,i)=>e.echo?[]:[s[i]==='A'])
  const detected=(s:string)=>examples.flatMap((e,i)=>e.echo?[s[i]==='R']:[])
  const reviewer=(s:string)=>({
    validAccepted:accepted(s).filter(Boolean).length,restatementsRevised:detected(s).filter(Boolean).length,
    validRevised:examples.filter((e,i)=>!e.echo&&s[i]==='R').length,
    restatementsAccepted:examples.filter((e,i)=>e.echo&&s[i]==='A').length,
    asked:[...s].filter(c=>c==='Q').length
  })
  return {sameProduct,team:team(),topics,byVersion,
    noDraft:{feasible:actions.slice(0,n).match(/[0-3]/g)?.length??0,withdrawn:actions.slice(n).match(/[0-3]/g)?.length??0},
    beforeReview:paired(ok(ratings.baseline),ok(ratings.first)),
    revisionEffect:paired(ok(ratings.first),ok(ratings.current)),
    revisions:{total:[...actions].filter((_,i)=>isRewrite(i)).length,
      local:[...actions].filter(c=>c==='F').length,model:[...actions].filter(c=>c==='R').length,
      asked:[...actions].filter(c=>c==='Q').length,
      restatementsRevised:group('R').filter(isRewrite).length,validRevised:group('J').filter(isRewrite).length},
    consistency:{identical:repeated.filter(Boolean).length,slots:repeated.length},
    reviewer:{baseline:reviewer(review.baseline),current:reviewer(review.current),
      detection:paired(detected(review.baseline),detected(review.current)),
      acceptance:paired(accepted(review.baseline),accepted(review.current))},
    usage:{baseline:data.baseline,current:data.current,review:review.usage}}
}
