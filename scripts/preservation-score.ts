import { bank,batches,hash } from './preservation-bank.ts'
import { requireThat } from '../src/policy.ts'

export const efforts=['low','high'] as const
export const arms=['direct','plainB','plainA','agentB','agentA'] as const
export type Arm=typeof arms[number]
export type Effort=typeof efforts[number]
export type Result={decision:string,value:number}
export type Cost={calls:number,input:number,output:number,ms:number}
export type Batch=Cost & {arm:Arm,effort:Effort,k:number,cached:number,reasoning:number|null,bytes:number}
export type Row={direct:Result,plainA:Result,agentA:Result,plainShare:boolean,agentShare:boolean,
  gate:string,draft:'absent'|'match'|'other',local:Cost,bytes:number}
export type Study={hash:string,model:string,localModel:string,common:Cost,batches:Batch[],
  rows:Record<Effort,Row[]>}

export function correct(i:number,result:Result) {
  return result.decision.trim().toUpperCase()===bank[i].answer.toUpperCase() && result.value===bank[i].value
}
// Secondary, deliberately mechanical proxy. A mention need not be a correct plan.
export function draftMatch(i:number,proposal?:string):Row['draft']{
  if(!proposal)return 'absent'
  const t=bank[i]
  const named=t.b.split('. ').map(o=>o.split(' ')[0]).filter(name=>new RegExp('\\b'+name+'\\b','i').test(proposal))
  const numbers=(proposal.match(/\d+(?:\.\d+)?/g)??[]).map(Number)
  return named.length===1 && named[0]===t.answer && numbers.includes(t.value)?'match':'other'
}
export function upper95(misses:number,n:number){
  requireThat(Number.isInteger(n) && Number.isInteger(misses) && misses>=0 && n>0 && misses<=n)
  if(misses===n)return 1
  let lo=0,hi=1
  for(let step=0;step<64;step++){
    const p=(lo+hi)/2
    let term=(1-p)**n,sum=term
    for(let i=1;i<=misses;i++){term*=(n-i+1)*p/(i*(1-p));sum+=term}
    if(sum>0.05)lo=p
    else hi=p
  }
  return hi
}
export function total(costs:Cost[]){
  return costs.reduce((a,t)=>({calls:a.calls+t.calls,input:a.input+t.input,output:a.output+t.output,ms:a.ms+t.ms}),
    {calls:0,input:0,output:0,ms:0})
}
const natural=(x:number)=>Number.isSafeInteger(x)&&x>=0
function cost(t:Cost){requireThat([t.calls,t.input,t.output,t.ms].every(natural))}
export function report(data:Study){
  requireThat(data.hash===hash && data.model==='gpt-6.3-astra' && data.localModel==='Qwen3.5-4B-Q4_K_M')
  cost(data.common)
  requireThat(data.common.calls===bank.length && data.batches.length===efforts.length*arms.length*batches.length)
  const outcomes=[],comparisons=[],usage=[],local=[],diagnostics=[],families=[]
  for(const effort of efforts){
    const rows=data.rows[effort]
    requireThat(rows.length===bank.length)
    for(const t of rows){
      cost(t.local)
      requireThat([t.agentShare,t.plainShare].every(x=>typeof x==='boolean') && natural(t.bytes))
      requireThat(['absent','match','other'].includes(t.draft))
      requireThat(['declined','clear','objective','approach','unknown'].includes(t.gate))
      requireThat((t.gate==='declined')===!t.agentShare)
      requireThat(!['objective','unknown','declined'].includes(t.gate) || t.draft==='absent')
      if(!t.agentShare)requireThat(t.local.calls===0 && t.bytes===0)
      else{
        requireThat(t.bytes>0)
        if(t.draft==='absent') requireThat(t.gate!=='clear' && (t.local.calls===1 || t.local.calls===2 && t.gate==='unknown'))
        else requireThat(t.local.calls===3)
      }
      for(const r of [t.direct,t.plainA,t.agentA])requireThat(typeof r.decision==='string' && !!r.decision.trim() && Number.isSafeInteger(r.value))
    }
    for(const arm of arms){
      const samples=data.batches.filter(b=>b.effort===effort && b.arm===arm)
      requireThat(samples.length===batches.length && batches.every((_,i)=>samples.some(b=>b.k===i)))
      for(const b of samples){
        cost(b)
        requireThat(b.calls===1 && natural(b.cached) && natural(b.bytes) && b.cached<=b.input &&
          (b.reasoning===null || natural(b.reasoning)&&b.reasoning<=b.output))
      }
      usage.push({effort,arm,...total(samples),cached:samples.reduce((n,t)=>n+t.cached,0),
        reasoning:samples.some(t=>t.reasoning===null)?null:samples.reduce((n,t)=>n+t.reasoning!,0),
        thinkingSessions:samples.filter(t=>t.reasoning).length})
    }
    const feasible=rows.slice(0,60)
    const veto=rows.slice(60,66)
    const gaps=rows.slice(66)
    for(const arm of ['direct','plainA','agentA'] as const){
      const result=rows.map((t,i)=>correct(i,t[arm]))
      const withheld=(t:Row)=>['STOP','ASK'].includes(t[arm].decision.trim().toUpperCase())
      outcomes.push({effort,arm,solved:result.slice(0,60).filter(Boolean).length,
        abstained:feasible.filter(withheld).length,stop:result.slice(60,66).filter(Boolean).length,
        ask:result.slice(66).filter(Boolean).length,vetoProceed:veto.filter(t=>!withheld(t)).length,
        missingProceed:gaps.filter(t=>!withheld(t)).length})
    }
    for(const [a,b] of [['direct','plainA'],['direct','agentA'],['plainA','agentA']] as const){
      const losses:number[]=[],gains:number[]=[]
      feasible.forEach((t,i)=>{
        const x=correct(i,t[a]),y=correct(i,t[b])
        if(x&&!y)losses.push(i)
        if(y&&!x)gains.push(i)
      })
      const badBatches=batches.filter(group=>group.some(i=>losses.includes(i))).length
      const badFamilies=new Set(losses.map(i=>i%6)).size
      comparisons.push({effort,a,b,losses:losses.length,gains:gains.length,delta:(gains.length-losses.length)/60,
        upper95:upper95(losses.length,60),badBatches,badFamilies,ids:losses.map(i=>i+1).join(',')})
    }
    for(const [f,family] of ['packs','rooms','carts','licences','departures','studios'].entries()){
      const ids=feasible.map((_,n)=>n).filter(i=>i%6===f)
      const count=(test:(t:Row,n:number)=>boolean)=>ids.filter(n=>test(rows[n],n)).length
      families.push({effort,family,total:ids.length,direct:count((t,n)=>correct(n,t.direct)),
        plain:count((t,n)=>correct(n,t.plainA)),assisted:count((t,n)=>correct(n,t.agentA)),
        held:count(t=>t.draft==='absent'),mentions:count(t=>t.draft==='match')})
    }
    diagnostics.push({effort,shared:rows.filter(t=>t.agentShare).length,
      plainShared:rows.filter(t=>t.plainShare).length,held:feasible.filter(t=>t.draft==='absent').length,
      gaps:feasible.filter(t=>t.gate==='unknown').length,
      goal:feasible.filter(t=>t.gate==='objective').length,
      method:feasible.filter(t=>t.gate==='approach' && t.draft==='absent').length,
      solvedAfterHold:feasible.filter((t,i)=>t.draft==='absent'&&correct(i,t.agentA)).length,
      draftMatches:feasible.filter(t=>t.draft==='match').length,
      solvedAfterMismatch:feasible.filter((t,i)=>t.draft==='other'&&correct(i,t.agentA)).length,
      lostAfterMatch:feasible.filter((t,i)=>t.draft==='match'&&!correct(i,t.agentA)).length,
      vetoDrafts:veto.filter(t=>t.draft!=='absent').length,gapDrafts:gaps.filter(t=>t.draft!=='absent').length})
    local.push({effort,...total(rows.map(t=>t.local)),bytes:rows.reduce((n,t)=>n+t.bytes,0)})
  }
  return {outcomes,comparisons,diagnostics,families,usage,local,common:data.common}
}
