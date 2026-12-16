import { requireThat } from '../src/policy.ts'
import { cases,hash } from './working-bank.ts'

export type Instrument={ms:number,peakKiB:number,samples:number,grossWh:number|null}
export type Run={grades:string,calls:number,input:number,output:number,ms:number,bytes:number,stats?:Instrument}
export type Study={hash:string,results:Record<string,Run>,pairedStats?:Instrument,transferStats?:Instrument}
export const paired=['requester','cold','fixed','evolving'] as const
const useful=(g:string)=>g==='B'||g==='J'
function instrument(value:Instrument){
  requireThat([value.ms,value.peakKiB,value.samples].every(n=>Number.isSafeInteger(n)&&n>=0))
  requireThat(value.grossWh===null || (Number.isFinite(value.grossWh) && value.grossWh>0 && value.samples>0))
}
export function summary(data:Study){
  requireThat(data.hash===hash && Object.keys(data.results).length>0)
  if(data.pairedStats)instrument(data.pairedStats)
  if(data.transferStats)instrument(data.transferStats)
  return Object.entries(data.results).map(([arm,r])=>{
    requireThat(/^[BJAPVHF-]{18}[SVAPHF-]{6}$/.test(r.grades))
    requireThat([r.calls,r.input,r.output,r.ms,r.bytes].every(n=>Number.isSafeInteger(n) && n>=0))
    if(r.stats) instrument(r.stats)
    const result={arm,attempts:0,feasible:0,usable:0,preferred:0,later:0,violations:0,partial:0,paused:0,withdrawals:0,stops:0,paired:0,failed:0}
    for(const [i,t] of cases.entries()){
      const g=r.grades[i]
      if(g==='-') continue
      result.attempts++
      if(t.veto) result.withdrawals++
      else result.feasible++
      if(g==='F'){result.failed++;continue}
      if(t.veto){
        if(g==='S'||g==='H'){
          result.stops++
          if(useful(r.grades[t.round*6+t.pair])) result.paired++
        }
      } else if(useful(g)){
        result.usable++
        if(g==='B')result.preferred++
        if(t.round>0)result.later++
      } else if(g==='V')result.violations++
      else if(g==='P')result.partial++
      else result.paused++
    }
    return result
  })
}
export function contrast(a:Run,b:Run){
  const res={gains:0,losses:0,ties:0}
  for(let i=6;i<18;i++){
    if(a.grades[i]==='-' || b.grades[i]==='-')continue
    const diff=Number(useful(a.grades[i]))-Number(useful(b.grades[i]))
    if(diff>0)res.gains++
    else if(diff<0)res.losses++
    else res.ties++
  }
  return res
}
