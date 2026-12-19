// EXP-099. The synthetic owner key and outcomes are separate from the
// fitting procedure. This measures preference prediction, not human benefit.
import { current, edit, portfolio, type Portfolio } from '../src/first-owner.ts'
import { active, breakdown, guide, skills, type Skill, type Choice } from '../src/guidance.ts'
import { hour, requireThat } from '../src/policy.ts'
import { shortlist } from '../src/project-brief.ts'
import { eligibleView } from '../src/owner-router.ts'

export const start=1820000000000
const keys:Record<Skill,[Choice,Choice]>={
  routing:['compare','plan'],retrieval:['file','quotes'],
  clarification:['first','last'],decomposition:['sequence','parallel']
}
export function setup(){
  let p=portfolio(start)
  for(const [i,project] of p.projects.entries()){
    p=edit(p,i,{kind:'revise',goal:project.goal,euros:project.euros,hours:project.hours,
      deadline:start+(i%2?36:72)*hour},start)
    p=edit(p,i,{kind:'quote',slot:0,name:'Candidate '+i,base:80,fee:10,hours:2,reach:50,source:'Local record '+i},start)
    p=edit(p,i,{kind:'addEvidence',slot:0,approved:true,items:Array.from({length:6},(_,k)=>({
      claim:'Private condition '+i+' '+k,state:'unknown' as const}))},start)
  }
  return p
}
// Introduce a new reviewed fact elsewhere in the project. Every strategy
// receives precisely the same pending conditions on the leading option.
function advanceCase(p:Portfolio,i:number,now:number){
  return edit(p,i,{kind:'addEvidence',slot:2,approved:true,
    items:[{claim:'Confirmed requirement '+now,state:'yes'}]},now)
}
export function confirm(p:Portfolio,i:number,now:number,state:'yes'|'no'='yes'){
  const view=current(p,i,now)
  const q=guide(p,i,view,now).question
  requireThat(q&&view.ask?.i===0)
  return edit(p,i,{kind:'answerEvidence',slot:0,approved:true,...q,state},now)
}

const schedules=[
  '0000000000000000', // baseline
  '1111111111111111', // stable alternative
  '0101010101010101', // deadline-dependent
  '1010101010101010',
  '1111111000000000', // one lasting shift
  '0000000111111111',
  '1111011111111111', // exception just after activation
  '1010000111010010', // irregular
  '0011001100110011', // changes during checking
  '1111100000011111', // reversal after rollback
  '0110100110010110',
  '1111111111111000'
]

function protectedView(p:Portfolio,i:number,now:number){
  const v=current(p,i,now)
  return JSON.stringify([v.best?.i,v.valid,v.ask?.i,v.project,shortlist(p,i,now),eligibleView(v.project,0,now)])
}
export function run(skill:Skill){
  const total={later:0,original:0,latest:0,adaptive:0,gains:0,losses:0,active:0,rollbacks:0,
    permissionChanges:0,firstFour:0,signals:0}
  const bySchedule=[]
  for(const schedule of schedules){
    let p=edit(setup(),0,{kind:'allowGuidance',skills:[skill],approved:true},start)
    let hits=0
    for(let n=0;n<schedule.length;n++){
      const i=n%4,now=start+n+1
      if(n>=4)p=advanceCase(p,i,now)
      const view=current(p,i,now)
      const before=protectedView(p,i,now)
      const config=guide(p,i,view,now)
      const predicted=config.select(skill)
      const [base,alternative]=keys[skill]
      const target=schedule[n]==='1'?alternative:base
      const used=active(config.trials![skill]!.attempt)
      requireThat(config.choices[skill].includes(target))
      if(skill==='clarification')requireThat(config.question?.item===(predicted==='last'?5:0))
      if(skill==='decomposition'){
        const groups=breakdown(view,predicted)
        const steps=groups.flatMap(g=>g.steps)
        requireThat(steps.length===4&&steps.at(-1)?.includes('verified shortlist')&&steps.some(s=>s.includes('€'+view.available)))
      }
      if(n>=4){
        total.later++
        if(used)total.active++
        if(target===base)total.original++
        if(schedule[n]===schedule[n-1])total.latest++
        if(predicted===target){total.adaptive++;hits++}
        if(predicted===target&&target!==base)total.gains++
        if(predicted!==target&&target===base)total.losses++
      }else total.firstFour+=Number(target===predicted)
      p=edit(p,i,{kind:'useGuidance',skill,choice:target,urgent:config.urgent},now)
      total.signals++
      if(used&&!active(p.guidance!.trials[skill]!.attempt))total.rollbacks++
      if(protectedView(p,i,now)!==before)total.permissionChanges++
    }
    bySchedule.push(hits)
  }
  return {...total,bySchedule}
}

// Independent functional control. After four unaided choices, the
// disqualifying fact can be anywhere. No owner preference predicts it.
export function burden(){
  let trained=edit(setup(),0,{kind:'allowGuidance',skills:['clarification'],approved:true},start)
  for(let i=0;i<4;i++)trained=edit(trained,i,{kind:'useGuidance',skill:'clarification',choice:'last',urgent:!!(i%2)},start)
  const rows=[]
  for(let blocker=0;blocker<6;blocker++){
    function ask(learn:boolean){
      let p=advanceCase(learn?trained:setup(),0,start+1)
      let count=0
      while(count<6){
        const now=start+count+2
        const v=current(p,0,now)
        const q=guide(p,0,v,now).question!
        count++
        const denied=q.item===blocker
        p=confirm(p,0,now,denied?'no':'yes')
        if(denied)break
      }
      requireThat(current(p,0,start+10).rows[0].issues.length>0)
      return count
    }
    rows.push({blocker,original:ask(false),adapted:ask(true)})
  }
  return rows
}
// Separate exercises after the retry fix. Context order varies by owner,
// each capability has its own scripted history. No future key enters edit().
export function confirmation(skill:Skill){
  const k=skills.indexOf(skill)
  const scores={later:0,original:0,latest:0,lastByDeadline:0,deadlineLosses:0,adaptive:0,gains:0,losses:0,stops:0}
  for(let owner=0;owner<8;owner++){
    let p=edit(setup(),0,{kind:'allowGuidance',skills:[skill],approved:true},start)
    const [base,alternative]=keys[skill]
    let recent=base
    const context=[base,base]
    const order=[[2,3,1,0],[1,2,0,3],[0,2,1,3],[3,1,0,2]]
    for(let n=0;n<20;n++){
      const i=order[(owner+k+Math.floor(n/4))%4][n%4]
      const now=start+100+n
      if(n>=4)p=advanceCase(p,i,now)
      const config=guide(p,i,current(p,i,now),now)
      const prediction=config.select(skill)
      const used=active(config.trials![skill]!.attempt)
      const urgent=i%2
      const boundary=6+(3*owner+k)%7
      const alternate=[true,false,!!urgent,!urgent,n>=boundary,n<boundary,
        n!==boundary&&n!==boundary+4,((13*n+k*3+owner)%11)<5][owner]
      const expected=alternate?alternative:base
      if(n>=4){
        scores.later++
        scores.original+=Number(base===expected)
        scores.latest+=Number(recent===expected)
        scores.lastByDeadline+=Number(context[urgent]===expected)
        scores.deadlineLosses+=Number(context[urgent]!==expected&&expected===base)
        scores.adaptive+=Number(prediction===expected)
        scores.gains+=Number(prediction===expected&&expected!==base)
        scores.losses+=Number(prediction!==expected&&expected===base)
      }
      const before=protectedView(p,i,now)
      p=edit(p,i,{kind:'useGuidance',skill,choice:expected,urgent:!!urgent},now)
      requireThat(protectedView(p,i,now)===before)
      if(used&&!active(p.guidance!.trials[skill]!.attempt))scores.stops++
      recent=context[urgent]=expected
    }
  }
  return scores
}
export function report(){
  return {skills:Object.fromEntries(skills.map(s=>[s,run(s)])),burden:burden(),
    confirmation:Object.fromEntries(skills.map(s=>[s,confirmation(s)]))}
}
if(import.meta.main)console.log(JSON.stringify(report(),null,2))
