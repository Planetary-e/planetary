// Recompute evidence coverage, compare paired outcomes and report resource
// use. This check needs neither a model nor access to any owner's workspace.
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { heldOut } from './alpha-five-context.ts'
import { projectContext } from '../src/objective/memory-context.ts'

type Row={case:number,arm:'plain'|'all'|'adaptive',visible:boolean|null,topics:number,
  score:'correct'|'abstain'|'wrong'|'unsupported'|'missing',input:number,output:number,ms:number}
const load=(part:string)=>JSON.parse(readFileSync(new URL('../benchmarks/alpha-five-context-'+part+'.json',import.meta.url),'utf8'))
const rows:Row[]=load('results')
const key:{index:number|null}[]=load('key')
const {samples,pool,project,minimum,ids}=await heldOut()
const success=(row:Row)=>row.score==='correct'||row.score==='abstain'
const arms=['plain','all','adaptive'] as const
assert.equal(rows.length,3*samples.length)
assert.equal(key.length,samples.length)
const plain=rows.filter(r=>r.arm==='plain')
const summary=arms.map(arm=>{
  const selected=rows.filter(row=>row.arm===arm)
  assert.equal(selected.length,samples.length)
  selected.forEach((row,i)=>{
    const {index}=key[i]
    const {notes,snapshot}=projectContext(pool,samples[i].question,project,arm==='adaptive'?minimum:arm)
    assert.equal(row.case,i+1)
    assert.equal(row.visible,index===null?null:snapshot.ids.includes(ids[i][index]))
    assert.equal(row.topics,notes.filter((n,k)=>snapshot.context[k]!==n.text).length)
    assert(['wrong','unsupported',index===null?'abstain':'correct',...(index===null?[]:['missing'])].includes(row.score))
    assert(row.input>0&&row.output>0&&row.output<=448&&row.ms>0)
    if(row.score==='correct')assert(row.visible)
  })
  const total=(field:'input'|'output'|'ms'|'topics')=>selected.reduce((sum,row)=>sum+row[field],0)
  const count=(score:Row['score'])=>selected.filter(r=>r.score===score).length
  return {arm,visible:selected.filter(r=>r.visible).length,correct:count('correct'),abstain:count('abstain'),
    wrong:count('wrong'),missing:count('missing'),unsupported:count('unsupported'),
    gained:selected.filter((r,i)=>success(r)&&!success(plain[i])).length,
    lost:selected.filter((r,i)=>!success(r)&&success(plain[i])).length,
    topics:total('topics'),input:total('input'),output:total('output'),seconds:total('ms')/1000}
})
console.table(summary)
console.table(samples.map((_,i)=>({case:i+1,...Object.fromEntries(arms.map(arm=>
  [arm,rows.find(r=>r.arm===arm&&r.case===i+1)!.score]))})))
