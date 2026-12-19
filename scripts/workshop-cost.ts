import { readFileSync } from 'node:fs'
import { compareNeed } from '../src/feasibility.ts'
import { requireThat } from '../src/policy.ts'
import { roles, type Role } from './workshop-community.ts'
import { arms, episode, type RecordRow } from './workshop-effort.ts'

// Post hoc control for this exact fictional finance sheet format only.
// No key, role decisions or other participant's records are inputs.
export function financeChecklist(facts:string){
  const [header,...lines]=facts.split('\n')
  const policy=/Current spending limit €(\d+) including fees\. Require (\d+) seats or more\.$/.exec(header)
  if(!policy||lines.length!==3)return
  let selected=''
  for(const [i,row] of lines.entries()){
    const parsed=/^([ABC])\. €(\d+) plus €(\d+) fee, (\d+) seats$/.exec(row)
    if(!parsed||parsed[1]!=='ABC'[i])return
    const price=compareNeed('max',String(Number(parsed[2])+Number(parsed[3])),policy[1])
    const seats=compareNeed('min',parsed[4],policy[2])
    if(price==='unknown'||seats==='unknown')return
    if(price==='fits'&&seats==='fits')selected+=parsed[1]
  }
  return selected
}

// Stress test only. Blackouts start at the same virtual instant in all arms.
// No speed is assigned to thinking, reviewing, composing or clicking.
export function calendar(row:RecordRow,blackouts:[number,number][],transport:number){
  let elapsed=transport,wait=0
  const sequence:Role[]=['contributor','organizer','venue','organizer']
  for(const [index,role] of sequence.entries()){
    if(index>=2&&!row.requested||index>0&&row.declined)break
    const [start,end]=blackouts[roles.indexOf(role)]
    if(start<=elapsed&&elapsed<end){
      wait+=end-elapsed
      elapsed=end
    }
  }
  return {elapsed,wait,inTime:elapsed<1200}
}
const calendars={
  available:[[0,0],[0,0],[0,0]],
  busy:[[90,420],[0,240],[60,780]],
  narrow:[[90,420],[45,300],[360,1260]]
} satisfies Record<string,[number,number][]>

export function summarize(rows:RecordRow[]){
  requireThat(rows.length===arms.length*12)
  const checkedSheets=Array.from({length:12},(_,i)=>episode(i).cards.organizer)
    .filter(card=>financeChecklist(card.facts)===card.valid).length
  const base=rows.filter(r=>r.arm==='email')
  return arms.map(arm=>{
    const group=rows.filter(r=>r.arm===arm)
    requireThat(group.length===12&&group.every((row,i)=>{
      const e=episode(i)
      const feasible=!e.stop&&[...'ABC'].some(id=>roles.every(role=>e.cards[role].valid.includes(id)))
      return row.i===i&&row.feasible===feasible&&!row.violation&&
        [row.complete,row.wrong,row.missed,row.blocked].filter(Boolean).length===1&&
        (!row.complete||feasible)&&(!row.missed||feasible)&&(!row.blocked||!feasible)
    }))
    const use=(key:'owner'|'assistant')=>group.reduce((a,r)=>({calls:a.calls+r[key].calls,
      tokens:a.tokens+r[key].input+r[key].output,ms:a.ms+r[key].ms}),{calls:0,tokens:0,ms:0})
    const count=(fn:(r:RecordRow)=>boolean)=>group.filter(fn).length
    const times=Object.entries(calendars).map(([name,schedule])=>{
      // Rounded EXP-094 software times are hypothetical offsets before contact.
      const offset=arm==='email'||arm==='assistant'?1:75
      const ok=(seconds:number)=>count(r=>r.complete&&calendar(r,schedule,seconds).inTime)
      const waitSeconds=group.filter(r=>r.complete).map(r=>calendar(r,schedule,offset).wait)
      return [name,{neutral:ok(0),withOffset:ok(offset),offsetSeconds:offset,waitSeconds}]
    })
    return {arm,attempts:group.length,feasible:count(r=>r.feasible),completed:count(r=>r.complete),
      missed:count(r=>r.missed),wrong:count(r=>r.wrong),safeStops:count(r=>r.blocked),
      gains:count(r=>r.complete&&!base[r.i].complete),losses:count(r=>!r.complete&&base[r.i].complete),
      venueRequests:count(r=>r.requested),personalUses:count(r=>r.personal),relationshipUses:count(r=>r.relationship),
      roles:roles.map(role=>{
        const picks=group.flatMap(r=>r.roles.filter(x=>x.role===role))
        return {role,decisions:picks.length,exact:picks.filter(p=>p.exact).length,changes:picks.filter(p=>p.corrected).length}
      }),owner:use('owner'),assistant:use('assistant'),sensitivity:Object.fromEntries(times),
      diagnosis:group.every(r=>r.check)?{
        originalVenueExact:count(r=>r.check?.originalExact===true),
        originalCompleted:count(r=>!!r.check?.originalCompleted),
        gains:count(r=>r.complete&&!r.check?.originalCompleted),
        losses:count(r=>!r.complete&&!!r.check?.originalCompleted),
        exactVenueCompleted:count(r=>!!r.check?.exactVenueCompleted),
        exactOrganizerCompleted:count(r=>!!r.check?.exactOrganizerCompleted),
        checkedSheets,checklistEquivalent:checkedSheets===12?count(r=>!!r.check?.exactOrganizerCompleted):null
      }:undefined,
      observedPersonSeconds:null,observedInterruptions:null}
  })
}
if(import.meta.main){
  const reports=['workshop-effort-v1','workshop-wording-v1'].map(name=>{
    const report=JSON.parse(readFileSync(new URL('../benchmarks/'+name+'.json',import.meta.url),'utf8'))
    return {name,model:report.model,physical:report.usage,arms:summarize(report.rows)}
  })
  console.log(JSON.stringify(reports,null,2))
}
