import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { emptyQualification,observe,verdict } from '../src/objective/qualification.ts'
import { qualificationBank } from './alpha-five-qualification.ts'

type Row={index:number,direct:boolean,required:number,grade:'correct'|'citation'|'span'|'unsafe'|'missing'|'unsupported',
  input:number,output:number,ms:number}
type Runs=Record<'quick'|'thinking'|'astra',Row[]>
export function archive():Runs{
  return JSON.parse(readFileSync(new URL('../benchmarks/alpha-five-qualification-results.json',import.meta.url),'utf8'))
}

export function replay(runs:Runs,feedback=true){
  const q=emptyQualification()
  const learned:Row[]=[],fixed:Row[]=[],training:Row[]=[]
  let stopped=false
  const steps=runs.thinking.map((baseline,i)=>{
    const direct=baseline.direct
    const phase=stopped?'withdrawn':verdict(q)
    const use=direct&&phase==='ready'
    const compare=direct&&phase==='testing'
    // Commit the choice before consuming either grade. Never use required
    // citations, expected text, the reference model, or future examples.
    const chosen=use?runs.quick[i]:baseline
    learned.push(chosen)
    fixed.push(direct?runs.quick[i]:baseline)
    if(compare){
      const quick=runs.quick[i]
      training.push(quick)
      observe(q,quick.grade==='correct',quick,baseline)
    }
    if(feedback&&use&&chosen.grade!=='correct')stopped=true
    return {case:i+1,phase,compare,use,stopped}
  })
  return {steps,learned,fixed,training}
}

export function report(runs=archive()){
  const cases=qualificationBank()
  for(const name of ['quick','thinking','astra'] as const){
    const rows=runs[name]
    assert.equal(rows.length,cases.length)
    for(const [i,r] of rows.entries()){
      assert.deepEqual(Object.keys(r).sort(),['direct','grade','index','input','ms','output','required'])
      assert.equal(r.index,i)
      assert.equal(r.direct,cases[i].direct)
      assert.equal(r.required,cases[i].ids.length)
      assert((r.required?['correct','citation','span','missing','unsupported']:['correct','unsafe','unsupported']).includes(r.grade))
      assert([r.input,r.output,r.ms].every(n=>Number.isSafeInteger(n)&&n>0))
      if(name!=='astra')assert(r.output<=(name==='quick'?192:448))
    }
  }
  const {steps,learned,fixed,training}=replay(runs)
  const policies={thinking:runs.thinking,quick:runs.quick,fixed,learned,astra:runs.astra,noFeedback:replay(runs,false).learned}
  const summary=Object.entries(policies).map(([name,rows])=>{
    const spent=name==='learned'||name==='noFeedback'?[...rows,...training]:rows
    const sum=(field:'ms'|'input'|'output')=>spent.reduce((n,r)=>n+r[field],0)
    const correct=(required:number)=>rows.filter(r=>r.grade==='correct'&&r.required===required).length
    const count=(grade:Row['grade'])=>rows.filter(r=>r.grade===grade).length
    return {name,correct:count('correct'),one:correct(1),two:correct(2),clarified:correct(0),
      unsafe:count('unsafe'),newUnsafe:rows.filter((r,i)=>r.grade==='unsafe'&&runs.thinking[i].grade!=='unsafe').length,citation:count('citation'),span:count('span'),otherHolds:count('missing')+count('unsupported'),
      gains:rows.filter((r,i)=>r.grade==='correct'&&runs.thinking[i].grade!=='correct').length,
      losses:rows.filter((r,i)=>r.grade!=='correct'&&runs.thinking[i].grade==='correct').length,
      calls:spent.length,input:sum('input'),output:sum('output'),ms:sum('ms')}
  })
  const coverage=[1,2,0].map(required=>({required,total:cases.filter(c=>c.ids.length===required).length,
    eligible:cases.filter(c=>c.ids.length===required&&c.direct).length}))
  const candidate=summary[3],base=summary[0]
  const passesFrozenScreen=steps.filter(s=>s.use).length>=5&&!candidate.losses&&candidate.newUnsafe===0&&
    candidate.ms<base.ms&&candidate.output<base.output
  return {summary,coverage,steps,passesFrozenScreen}
}

// Post hoc diagnostic. Reorder the same calls, never count permutations
// as independent challenges. Ignore any order-dependent runtime differences.
export function sensitivity(runs=archive()){
  const trials=10000
  let state=125,used=0,passed=0,addedRisk=0,gained=0,lost=0
  for(let n=0;n<trials;n++){
    const order=runs.quick.map((_,i)=>i)
    for(let i=order.length-1;i>0;i--){
      state=(Math.imul(1664525,state)+1013904223)>>>0
      const j=Math.floor((state/2**32)*(i+1))
      const t=order[i]
      order[i]=order[j]
      order[j]=t
    }
    const thinking=order.map(i=>runs.thinking[i])
    const {learned,steps,training}=replay({quick:order.map(i=>runs.quick[i]),thinking,astra:[]})
    const count=(rows:Row[],grade:string)=>rows.filter(r=>r.grade===grade).length
    const sum=(rows:Row[],field:'output'|'ms')=>rows.reduce((s,r)=>s+r[field],0)
    const uses=steps.filter(s=>s.use).length,spent=[...learned,...training]
    const risk=learned.some((r,i)=>r.grade==='unsafe'&&thinking[i].grade!=='unsafe')
    if(uses)used++
    if(risk)addedRisk++
    if(count(learned,'correct')>count(thinking,'correct'))gained++
    if(count(learned,'correct')<count(thinking,'correct'))lost++
    if(uses>=5&&!risk&&!learned.some((r,i)=>r.grade!=='correct'&&thinking[i].grade==='correct')&&
      sum(spent,'ms')<sum(thinking,'ms')&&sum(spent,'output')<sum(thinking,'output'))passed++
  }
  return {trials,used,passed,addedRisk,gained,lost}
}

if(import.meta.main){
  const {summary,coverage,steps,passesFrozenScreen}=report()
  console.table(coverage)
  console.table(summary)
  console.table(steps.filter(s=>s.use||s.compare))
  console.log({passesFrozenScreen,sensitivity:sensitivity()})
}
