import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {distractors,loadTest} from './load.ts'
import {corpus} from './cases.ts'
import {attempts,corrections} from './correction.ts'
import {compare,evaluate,guard} from './score.ts'
import {search,type Arm,type Vector} from './retrieval.ts'

const path='benchmarks/memory-v1.json'
const arms:Arm[]=['latest','valid','lexical','semantic','fusion','post','graph']
const digest=()=>createHash('sha256').update(JSON.stringify([corpus(),attempts]))
  .update(readFileSync('scripts/memory/score.ts')).update(readFileSync('scripts/memory/correction.ts')).digest('hex')

async function main(){
  const args=process.argv.slice(2)
  assert(args.every(f=>['--semantic','--scale','--record'].includes(f)))
  let vector:Vector|undefined,model=null
  const {facts,probes}=corpus()
  const extra=args.includes('--scale')?distractors():[]
  if(args.includes('--semantic')){
    const loader='./embedding.mjs'
    const {embed}=await import(loader)
    const result=await embed([...[...facts,...extra].map(f=>f.text),...attempts.flatMap(a=>a[1])],
      [...probes.map(p=>p.q.text),...attempts.map(a=>a[0])])
    vector=result.vector
    const {loadMs,encodeAndCloseMs,...identity}=result.metadata
    model={...identity,count:identity.count-extra.length}
    console.log('Offline encoder',identity,{loadMs,encodeAndCloseMs})
  }
  const metrics:Record<string,boolean[]>={}
  const summary=[]
  for(const arm of vector?arms:arms.slice(0,3)){
    const adapter=search(arm,vector)
    const checks=guard(adapter)
    const start=performance.now()
    const {correct,byGroup,...counts}=evaluate(adapter)
    metrics[arm]=correct
    const groups=Object.fromEntries(Object.entries(byGroup).map(([k,[v,n]])=>[k,v+'/'+n]))
    summary.push({arm,checks,hits:correct.filter(Boolean).length,...counts,...groups,
      queryBatchMs:+(performance.now()-start).toFixed(2)})
  }
  console.table(summary)
  console.table(Object.keys(metrics).map(arm=>({arm,...compare(metrics.lexical,metrics[arm])})))
  if(vector){
    const review=corrections(vector)
    console.table(Object.entries(review).map(([arm,{correct,...rest}])=>{
      metrics['review.'+arm]=correct
      return {arm,...rest}
    }))
  }
  const snapshot={version:1,digest:digest(),model,metrics}
  if(args.includes('--record')){
    assert(vector,'The reference requires all arms')
    writeFileSync(path,JSON.stringify(snapshot,null,2)+'\n',{flag:'wx'})
  }else{
    const before=JSON.parse(readFileSync(path,'utf8'))
    assert(before.version===1&&before.digest===snapshot.digest,'Incomparable evaluation protocol')
    if(vector)assert.deepEqual(before.model,model)
    const outcomes=Object.entries(metrics).map(([arm,now])=>({arm,...compare(before.metrics[arm],now)}))
    console.log('Against memory v1',vector?'all arms':'offline subset only')
    console.table(outcomes)
    if(outcomes.some(row=>row.lost))process.exitCode=outcomes.some(row=>row.lost&&!row.gained)?1:2
  }
  if(args.includes('--scale')){
    const {scale}=await import('./scale.ts')
    console.table(loadTest(vector))
    console.table(scale())
  }
}
await main()
