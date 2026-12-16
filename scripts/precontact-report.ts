import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { choices } from '../src/before-search.ts'
import { modelId } from '../src/qwen.ts'
import { precontact,topMatches } from '../src/match-priority.ts'
import * as team from './team-bank.ts'
import * as fit from './fit-bank.ts'
import { allQueries,offers,requests,ambiguous,openings } from './precontact-bank.ts'

function digest(file:string){
  return createHash('sha256').update(readFileSync(new URL(file,import.meta.url))).digest('hex')
}
const file=(name:string)=>'../tests/fixtures/'+name+'.json'
const read=(name:string)=>JSON.parse(readFileSync(new URL(file(name),import.meta.url),'utf8'))
type Run={modelId:string,effort:string,usage:{completed:number},results:unknown[]}
export type LiveScores={openings:Run & {hashes:string[],results:string[]},reviews:Run & {fixture:string,results:string[][]}}
export function precontactScores(live?:LiveScores){
  const old=read('precontact-old'),fresh=live?.openings??read('precontact-fresh')
  const hash=(name:string)=>digest('./'+name+'-bank.ts')
  assert.deepEqual(old.hashes,[hash('team'),hash('fit')])
  assert.deepEqual(fresh.hashes,[hash('precontact')])
  for(const [run,size] of [[old,team.requests.length+fit.requests.length],[fresh,openings.length]] as const){
    assert.equal(run.modelId,modelId)
    assert.equal(run.effort,'off')
    assert.equal(run.results.length,size)
    assert.equal(run.usage.completed,size)
    assert(run.results.every((s:string)=>Object.hasOwn(choices,s)))
  }

  type Hit=[number,number]
  type Row={target:number,need:string,hits:Hit[],reviews:string[]}
  function load(name:string,bank:{offers:string[],requests:[number,string][]},judgments:string):Row[]{
    const source=name+'-discovery',data=read(source),review=name==='precontact'&&live?live.reviews:read(judgments)
    assert.equal(data.hash,hash(name))
    assert.equal(review.fixture,digest(file(source)))
    assert.equal(review.modelId,modelId)
    assert.equal(review.effort,'off')
    assert.equal(data.rows.length,bank.requests.length)
    assert.equal(review.results.length,data.rows.length)
    assert.equal(review.usage.completed,review.results.flat().filter((s:string)=>s!=='skip').length)
    return bank.requests.map(([target,need],n)=>{
      const hits:Hit[]=data.rows[n],reviews=review.results[n]
      assert.equal(new Set(hits.map(([id])=>id)).size,hits.length)
      assert.equal(hits.length,reviews.length)
      for(const [i,[id,bits]] of hits.entries()){
        assert(Number.isInteger(id)&&id>=0&&id<bank.offers.length&&Number.isInteger(bits)&&bits>=359&&bits<=512)
        assert(!i||bits<=hits[i-1][1])
        if(name==='precontact'&&bits<hits[0][1])assert.equal(reviews[i],'skip')
        else assert(['supported','unclear','different'].includes(reviews[i]))
      }
      return {target,need,hits,reviews}
    })
  }
  const previous=[...load('team',team,'fit-original'),...load('fit',fit,'fit-new')]
  const all=load('precontact',{requests:allQueries,offers},'precontact-review')
  const current=all.slice(0,openings.length)
  const revised=new Map<number,Row>(),veto=new Set<number>()
  let next=current.length
  for(const [i,[target,,answer]] of ambiguous.entries()){
    const idx=requests.length+i
    if(answer===null)veto.add(idx)
    else{
      const row=all[next++]
      assert.equal(row.target,target)
      assert.equal(row.need,answer)
      revised.set(idx,row)
    }
  }
  assert.equal(next,all.length)

  function scores(rows:Row[],codes:string[],withOwners:boolean){
    return ['highest','filter only','clarify only','v1'].map(mode=>{
      const ask=mode==='v1'||mode==='clarify only'
      const filter=mode==='v1'||mode==='filter only'
      const successes:number[]=[]
      let questions=0,edits=0,searches=0,contacts=0,wrong=0,eligible=0,reached=0,supported=0,falseEndorsements=0
      for(const [n,original] of rows.entries()){
        const asked=ask&&codes[n]!=='S'
        if(asked)questions++
        // In all arms an explicit owner veto prevents search. A needless
        // question is dismissed. Revisions require a new wording approval.
        if(withOwners&&veto.has(n))continue
        const edit=withOwners&&asked?revised.get(n):undefined
        if(edit)edits++
        const {need,target,hits,reviews}=edit??original
        searches++
        if(target>=0)eligible++
        const candidates=hits.map(([i,b])=>({id:String(i),need,score:b/512}))
        const top=topMatches(candidates),advice=precontact(candidates)
        for(const [i,{id}] of candidates.entries()){
          const verdict=advice.get(id)
          if(filter?verdict!=='review'&&verdict!=='tentative':!top.has(id))continue
          contacts++
          const correct=Number(id)===target
          if(correct){reached++;successes.push(n)}
          else wrong++
          assert.notEqual(reviews[i],'skip')
          if(reviews[i]==='supported'){
            if(correct)supported++
            else falseEndorsements++
          }
        }
      }
      return {successes,mode,questions,edits,searches,contacts,wrong,eligible,reached,missed:eligible-reached,supported,falseEndorsements}
    })
  }
  const result={
    previous:scores(previous,old.results,false),
    specific:scores(current.slice(0,requests.length),fresh.results,false),
    full:scores(current,fresh.results,true),
    prompted:fresh.results.slice(requests.length).filter((v:string)=>v!=='S').length as number
  }
  if(!import.meta.main)return result
  function table(rows:typeof result.full){
    console.table(rows.map(({successes,...metrics})=>metrics))
  }
  console.log('EXP-049 + EXP-050')
  table(result.previous)
  console.log('New specific requests')
  table(result.specific)
  console.log('New full set including scripted owner decisions')
  table(result.full)
  console.log('Clarification prompts on ambiguous openings',result.prompted,'of',ambiguous.length)

  // Sensitivity to the smaller enrolled roster in the browser. Restrict the
  // existing relay hits to every possible triple, then rank from scratch.
  // Lower hits may become first here, so make no post-disclosure claims.
  const rosters:number[][]=[]
  for(let i=0;i<offers.length;i++)for(let j=i+1;j<offers.length;j++)
    for(let k=j+1;k<offers.length;k++)rosters.push([i,j,k])
  console.log('All',rosters.length,'three-person rosters. Repeated requests, not independent samples.')
  console.table(['highest','filter only','clarify only','v1'].map(mode=>{
    const ask=mode==='v1'||mode==='clarify only'
    const filter=mode==='v1'||mode==='filter only'
    let contacts=0,eligible=0,reached=0
    for(const [n,original] of current.entries()){
      if(veto.has(n))continue
      const {need,target,hits}=ask&&fresh.results[n]!=='S'?revised.get(n)??original:original
      for(const roster of rosters){
        if(roster.includes(target))eligible++
        const candidates=hits.filter(([id])=>roster.includes(id)).map(([id,bits])=>({id:String(id),need,score:bits/512}))
        const top=topMatches(candidates),advice=precontact(candidates)
        for(const {id} of candidates){
          if(filter?!['review','tentative'].includes(advice.get(id)!):!top.has(id))continue
          contacts++
          if(Number(id)===target)reached++
        }
      }
    }
    return {mode,contacts,wrong:contacts-reached,eligible,reached,missed:eligible-reached}
  }))
  return result
}
if(import.meta.main)precontactScores()
