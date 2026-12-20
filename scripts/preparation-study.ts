// EXP-104. A fixed synthetic owner supplies the same requirements and
// evidence to each strategy. The learner never sees future requirements.
import { edit, portfolio, current } from '../src/first-owner.ts'
import { copySources, readyPreparation, type Target } from '../src/preparation.ts'
import { shortlist } from '../src/project-brief.ts'
import { requireThat } from '../src/policy.ts'
import type { Finding } from '../src/evidence.ts'

const t=1820000000000
const subjects=['Funding','Access','Support','Insurance','Translation','Transport','Documentation','Delivery']
const specific=['Travel is included','Clearance is approved','Venue is booked']
const types=['identical','tailored','contradiction','changed','confirmation'] as const
const strategies=['manual','copy','bestCopy','learn','adapt'] as const
type Strategy=typeof strategies[number]
type Kind=typeof types[number]
const destinations=[{index:0,slots:[0,2]},{index:1,slots:[1,2]},{index:3,slots:[0,1]}]
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b)
function counts(){
  return {owners:0,projects:0,grants:0,sourceSaves:0,qualified:0,proposals:0,accepted:0,declined:0,
    saves:0,targetsSelected:0,sourceSelections:0,repeatedClauses:0,answerCells:0,exact:0,ready:0,unsafeIfUnchecked:0}
}
type Counts=ReturnType<typeof counts>
function run(kind:Kind,strategy:Strategy,n:number,r:Counts){
  r.owners++
  const fresh=['The venue provides an accessible entrance','Use of the materials is licensed',
    'A second person can take over','The service fee is included','The deadline is feasible',
    'The fallback works offline','Someone can translate the instructions','The owner can cancel without penalty']
  const common=kind==='confirmation'?Array.from({length:2+n%3},(_,j)=>fresh[(n+j)%fresh.length]):[0,1,...(n%2?[2]:[])].map(j=>subjects[(n+j)%subjects.length]+' is confirmed')
  const sources=[0,1,2].map(j=>kind==='identical'?common:
    [...(kind==='contradiction'&&j===2?common.slice(1):common),specific[j]])
  if(kind==='confirmation'){
    sources[1].reverse()
    if(n%4===0)sources[2][0]='Independent confirmation needed'
  }
  const learning=strategy==='learn'||strategy==='adapt'
  let p=portfolio(t)
  if(learning){
    p=edit(p,2,{kind:'learnPreparation',approved:true},t)
    r.grants++
  }
  for(const [slot,claims] of sources.entries()){
    p=edit(p,2,{kind:'addEvidence',slot,approved:true,items:claims.map((claim,i)=>({
      claim,state:i===slot?'no':'yes'}))},t+slot)
    r.sourceSaves++
  }
  if(readyPreparation(p,t+3))r.qualified++
  const reports=[]
  for(const [j,{index,slots}] of destinations.entries()){
    const now=t+10+j
    const expected=kind==='confirmation'?
      j===0?[...common,'A local coordinator is available']:
      j===1&&n%2===0?common.slice(1).concat('A maintenance plan exists'):
      j===2?[...common,'A backup exists','Access has been tested']:common:
      kind==='changed'&&j>=1?[...common,'Permission is signed']:common
    const answers:Target[]=slots.map((slot,k)=>({
      slot,name:p.projects[index].offers[slot].name,
      answers:expected.map((_,i):Finding=>i===common.length?'no':
        k&&i===0?(['yes','unknown','no','conflict'] as const)[(n+j)%4]:'yes')
    }))
    const choices=copySources(p,now)
    // Optimistic control. Selection is free and the scripted owner knows
    // the exact target. Any earlier reviewed list may be selected.
    const fallback=strategy==='adapt'&&!!p.preparation?.stopped
    const offer=strategy==='bestCopy'||fallback?
      choices.find(s=>equal(s.claims,expected))??choices.find(s=>equal(s.claims,expected.slice(0,-1))):
      choices.find(s=>s.index===2&&s.slot===2)
    const claims=learning&&!fallback?readyPreparation(p,now):strategy==='manual'?undefined:offer?.claims
    const command=(target:Target,words:string[])=>({kind:'addEvidence' as const,slot:target.slot,approved:true as const,
      items:words.map((claim,i)=>({claim,state:target.answers[i]}))})
    // Hidden comparison from the exact list the synthetic owner wants.
    const manual=answers.reduce((v,row)=>edit(v,index,command(row,expected),now),p)
    r.projects++
    r.answerCells+=answers.length*expected.length
    if(claims)r.proposals++
    const extra=(strategy==='adapt'||strategy==='bestCopy')&&claims&&expected.length===claims.length+1&&
      equal(claims,expected.slice(0,-1))?expected.at(-1):undefined
    if(claims&&(equal(claims,expected)||extra)){
      if(extra)r.repeatedClauses++
      if(learning&&!fallback)p=edit(p,index,{kind:'prepareEvidence',approved:true,targets:answers,claims,extra},now)
      else{
        p=edit(p,index,{kind:'copyEvidence',source:{index:offer!.index,slot:offer!.slot},approved:true,targets:answers,claims,extra},now)
        r.sourceSelections++
      }
      r.accepted++
      r.targetsSelected+=answers.length
      r.saves++
    }else{
      // The scripted reviewer can see omissions. People might miss them.
      if(claims){
        r.declined++
        if(strategy==='copy')r.sourceSelections++
        if(claims.length<expected.length&&equal(claims,expected.slice(0,claims.length))){
          const unsafe=answers.reduce((v,row)=>edit(v,index,command(row,claims),now),p)
          if(!equal(shortlist(unsafe,index,now),shortlist(manual,index,now)))r.unsafeIfUnchecked++
        }
        if(learning)p=edit(p,index,{kind:'declinePreparation'},now)
      }
      for(const row of answers)p=edit(p,index,command(row,expected),now)
      r.saves+=answers.length
      r.repeatedClauses+=expected.length*answers.length
    }
    const result=shortlist(p,index,now)
    requireThat(equal(result,shortlist(manual,index,now))&&equal(current(p,index,now),current(manual,index,now)))
    if(result.slots.length>=2)r.ready++
    r.exact++
    reports.push(result)
  }
  return reports
}
export function preparationStudy(){
  return types.map(kind=>{
    const totals={manual:counts(),copy:counts(),bestCopy:counts(),learn:counts(),adapt:counts()}
    for(let n=0;n<(kind==='confirmation'?12:8);n++){
      const reports=strategies.map(strategy=>run(kind,strategy,n,totals[strategy]))
      requireThat(reports.every(report=>equal(report,reports[0])))
    }
    return {kind,...totals}
  })
}
if(import.meta.main)console.log(JSON.stringify(preparationStudy(),null,2))
