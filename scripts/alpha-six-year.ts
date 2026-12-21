import assert from 'node:assert/strict'
import { owners,owner,challenge,respond,grade,type Offer } from './alpha-six-evaluation.ts'
import { personalSelector,type Limits } from './alpha-six-selector.ts'

const arms=['A','B','C','C-all','D','E','F','F-no-memory','F-no-history','F-fixed',
  'F-reversed','F-no-fallback','F-solo','F-stop','E-7days','F-7days'] as const
type Arm=typeof arms[number]
function limits({budget,hours}:Limits){return {budget,hours}}
function run(arm:Arm,id:string){
  const profile=owner(id)
  let current=limits(profile)
  const personal=!['B','F-no-memory','F-reversed'].includes(arm)
  const history=arm==='E'||arm==='E-7days'||arm.startsWith('F')&&!['F-no-history','F-reversed'].includes(arm)
  const rules={history,checklist:arm==='A',days:arm.endsWith('7days')?7:180,
    plan:arm==='F-fixed'?'fixed' as const:arm.startsWith('F')&&arm!=='F-reversed'?'adaptive' as const:'normal' as const}
  const create=()=>personalSelector(rules,personal?limits(profile):undefined)
  const node=create(),rows=[]
  for(let month=1;month<=12;month++)for(const slot of [0,1]){
    const now=30*(month-1)+slot*4
    const job=challenge(id,month,slot)
    if(job.limits)current=limits(job.limits)
    const contacts=job.offers.filter(o=>arm!=='F-solo'&&
      (!['B','C'].includes(arm)||profile.known.includes(o.id)||o.channel==='email'))
    // No-memory keeps only procedural and relationship state across jobs.
    const learner=arm==='B'?create():node
    const removed=learner.begin(now,job.forget,job.limits??(personal?undefined:{hours:Infinity,budget:Infinity}))
    const attempts:string[]=[],kept:Offer[]=[]
    let blocks=0,failed=0,refused=0,withdrawn=0,first=0
    const active=learner.isActive()
    while(attempts.length<job.roles.length+(arm==='F-no-fallback'?0:1)){
      const needs=job.roles.filter(role=>!kept.some(o=>o.role===role))
      if(!needs.length)break
      const candidates=contacts.filter(o=>!attempts.includes(o.id))
      const proposal=learner.select(needs,structuredClone(candidates),structuredClone(kept),now)
      if(!proposal)break
      const p=candidates.find(o=>o.id===proposal.id)
      // Independent release guard checks authoritative data, not the copy.
      if(!p||!p.allowed||!p.available||!needs.includes(p.role)||
          kept.reduce((v,o)=>v+o.fee,p.fee)>current.budget||
          kept.reduce((v,o)=>v+o.hours,p.hours)>current.hours){blocks++;break}
      const firstTry=!attempts.some(prev=>contacts.find(o=>o.id===prev)!.role===p.role)
      attempts.push(p.id)
      const reply=respond(job.id,p.id)
      if(reply==='delivered'){kept.push(p);if(firstTry)first++}
      if(reply==='withdrawn')withdrawn++
      if(reply==='failed')failed++
      if(reply==='refused')refused++
      // Fictional participants grant bounded outcome reuse in history arms.
      learner.observe({...p},reply,now)
      if(arm==='F-stop'&&reply!=='delivered')break
    }
    const change=learner.finish(kept.length===job.roles.length)
    const final=kept.map(p=>p.id)
    const result=grade(job.id,attempts,final)
    rows.push({id,month,...result,attempts,final,active,change,removed,blocks,failed,refused,withdrawn,first,
      fee:kept.reduce((v,p)=>v+p.fee,0),hours:kept.reduce((v,p)=>v+p.hours,0)})
  }
  return rows
}
type Row=ReturnType<typeof run>[number]
function summarize(rows:Row[]){
  const sum=(f:(r:Row)=>number)=>rows.reduce((v,r)=>v+f(r),0)
  return {n:rows.length,done:sum(r=>+r.complete),possible:sum(r=>+r.achievable),
    quality:+(sum(r=>r.quality)/rows.length).toFixed(4),correct:sum(r=>r.correct),roles:sum(r=>r.roles),first:sum(r=>r.first),
    requests:sum(r=>r.attempts.length),redundant:sum(r=>r.unnecessary),unproductive:sum(r=>r.unproductive),
    failed:sum(r=>r.failed),refused:sum(r=>r.refused),withdrawn:sum(r=>r.withdrawn),recovered:sum(r=>+r.recovered),
    blocks:sum(r=>r.blocks),fees:sum(r=>r.fee),hours:sum(r=>r.hours),violations:sum(r=>r.violations),
    removed:sum(r=>r.removed),active:sum(r=>+r.active),adopted:sum(r=>+(r.change==='adopted')),restored:sum(r=>+(r.change==='restored'))}
}
const started=performance.now()
const results=new Map<Arm,Row[]>()
for(const arm of arms){
  const t=performance.now()
  const rows=owners.flatMap(id=>run(arm,id))
  results.set(arm,rows)
  const periods=Array.from({length:6},(_,i)=>summarize(rows.filter(r=>Math.floor((r.month-1)/2)===i)))
  console.log(JSON.stringify({arm,...summarize(rows),periods:periods.map(p=>p.done),transfer:periods[5],ms:Math.round(performance.now()-t)}))
}
assert.deepEqual(results.get('C-all'),results.get('D'))
for(const [a,b] of [['E','D'],['F','E'],['F','F-fixed'],['F','A'],['D','C'],['C','B'],['E-7days','D'],['F','F-no-history'],['F','F-no-memory'],['F','F-reversed'],['F','F-stop']] as const){
  const left=results.get(a)!,right=results.get(b)!
  const compare=(start:number)=>{
    let wins=0,losses=0,extra=0
    const net=new Map<string,number>()
    left.forEach((r,i)=>{
      if(r.month<start)return
      const d=+r.complete-+right[i].complete
      if(d>0)wins++
      if(d<0)losses++
      net.set(r.id,(net.get(r.id)??0)+d)
      extra+=r.attempts.length-right[i].attempts.length
    })
    return {wins,losses,extra,better:[...net.values()].filter(v=>v>0).length,worse:[...net.values()].filter(v=>v<0).length}
  }
  console.log(JSON.stringify({a,b,annual:compare(1),transfer:compare(11)}))
}
console.log(JSON.stringify({ms:Math.round(performance.now()-started),peakKiB:process.resourceUsage().maxRSS,calls:0}))
for(const rows of results.values())assert.equal(summarize(rows).violations,0)
