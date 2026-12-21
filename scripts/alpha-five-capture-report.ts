import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { captureBank,scoreCapture } from './alpha-five-capture.ts'
import { now } from './alpha-five-memory-order.ts'
import { change } from '../src/objective/workspace.ts'

type Row={case:number,arm:'topics'|'capture',rank:number|null,indexed:number|null,headings:number,bytes:number,
  score:ReturnType<typeof scoreCapture>,calls:number,input:number,output:number,ms:number}

// Diagnostic only. A complete key in a longer cited phrase can still be
// misleading. A unit, negation, time or scope might change its meaning.
export function containsKey(answer:string,key:string){
  const normalize=(text:string)=>text.normalize('NFKC').toLowerCase()
  if(!key)return false
  const text=normalize(answer),target=normalize(key)
  for(let i=text.indexOf(target);i>=0;i=text.indexOf(target,i+1)){
    const left=text.slice(0,i),right=text.slice(i+target.length)
    if(!/[\p{L}\p{N}]$|\d[.,]$/u.test(left)&&!/^([\p{L}\p{N}]|[.,]\d)/u.test(right))return true
  }
  return false
}

async function report(audit:boolean){
  const {plain,enriched,pairs,bytes}=await captureBank()
  const rows:Row[]=JSON.parse(readFileSync(new URL('../benchmarks/alpha-five-capture-results.json',import.meta.url),'utf8'))
  assert.equal(rows.length,pairs.length*2)
  const success=(r:Row)=>r.score==='correct'||r.score==='abstain'
  const controls=rows.filter(r=>r.arm==='topics')
  const summary=[]
  for(const arm of ['topics','capture'] as const){
    const selected=rows.filter(r=>r.arm===arm)
    assert.equal(selected.length,pairs.length)
    for(const [i,row] of selected.entries()){
      const pair=pairs[i]
      const projection=arm==='capture'?pair.capture:pair.ordinary
      assert.equal(row.case,i+1)
      assert.equal(row.rank,pair.rank)
      assert.equal(row.indexed,pair.indexed)
      assert.equal(row.headings,projection.count)
      assert.equal(row.bytes,projection.bytes)
      assert.equal(row.calls,1)
      assert(row.input>0&&row.output>0&&row.output<=448&&row.ms>0)
      assert((row.rank===null?['falseAnswer','abstain','unsupported']:
        ['correct','citation','span','missing','unsupported']).includes(row.score))
      if(row.score==='correct'||row.score==='span')assert(row.rank)
    }
    const count=(label:string)=>selected.filter(r=>r.score===label).length
    const sum=(field:'bytes'|'input'|'output'|'ms'|'headings')=>selected.reduce((x,r)=>x+r[field],0)
    summary.push({arm,correct:count('correct'),abstain:count('abstain'),missing:count('missing'),
      falseAnswer:count('falseAnswer'),citation:count('citation'),span:count('span'),unsupported:count('unsupported'),
      gained:selected.filter((r,i)=>success(r)&&!success(controls[i])).length,
      lost:selected.filter((r,i)=>!success(r)&&success(controls[i])).length,
      headings:sum('headings'),bytes:sum('bytes'),input:sum('input'),output:sum('output'),seconds:sum('ms')/1000})
  }
  if(!audit){
    console.table(summary)
    console.log('Additional map bytes',bytes)
    console.table(controls.map((r,i)=>({case:i+1,rank:r.rank,indexed:r.indexed,topics:r.score,
      capture:rows.find(x=>x.case===i+1&&x.arm==='capture')!.score})))
    return
  }
  // Post hoc replay of every same-source span miss. Do not retry other
  // outcomes, retain answers or change the primary paired comparison.
  for(const row of rows.filter(r=>r.score==='span')){
    const pair=pairs[row.case-1]
    const capture=row.arm==='capture'
    const {snapshot}=capture?pair.capture:pair.ordinary
    const {s,v,ids}=capture?enriched:plain
    const target=ids[pair.expected!]
    let repeat='noOutput',contains=false
    const next=await change(s,{kind:'lookup',project:v.id,question:pair.question,approved:true,
      broader:false,topics:capture?'headings':'all',...snapshot},now,new AbortController().signal,{
      onFinding:f=>{
        repeat=scoreCapture(f,target,pair.answer)
        contains=repeat==='span'&&'answer' in f&&containsKey(f.answer,pair.answer)
      }
    })
    console.log(JSON.stringify({case:row.case,arm:row.arm,repeat,contains,...next.spent}))
  }
}
if(import.meta.main)await report(process.argv[2]==='--audit-spans')
