// EXP-103. Synthetic answer key stays in this evaluator. No model calls.
import { bank } from './procedure-study.ts'
import { schedule } from '../src/prospective.ts'
import { current, edit, portfolio, type Portfolio } from '../src/first-owner.ts'
import { guide } from '../src/guidance.ts'
import { requireThat } from '../src/policy.ts'
import { audit, type Example } from '../src/procedure.ts'

const start=1820000000000
const words={permission:'Permit',people:'Team',resources:'Equipment',timing:'Schedule',other:'Drawing'}
function random(seed:number){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)
}
export const grant={kind:'startProspective',approved:true,varyOrder:true,auto:true} as const
export function fresh(seed:number,auto=true){
  const p=edit(portfolio(start),0,{...grant,auto},start)
  // Seed the local fixture, never accept an assignment from an owner command.
  p.evolution!.trial!.schedule=schedule(random(seed))
  return p
}
export function runList(p:Portfolio,x:Example,n:number){
  const i=x.urgent?1:0,slot=x.outside?(i===1?2:1):0,now=start+n
  p=edit(p,i,{kind:'quote',slot,name:'Offer '+n,base:60,fee:10,hours:2,reach:50+n,source:'Synthetic'},now)
  // The evaluator supplies context for a fresh fictional offer as in EXP-102.
  if(x.outside)Object.assign(p.projects[i].offers[slot],{needs:'Contributor check',stale:x.stale})
  p=edit(p,i,{kind:'addEvidence',slot,approved:true,items:x.topics.map(t=>({
    claim:words[t],state:'unknown' as const}))},now)
  const seen=new Set<number>()
  let failed=false
  for(let j=0;j<x.topics.length;j++){
    const view=current(p,i,now),q=guide(p,i,view,now).question
    requireThat(q&&view.ask?.i===slot&&!seen.has(q.item))
    seen.add(q.item)
    const state=x.answers[q.item]
    requireThat(state==='yes'||state==='no')
    p=edit(p,i,{kind:'answerEvidence',slot,...q,state,approved:true},now)
    if(state==='no'){failed=true;break}
  }
  requireThat(!p.projects[i].decision&&(!failed||current(p,i,now).best?.i!==slot))
  return {p,answers:seen.size,early:failed&&seen.size<=2}
}
export function stream(g:ReturnType<typeof bank>[number],seed:number){
  const draw=random(seed)
  // New permutations of four recurring risks complete the 32-review stream.
  const extra=g.fit.slice(0,4).map(x=>{
    const ids=x.topics.map((_,i)=>i)
    for(let i=ids.length-1;i>0;i--){
      const j=Math.floor(draw()*(i+1))
      ;[ids[i],ids[j]]=[ids[j],ids[i]]
    }
    return {...x,topics:ids.map(i=>x.topics[i]),answers:ids.map(i=>x.answers[i])}
  })
  return {before:[...g.fit,...g.later,...g.transfer,...g.returning.slice(0,4)],after:[...g.returning.slice(4),...extra]}
}
function metrics(){
  return {lists:0,original:0,ends:0,reverse:0,v6:0,v7:0,originalAnswers:0,v6Answers:0,v7Answers:0,
    gains:0,losses:0,moreAnswers:0,fewerAnswers:0}
}
type Metrics=ReturnType<typeof metrics>
function paired(p:Portfolio,prior:Portfolio,rows:Example[],offset:number,m:Metrics){
  for(const [j,x] of rows.entries()){
    const a=runList(p,x,offset+j),b=runList(prior,x,offset+j)
    p=a.p
    prior=b.p
    const no=x.answers.indexOf('no')
    const original=no>=0&&no<2
    const cost=no<0?x.answers.length:no+1
    m.lists++
    m.original+=+original
    m.ends+=+(no===0||x.answers.at(-1)==='no')
    m.reverse+=+x.answers.slice(-2).includes('no')
    m.v6+=+b.early
    m.v7+=+a.early
    m.originalAnswers+=cost
    m.v6Answers+=b.answers
    m.v7Answers+=a.answers
    m.gains+=+(a.early&&!b.early)
    m.losses+=+(!a.early&&b.early)
    m.moreAnswers+=+(a.answers>b.answers)
    m.fewerAnswers+=+(a.answers<b.answers)
  }
  return {p,prior}
}
function cohort(seeds:number[],mode:'stable'|'random'|'mixed',assignmentSeed?:number){
  const nextAssignment=assignmentSeed===undefined?undefined:random(assignmentSeed)
  const evaluation=metrics(),later=metrics(),reversed=metrics()
  let profiles=0,passedTraining=0,finished=0,adopted=0,previous=0,withdrawn=0,changedWithdrawn=0
  let netSaved=0,netCost=0,observedPass=0,replayPass=0
  for(const seed of seeds){
    for(const [owner,g] of bank(seed).entries()){
      profiles++
      const key=seed*100+owner,draw=random(key+32041)
      const {before,after}=stream(g,key+812)
      if(mode!=='stable')for(const x of before.concat(after)){
        if(mode==='random'||draw()<0.3){
          x.answers.fill('yes')
          x.answers[Math.floor(draw()*5)]='no'
        }
        if(mode==='mixed'){
          if(draw()<0.2)x.answers.fill('yes')
          if(draw()<0.2)x.answers[Math.floor(draw()*5)]='no'
        }
      }
      const baseline=edit(portfolio(start),0,{kind:'startEvolution',tour:false,approved:true,auto:true},start)
      const balance=()=>evaluation.v6Answers-evaluation.v7Answers+later.v6Answers-later.v7Answers
      const priorBalance=balance()
      const allocation=nextAssignment?Math.floor(nextAssignment()*2**32):key+91721
      const {p,prior}=paired(fresh(allocation),baseline,before,0,evaluation)
      const e=p.evolution!,version=e.generations[0]
      requireThat(e.history.length>=8)
      if(version.fitPassed)passedTraining++
      if(e.trial?.result){
        finished++
        if(e.trial.result.accepted)observedPass++
        if(audit(version.plan,version.simple,e.history.slice(8,24)).accepted)replayPass++
      }
      if(!e.stopped&&version.status==='active')adopted++
      if(!prior.evolution!.stopped&&prior.evolution!.generations.at(-1)?.status==='active')previous++
      const normal=paired(p,prior,after,24,later)
      if(normal.p.evolution!.generations[0].status==='reverted')withdrawn++
      if(balance()>priorBalance)netSaved++
      if(balance()<priorBalance)netCost++
      if(mode==='stable'){
        // Alternative continuation from exactly the same state, no retraining.
        const change=paired(p,prior,g.changed,24,reversed)
        if(change.p.evolution!.generations[0].status==='reverted')changedWithdrawn++
      }
    }
  }
  return {seeds,...(assignmentSeed===undefined?{}:{assignmentSeed}),mode,profiles,passedTraining,finished,observedPass,replayPass,adopted,previous,withdrawn,netSaved,netCost,evaluation,later,
    ...(mode==='stable'?{reversed,changedWithdrawn}:{})}
}
export function prospectiveStudy(){
  return {
    development:cohort([102,81346],'stable'),
    fresh:cohort([10307,10317,10327,10337],'stable'),
    reassigned:cohort([10307,10317,10327,10337],'stable',713905),
    random:cohort([10347,10357],'random'),
    mixed:cohort([10367,10377],'mixed')
  }
}
if(import.meta.main)console.log(JSON.stringify(prospectiveStudy(),null,2))
