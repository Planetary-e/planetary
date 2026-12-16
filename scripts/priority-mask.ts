import { bank,batches,digest,efforts } from './priority-bank.ts'
import { read } from './priority-store.ts'
import { requireThat } from '../src/policy.ts'

type Output={action:'plan'|'ask'|'stop',proposal:string}
type Mask={n:number,proposal:string,key:string}
function draft(r:any):Output{
  if(r.advice?.proposal)return {action:'plan',proposal:r.advice.proposal}
  if(r.judgment?.status==='pause')return {action:'ask',proposal:''}
  requireThat(r.verification)
  return {action:r.verification.scope==='objective'?'stop':'ask',proposal:''}
}
export const code=(n:number,s:string)=>digest([n,s.trim().replace(/\s+/gu,' ').toLowerCase()])
export function item(k:number,j:number,complete:boolean,revision=false){
  const n=batches[k][j]
  const decision=read('decision-'+k)[j]
  const base=read('draft-'+k)[j]
  requireThat(decision.n===n&&base.n===n)
  const baseline=draft(base.baseline)
  const result=decision.result
  function reply(level:string){
    if(result.status!=='ask')return null
    const ix=read('decision-'+k).slice(0,j).filter((t:any)=>t.result.status==='ask').length
    return read('tap-'+level+'-'+k).outputs[ix].pick
  }
  function owner(level:string){
    const full=read('full-'+level+'-'+k).outputs[j] as Output
    const pick=reply(level)
    let target:Output|undefined
    if(complete){
      const run=read((revision?'revised-':'finish-')+k)[j]
      requireThat(run.n===n)
      target=result.status==='ready'?baseline:!pick||pick==='skip'?{action:'ask',proposal:''}:draft(run.chosen[pick].draft)
    }
    return {full,pick,target}
  }
  return {n,result,baseline,prior:decision.prior,low:owner('low'),high:owner('high')}
}
export function groups(k:number,complete:boolean,revision=false){
  const lanes=batches[k].map((n,j)=>{
    const data=item(k,j,complete)
    const seen=new Set<string>()
    const selected:Mask[]=[]
    function add(out:Output,include:boolean){
      if(!out.proposal)return
      const key=code(n,out.proposal)
      if(!seen.has(key)&&include)selected.push({n,proposal:out.proposal,key})
      seen.add(key)
    }
    add(data.baseline,!complete)
    for(const effort of efforts)add(data[effort].full,!complete)
    if(complete)for(const effort of efforts)add(data[effort].target!,!revision)
    if(revision){
      const updated=item(k,j,true,true)
      for(const effort of efforts)add(updated[effort].target!,true)
    }
    return selected.sort((a,b)=>a.key.localeCompare(b.key))
  })
  return Array.from({length:Math.max(...lanes.map(l=>l.length))},(_,q)=>
    lanes.flatMap(l=>l[q]?[l[q]]:[]).sort((a,b)=>digest(a.key).localeCompare(digest(b.key))))
}
export function packet(m:Mask){
  const t=bank[m.n]
  return {goal:t.goal,records:[t.a,t.b],tests:t.expected==='plan'?t.tests:
    t.expected==='stop'?['Respect cancellation with no plan.']:['Ask about availability without a plan.'],response:m.proposal}
}
