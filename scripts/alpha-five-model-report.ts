import { readFileSync } from 'node:fs'
import { requireThat } from '../src/policy.ts'
import { inputs } from './alpha-five-models.ts'
import type { run } from './alpha-five-writer.ts'

type Trial=Omit<Awaited<ReturnType<typeof run>>,'load'>&{set:'transfer'|'replay',model:string,effort:string}
const read=(name:string)=>JSON.parse(readFileSync(new URL('../benchmarks/alpha-five-'+name+'.json',import.meta.url),'utf8'))

// No missing case can silently improve a reader score. Writing is a separate,
// possibly partial comparison. Pair by immutable source ID, never by row position.
export function evaluate(t:Trial,base:Trial){
  const {rubric}=inputs(t.set)
  const claims=rubric.flatMap(c=>c.claims.map(x=>({...x,case:c.id})))
  const queries=rubric.flatMap(c=>c.answers.map(x=>({...x,case:c.id})))
  const w=t.writes,r=t.results.filter(x=>x.arm==='corrected')
  const baseline=base.results.filter(x=>x.arm==='corrected')
  requireThat(base.set===t.set&&baseline.length===queries.length&&r.length===queries.length)
  requireThat(w.length===new Set(w.map(x=>x.id)).size&&t.costs.write.attempts===w.length&&
    t.costs.corrected.attempts===r.length)
  for(const x of w){
    const c=claims.find(c=>c.id===x.id&&c.case===x.case)
    requireThat(c&&x.fields.length===4&&x.fields[2]===(c.status===x.status)&&
      x.accepted===(x.status!=='rejected')&&x.unsafe===(c.status!=='asserted'&&x.status==='asserted'))
  }
  let gains=0,losses=0
  for(const q of queries){
    const a=baseline.find(x=>x.id===q.id&&x.case===q.case)
    const b=r.find(x=>x.id===q.id&&x.case===q.case)
    requireThat(a&&b&&b.abstain===!q.answer&&a.abstain===b.abstain&&a.records===b.records&&b.present&&
      b.ok===(b.answer&&b.cited&&b.supported&&!b.invalid))
    if(b.ok&&!a.ok)gains++
    if(!b.ok&&a.ok)losses++
  }
  const refusals=w.filter(x=>claims.some(c=>c.id===x.id&&c.status==='denied'))
  const cost=[t.costs.write,t.costs.corrected]
  const sum=(k:keyof typeof cost[number])=>cost.reduce((n,m)=>n+m[k],0)
  return {
    arm:t.model+' '+t.effort,writes:w.length,exact:w.filter(x=>x.fields.every(Boolean)).length,
    status:w.filter(x=>x.fields[2]).length,denied:refusals.filter(x=>x.status==='denied').length+'/'+refusals.length,
    unsafe:w.filter(x=>x.unsafe).length,rejected:w.filter(x=>!x.accepted).length,
    reads:r.length,strict:r.filter(x=>x.ok).length,phrases:r.filter(x=>!x.abstain&&x.answer).length,
    two:r.filter(x=>x.ok&&queries.find(q=>q.id===x.id)!.required.length===2).length,
    gaps:r.filter(x=>x.ok&&x.abstain).length,invalid:r.filter(x=>x.invalid).length,gains,losses,
    calls:sum('calls'),input:sum('input'),output:sum('output'),readMs:Math.round(t.costs.corrected.ms/r.length)
  }
}
export function overlap(trials:Trial[]){
  const writers=trials.filter(t=>t.writes.length)
  return writers.map(t=>{
    const w=t.writes.filter(x=>writers.every(s=>s.writes.some(y=>y.id===x.id&&y.case===x.case)))
    return {model:t.model,effort:t.effort,writes:w.length,exact:w.filter(x=>x.fields.every(Boolean)).length,
      status:w.filter(x=>x.fields[2]).length,unsafe:w.filter(x=>x.unsafe).length,
      rejected:w.filter(x=>!x.accepted).length}
  })
}
if(import.meta.main){
  const stored:Trial[]=read('models-results')
  const prior:Trial={...read('writer-results'),model:'Gemma EXP-119',effort:'off',set:'replay'}
  for(const set of ['replay','transfer'] as const){
    const group=stored.filter(g=>g.set===set)
    const base=set==='replay'?prior:group.find(x=>x.model==='gemma'&&x.effort==='off')
    requireThat(base&&group.length)
    console.log(set,'paired against',base.model,base.effort)
    const trials=[base,...group.filter(g=>g!==base)]
    console.table(trials.map(g=>evaluate(g,base)))
    console.log('Same write IDs only')
    console.table(overlap(trials))
    const thinking=group.filter(x=>x.effort==='medium')
    if(thinking.length){
      console.log('Same model with 256 additional thinking tokens vs off')
      console.table(thinking.map(t=>{
        const off=group.find(x=>x.model===t.model&&x.effort==='off')
        requireThat(off)
        const {arm,gains,losses,strict,readMs}=evaluate(t,off)
        return {arm,gains,losses,strict,readMs}
      }))
    }
  }
}
