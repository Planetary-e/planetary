import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { combine,conditionJob,labels,type Method,type Conditions,type Judgments } from '../src/objective/conditions.ts'
import { startGemma,type Usage } from '../src/qwen.ts'

export const roles=['write','read','review','fit'] as const
export type Role=typeof roles[number]
type Item={kind:Role,conditions:Conditions,evidence:string[]}
type Key={kind:Role,mechanism:'change'|'scope'|'gap',labels:Judgments}
function pin<T>(part:string,digest:string):T[]{
  const b=readFileSync(new URL('../benchmarks/alpha-five-limits-'+part+'.json',import.meta.url))
  assert.equal(createHash('sha256').update(b).digest('hex'),digest)
  const rows=JSON.parse(b.toString())
  assert.equal(rows.length,24)
  return rows
}
export function bank(){
  const data=[...pin<Item>('memory','6a0ef46cc53080e29d4b40620e24047335041ee885e1e2b00c105a80fcd16ef9'),...pin<Item>('review','e22d07c98a8e2ecb089a5bfa240d530f7f8d6d9540ebbcd06165462d392d2106')]
  const keys=[...pin<Key>('memory-key','b2142300d340c50867bf2f9c2f2da633983c07bab1eec8dccc3cdfc3e15660f1'),...pin<Key>('review-key','945930281f8276b004b671cd8c2fa444a1e7d62d44aa05012f396c8766de31d6')]
  for(const [index,p] of data.entries()){
    const k=keys[index]
    assert.equal(p.kind,roles[Math.floor(index/12)])
    assert.equal(k.kind,p.kind)
    assert.equal(p.conditions.length,2)
    assert(p.evidence.length>=1&&p.evidence.length<=3)
    assert([...p.evidence,...p.conditions].every(t=>t.trim()&&t.length<=170&&t.trim()===t&&!t.includes('<|')))
    assert.equal(k.labels.length,2)
    assert(k.labels.every(l=>labels.includes(l)))
    if(index%2){
      const a=data[index-1],prev=keys[index-1]
      assert.deepEqual(p.conditions,a.conditions)
      assert.equal(a.evidence.length,p.evidence.length)
      assert.equal(p.evidence.filter((t,i)=>a.evidence[i]!==t).length,1)
      assert.equal(k.mechanism,prev.mechanism)
      const outcomes=[...k.labels,...prev.labels].sort()
      assert.deepEqual(outcomes,[k.mechanism==='gap'?'unknown':'no','yes','yes','yes'])
    }
  }
  for(const role of roles){
    const rows=keys.filter(k=>k.kind===role)
    for(const m of ['scope','gap','change'])assert.equal(rows.filter(k=>k.mechanism===m).length,4)
    for(const i of [0,1])assert.equal(rows.filter(k=>k.labels[i]!=='yes').length,3)
  }
  return data.map((item,index)=>({index,item,key:keys[index],expected:combine(keys[index].labels)}))
}

export function parse(raw:string,method:Method){
  try{
    const r=JSON.parse(raw)
    assert.deepEqual(Object.keys(r).sort(),method==='whole'?['verdict']:['first','second'])
    const values=method==='whole'?[r.verdict]:[r.first,r.second]
    assert(values.every(x=>labels.includes(x)))
    return values
  }catch{return []}
}

// Each block visits every case once. Move through all four roles with a
// coprime stride. Counterbalance which method is presented first by pair.
export function schedule(){
  const items=bank()
  return [0,1].flatMap(pass=>items.map((_,n)=>{
    const {index,item}=items[n*13%items.length]
    const method:Method=(Math.floor(index/2)+pass)%2?'split':'whole'
    return {index,method,job:conditionJob(item,method)}
  }))
}
type Invoke=(input:ReturnType<typeof conditionJob>)=>Promise<{raw:string,input:number,output:number,ms:number}>
export async function runLimits(invoke:Invoke){
  for(const {index,method,job} of schedule()){
    const {raw,input,output,ms}=await invoke(job)
    console.log(JSON.stringify({index,method,values:parse(raw,method),input,output,ms}))
  }
}

if(import.meta.main){
  schedule()
  if(process.argv.length>2){
    const effort=process.argv[3]
    assert(process.argv.length===4&&process.argv[2]==='--live'&&(effort==='off'||effort==='medium'))
    const usage:Usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
    const began=performance.now()
    const worker=await startGemma(AbortSignal.timeout(2400000),usage,{effort,loop:false})
    console.error(effort,'startup ms',Math.round(performance.now()-began))
    try{
      await runLimits(async job=>{
        const before={...usage},started=performance.now()
        const raw=await worker.choose(job,AbortSignal.timeout(120000))
        const input=usage.promptTokens-before.promptTokens,output=usage.completionTokens-before.completionTokens
        assert(usage.completed===before.completed+1&&input>0&&output>0&&output<=(effort==='medium'?448:192))
        return {raw,input,output,ms:Math.round(performance.now()-started)}
      })
    }finally{await worker.close()}
  }
}
