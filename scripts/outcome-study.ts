// EXP-100. Hidden position is available only to the fixture answering a
// question. No answer key, outcome note or future project enters the learner.
import { current, edit, type Portfolio } from '../src/first-owner.ts'
import { assessment } from '../src/outcome-learning.ts'
import { guide } from '../src/guidance.ts'
import { requireThat } from '../src/policy.ts'
import { setup, start } from './guidance-study.ts'

const arms=['first','last','ends','switchAfterMiss','comparison','adaptive'] as const
type Arm=typeof arms[number]
const skill='clarification'
function fresh(p:Portfolio,i:number,step:number,now:number){
  p=edit(p,i,{kind:'quote',slot:0,name:'Next candidate '+step,base:80,fee:10,hours:2,reach:50,source:'Updated record'},now)
  return edit(p,i,{kind:'addEvidence',slot:0,approved:true,items:Array.from({length:6},(_,k)=>({
    claim:'New requirement '+step+' '+k,state:'unknown' as const}))},now)
}

function run(stream:number[],arm:Arm){
  let p=setup()
  if(arm==='comparison'||arm==='adaptive')p=edit(p,0,{kind:'compareResults',adaptive:arm==='adaptive',skill,usual:'first',approved:true},start)

  let last=arm==='last',answers=0,attempts=0
  const completed:boolean[]=[]
  for(const [step,hidden] of stream.entries()){
    const i=step%4,now=start+step+1
    if(step>=4)p=fresh(p,i,step,now)
    if((arm==='last'||arm==='ends'||arm==='switchAfterMiss')&&!p.guidance)
      p=edit(p,i,{kind:'allowGuidance',skills:[skill],approved:true},now)
    const method=p.comparison&&assessment(p.comparison).next
    if(method){
      if(arm!=='adaptive')p=edit(p,i,{kind:'tryProcedure',method,approved:true},now)
      attempts++
    }
    let ruledOut=false
    for(let n=0;n<2&&!ruledOut;n++){
      if(arm==='ends')last=n===1
      if(p.guidance)p=edit(p,i,{kind:'useGuidance',skill,choice:last?'last':'first',
        urgent:i%2===1},now)
      const view=current(p,i,now)
      const q=guide(p,i,view,now).question
      requireThat(q&&view.ask?.i===0&&view.best?.i!==0)
      // Replacing a quote drops old preferences. Verify that even on
      // fresh offers every control actually follows its assigned order.
      requireThat(q.item===(arm==='ends'&&n===1?5:(method?method==='last':last)?5-n:n))
      ruledOut=q.item===hidden
      p=edit(p,i,{kind:'answerEvidence',slot:0,...q,state:ruledOut?'no':'yes',approved:true},now)
      if(method)requireThat(p.comparison?.pending?.method===method&&p.comparison.pending.checks===n+1)
      answers++
    }
    // Hand-checked fallback keys in the four fixtures. Finding a fallback
    // alone does not settle the status of the higher reach candidate.
    const expected=[2,1,1,1][i]
    const view=current(p,i,now)
    requireThat(view.best?.i===expected&&view.rows[0].evidence.blocked===ruledOut)
    if(ruledOut){
      p=edit(p,i,{kind:'decide',choice:expected,next:'Prepare fallback'},now)
      p=edit(p,i,{kind:'evaluate',outcome:'Candidate ruled out',...(method?{completed:true}:{})},now)
    }else if(method)p=edit(p,i,{kind:'failedAttempt',method,approved:true},now)
    completed.push(ruledOut)
    if(arm==='switchAfterMiss'&&!ruledOut)last=!last
  }
  return {completed,answers,attempts,promoted:arm==='comparison'&&attempts>4,restored:p.comparison?.stop==='regression'}
}

function paired(streams:number[][]){
  const cases=streams.map(s=>arms.map(a=>run(s,a)))
  return Object.fromEntries(arms.map((arm,j)=>{
    let completed=0,followUp=0,gains=0,losses=0,answers=0,attempts=0,promoted=0,restored=0
    for(const results of cases){
      const r=results[j]
      answers+=r.answers
      attempts+=r.attempts
      promoted+=Number(r.promoted)
      restored+=Number(r.restored)
      r.completed.forEach((yes,i)=>{
        if(yes)completed++
        if(i>=4&&yes)followUp++
        if(yes&&!results[0].completed[i])gains++
        if(!yes&&results[0].completed[i])losses++
      })
    }
    if(arm==='adaptive')for(const results of cases){
      const simple=results[arms.indexOf('switchAfterMiss')]
      requireThat(results[j].answers===simple.answers&&results[j].completed.every((v,i)=>v===simple.completed[i]))
    }
    return [arm,{projects:8*cases.length,completed,followUp,gains,losses,answers,attempts,promoted,restored}]
  }))
}
export function outcomeStudy(){
  const stable=Array.from({length:6},(_,i)=>Array(8).fill(i))
  const reversal=stable.map((s,i)=>[...s.slice(0,4),...stable[5-i].slice(4)])
  const balanced=Array.from({length:256},(_,mask)=>Array.from({length:8},(_,i)=>mask&(1<<i)?5:0))
  // After selecting the policies, freeze a new mixed stream with moderate
  // persistence and all six positions. No fit or threshold update follows.
  const mixed=mixedPositions()
  return {stable:paired(stable),reversal:paired(reversal),balanced:paired(balanced),mixed:paired(mixed)}
}
if(import.meta.main)console.log(JSON.stringify(outcomeStudy(),null,2))

export function mixedPositions(){
  let state=100
  const uniform=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32)
  return Array.from({length:64},()=>{
    let position=Math.floor(6*uniform())
    return Array.from({length:8},(_,i)=>{
      if(i&&uniform()<0.5)position=Math.floor(6*uniform())
      return position
    })
  })
}
