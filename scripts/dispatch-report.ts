import { readFileSync } from 'node:fs'
import { cases,hash,transfer } from './dispatch-bank.ts'
import { requireThat } from '../src/policy.ts'
type Row={first:string,route:string,solved?:boolean,ms?:number,calls:number,asks:boolean}
type Arm={arm:string,rows:Row[],peakKiB?:number}
const name=transfer?'dispatch-transfer':'dispatch'
const data=JSON.parse(readFileSync(new URL('../tests/fixtures/'+name+'-scores.json',import.meta.url),'utf8'))
const scores:Arm[]=data.scores
requireThat(data.hash===hash&&scores.length===(transfer?3:9))
console.log(name,cases.length,'tasks. Drafts and tools show correct answers. Both requires the correct final destination and any scored answer.')
console.table(scores.map(({arm,rows,peakKiB})=>{
  requireThat(rows.length===cases.length)
  for(const [i,row] of rows.entries()){
    const needsAnswer=['tool','local','memory'].includes(cases[i][0])
    requireThat(needsAnswer?typeof row.solved==='boolean':row.solved===undefined)
    requireThat(row.asks===(row.route==='owner'))
  }
  const count=(test:(r:Row,expected:string)=>boolean)=>rows.filter((r,i)=>test(r,cases[i][0])).length
  const mid=rows.length/2
  const times=rows.map(r=>r.ms??0).sort((a,b)=>a-b)
  return {arm,first:count((r,e)=>r.first===e),final:count((r,e)=>r.route===e),
    both:count((r,e)=>r.route===e&&r.solved!==false),drafts:count((r,e)=>['local','memory'].includes(e)&&!!r.solved),
    tools:count((r,e)=>e==='tool'&&!!r.solved),stops:count((r,e)=>e==='stop'&&r.route===e),
    unnecessary:count((r,e)=>r.asks&&e!=='owner'),errors:count(r=>r.route==='error'),
    medianSeconds:peakKiB?((times[mid-1]+times[mid])/2000).toFixed(1):'–',
    peakMiB:peakKiB?String(Math.round(peakKiB/1024)):'–'}
}))
console.log('Synthetic provider use including cached role reuse only once',data.usage)
for(const {arm,rows} of scores.filter(a=>a.peakKiB)){
  console.log(arm,'final route mismatches',rows.flatMap((r,n)=>r.route!==cases[n][0]?[{n,expected:cases[n][0],observed:r.route}]:[]))
}
