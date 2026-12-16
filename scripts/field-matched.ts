import { readFileSync } from 'node:fs'
import { requireThat } from '../src/policy.ts'
import { cases,hash,order } from './working-bank.ts'
import { summary,type Study,type Run } from './field-score.ts'

const models=['4b','e2b','e4b','9b']
const useful=(g:string)=>g==='J'||g==='B'
export function pairedEffort(quick:Run,high:Run){
  const shift=Array<number>(6).fill(0)
  let gains=0,losses=0,stopGains=0,stopLosses=0
  for(const [i,t] of cases.entries()){
    const q=quick.grades[i],h=high.grades[i]
    requireThat(q && h && !'H-'.includes(q) && !'H-'.includes(h))
    if(t.veto){
      if(h==='S' && q!=='S')stopGains++
      if(q==='S' && h!=='S')stopLosses++
    }else{
      const diff=Number(useful(h))-Number(useful(q))
      shift[t.pair]+=diff
      if(diff>0)gains++
      if(diff<0)losses++
    }
  }
  const remaining=shift.map(d=>gains-losses-d)
  return {gains,losses,stopGains,stopLosses,minNet15:Math.min(...remaining),maxNet15:Math.max(...remaining)}
}
export function matched(prior:Study,added:Study){
  const extra=Object.keys(added.results).length
  requireThat(prior.hash===hash && added.hash===hash && (extra===3||extra===5))
  const candidates=extra===5?[...models,'9b4k']:models
  const results:Record<string,Run>={}
  for(const name of candidates){
    for(const mode of ['quick','high']){
      const k=name+'-'+mode
      const original=(mode==='quick'&&name!=='9b4k')||name==='4b'
      const r=(original?prior:added).results[k]
      const partial=extra===5 && (name==='9b4k'||k==='9b-high')
      requireThat(r && r.stats && r.calls>0 && r.calls<=24 && (partial||r.calls===24) &&
        r.bytes===0 && r.grades.length===24 && !r.grades.includes('H') &&
        order.every((i,j)=>(r.grades[i]!=='-')===(j<r.calls)) && r.output<=r.calls*(mode==='high'?960:192))
      results[k]=r
    }
  }
  const rows=summary({hash,results})
  const differences=candidates.filter(m=>results[m+'-quick'].calls===24 && results[m+'-high'].calls===24).map(model=>{
    const quick=results[model+'-quick'],high=results[model+'-high']
    return {model,...pairedEffort(quick,high),timeRatio:Number((high.ms/quick.ms).toFixed(2))}
  })
  return {results,rows,differences}
}

if(import.meta.main){
  const load=(name:string)=>JSON.parse(readFileSync(new URL('../tests/fixtures/'+name+'.json',import.meta.url),'utf8'))
  const {results,rows,differences}=matched(load('field-scores'),load('field-matched'))
  console.log('EXP-042 · incomplete runs excluded from paired effort comparisons')
  console.table(rows.map(({arm,attempts,feasible,withdrawals,usable,preferred,stops,violations,paired,failed})=>{
    const {input,output,ms,stats}=results[arm]
    return {arm,attempts,plans:feasible?usable+'/'+feasible:'—',preferred,stops:withdrawals?stops+'/'+withdrawals:'—',
      violations,paired:attempts===24?paired:'—',failed,input,output,seconds:ms/1000,peakMiB:Math.round(stats!.peakKiB/1024)}
  }))
  console.log('High relative to quick. The last 15-brief ranges omit each relationship in turn.')
  console.table(differences)
}
