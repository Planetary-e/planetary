import type { Note,Reply } from './contract.ts'
import { hour } from '../policy.ts'

// Recompute from the current authorized records only. No transcript cache or
// second copy of deleted material. The owner chooses each topic and source.
export function catchUp(notes:Note[],tasks:{text:string,done:boolean}[],replies:Reply[],now:number){
  const updates=notes.filter(n=>n.at!==undefined).sort((a,b)=>b.at!-a.at!)
  const disputed=updates.filter(n=>n.state==='disputed')
  const conflicts=[...new Set(disputed.map(n=>n.claim?n.claim.subject+' · '+n.claim.object:n.topic!))]
  const expiring=updates.filter(n=>(n.validUntil??n.until)-now<=day).map(n=>n.source)
  const open=tasks.filter(t=>!t.done)
  const attention=[
    ...conflicts.map(t=>'Resolve conflicting records for '+t+' before relying on them.'),
    ...expiring.map(s=>'Recheck '+s+' within a day if you still need it.'),
    ...replies.filter(r=>r.status==='declined').map(r=>r.name+' declined. Leave them out of the follow-up.'),
    ...updates.filter(n=>n.state==='unverified').map(n=>'Check '+n.source+' independently.'),
    ...(open.length?[open[0].text]:[])
  ]
  return {updates,attention,conflicts,open:open.length}
}
const day=24*hour
