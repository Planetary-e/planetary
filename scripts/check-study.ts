// EXP-101. The synthetic key stays outside the product. Only the answer
// to the displayed question is available to the policy while it runs.
import { current, edit, type Portfolio } from '../src/first-owner.ts'
import { guide } from '../src/guidance.ts'
import { requireThat } from '../src/policy.ts'
import { setup, start } from './guidance-study.ts'
import { mixedPositions } from './outcome-study.ts'

type Task={count:number,denied:number[],missing:boolean}
const arms=['first','ends','reported','missingReports','automatic'] as const
type Arm=typeof arms[number]

function candidate(p:Portfolio,i:number,step:number,count:number,now:number){
  p=edit(p,i,{kind:'quote',slot:0,name:'Option '+step,base:80,fee:10,hours:2,reach:50,source:'Updated record'},now)
  return edit(p,i,{kind:'addEvidence',slot:0,approved:true,items:Array.from({length:count},(_,k)=>({
    claim:'Requirement '+step+' '+k,state:'unknown' as const}))},now)
}

function run(stream:Task[],arm:Arm){
  let p=setup()
  const automatic=arm==='automatic'
  if(automatic)p=edit(p,0,{kind:'learnChecks',usual:'first',approved:true},start)
  if(arm==='reported'||arm==='missingReports')
    p=edit(p,0,{kind:'compareResults',skill:'clarification',usual:'first',adaptive:true,approved:true},start)
  const scores=[]
  let answers=0,reports=0,observations=0,misses=0,confirmed=0,excluded=0
  for(const [step,task] of stream.entries()){
    const i=step%4,now=start+step+1
    p=candidate(p,i,step,task.count,now)
    if(arm==='ends'&&!p.guidance)p=edit(p,i,{kind:'allowGuidance',skills:['clarification'],approved:true},now)
    let negative=false
    const asked:number[]=[]
    for(let n=0;n<2&&!negative;n++){
      if(arm==='ends'&&task.count-n>1)p=edit(p,i,{kind:'useGuidance',skill:'clarification',choice:n?'last':'first',urgent:i%2===1},now)
      const view=current(p,i,now)
      const question=guide(p,i,view,now).question
      requireThat(question&&view.ask?.i===0&&!asked.includes(question.item))
      if(arm==='first'||arm==='ends')requireThat(question.item===(arm==='ends'&&n?task.count-1:n))
      asked.push(question.item)
      negative=task.denied.includes(question.item)
      p=edit(p,i,{kind:'answerEvidence',slot:0,...question,state:negative?'no':'yes',approved:true},now)
      answers++
    }
    const reason=negative?'excluded':task.count===asked.length?'confirmed':'unresolved'
    const resolved=reason!=='unresolved'
    const expected=reason==='confirmed'?0:[2,1,1,1][i]
    requireThat(current(p,i,now).best?.i===expected)
    scores.push({resolved,asked})
    if(automatic){
      const recorded=p.comparison?.results[step]
      requireThat(recorded?.observation?.reason===reason&&recorded.completed===resolved&&
        recorded.checks===asked.length&&recorded.index===i&&!p.projects[i].decision)
      observations++
      if(!resolved)misses++
      else if(negative)excluded++
      else confirmed++
    }
    const pending=p.comparison?.pending
    const omit=arm==='missingReports'&&task.missing
    if(pending&&!omit)reports++
    if(resolved){
      p=edit(p,i,{kind:'decide',choice:expected,next:'Review selection'},now)
      p=edit(p,i,{kind:'evaluate',outcome:'Checks resolved',...(pending&&!omit?{completed:true}:{})},now)
    }else if(pending)p=edit(p,i,omit?{kind:'skipProcedure'}:
      {kind:'failedAttempt',method:pending.method,approved:true},now)
  }
  return {scores,answers,reports,observations,misses,confirmed,excluded}
}

function assess(streams:Task[][]){
  const cases=streams.map(s=>arms.map(a=>run(s,a)))
  return Object.fromEntries(arms.map((arm,j)=>{
    let resolved=0,gains=0,losses=0,answers=0,reports=0,observations=0,misses=0,confirmed=0,excluded=0
    for(const results of cases){
      const r=results[j]
      if(arm==='automatic')requireThat(JSON.stringify(r.scores)===JSON.stringify(results[arms.indexOf('reported')].scores))
      answers+=r.answers
      reports+=r.reports
      observations+=r.observations
      misses+=r.misses
      confirmed+=r.confirmed
      excluded+=r.excluded
      r.scores.forEach((score,k)=>{
        const original=results[0].scores[k].resolved
        if(score.resolved)resolved++
        if(score.resolved&&!original)gains++
        if(!score.resolved&&original)losses++
      })
    }
    return [arm,{attempts:streams.length*8,resolved,gains,losses,answers,reports,observations,misses,confirmed,excluded}]
  }))
}

export function checkStudy(){
  const previous=mixedPositions().map(s=>s.map((position,i)=>({count:6,denied:[position],missing:i===2})))
  let state=101
  const uniform=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32)
  const fresh=Array.from({length:128},()=>{
    let back=uniform()<0.5
    return Array.from({length:8},()=>{
      if(uniform()<0.25)back=!back
      const count=2+Math.floor(uniform()*5)
      const edge=back?count-1:0
      const first=uniform()<0.6?edge:Math.floor(uniform()*count)
      const second=(first+1+Math.floor(uniform()*(count-1)))%count
      const key=uniform()
      return {count,denied:key<0.25?[]:key<0.5?[first,second]:[first],missing:uniform()<0.25}
    })
  })
  const all=fresh.flat()
  const counts=[0,1,2].map(n=>all.filter(t=>t.denied.length===n).length)
  // Sensitivity check after observing the advantage of probing both
  // ends. Keep the workload and omissions, redistribute blockers uniformly.
  state=102
  const shuffled=fresh.map(stream=>stream.map(t=>{
    const pool=Array.from({length:t.count},(_,i)=>i)
    return {...t,denied:t.denied.map(()=>pool.splice(Math.floor(uniform()*pool.length),1)[0])}
  }))
  return {previous:assess(previous),fresh:assess(fresh),counts,shuffled:assess(shuffled)}
}
if(import.meta.main)console.log(JSON.stringify(checkStudy(),null,2))
