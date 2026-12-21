import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { projectContext,withHeadings } from '../src/objective/memory-context.ts'
import { change,display,fresh } from '../src/objective/workspace.ts'
import { now } from './alpha-five-memory-order.ts'
import type { Finding } from '../src/objective/memory-reader.ts'
import type { RecordAction } from '../src/objective/contract.ts'

type Source=Pick<RecordAction,'text'|'topic'|'source'>&{heading:string}
type Sample={question:string,records:Source[]}
type Key={index:number|null,answer:string}
function bank<T>(suffix:string,sha:string){
  const raw=readFileSync(new URL('../benchmarks/alpha-five-capture'+suffix+'.json',import.meta.url))
  assert.equal(createHash('sha256').update(raw).digest('hex'),sha)
  return JSON.parse(raw.toString()) as T[]
}
const signal=()=>new AbortController().signal
async function archive(records:Source[],capture:boolean){
  let s=await change({...fresh(now),notes:[]},{kind:'new',goal:'Check the archive of current project decisions.',criterion:''},now,signal())
  const ids:string[]=[]
  for(const {heading,...fields} of records){
    s=await change(s,{kind:'record',days:7,category:'fact',attached:true,approved:true,replace:'',
      ...fields,...(capture?{heading}:{})},now,signal())
    ids.push(s.notes[0].id)
  }
  const v=display(s,now).current!
  assert.equal(v.pool.length,records.length)
  assert.equal(Object.keys(v.availableHeadings??{}).length,capture?records.length:0)
  return {s,ids,v}
}
export function scoreCapture(result:Finding,target:string|undefined,answer:string){
  if('hold' in result)return !target&&result.hold==='missing'?'abstain':result.hold
  if(!target)return 'falseAnswer'
  if(result.ids.length!==1||result.ids[0]!==target)return 'citation'
  return result.answer===answer?'correct':'span'
}
function preview(arm:Awaited<ReturnType<typeof archive>>,question:string,capture:boolean){
  const {v,ids}=arm
  const base=projectContext(v.pool,question,v.id,'all')
  const projection=capture?withHeadings(base,v.availableHeadings):base
  const indices=projection.notes.map(n=>ids.indexOf(n.id))
  const {snapshot}=projection
  return {indices,snapshot,bytes:Buffer.byteLength(JSON.stringify(snapshot.context)),
    count:snapshot.context.filter((x,i)=>x!==base.snapshot.context[i]).length}
}
export async function captureBank(){
  const samples=bank<Sample>('','fde224a671b1b7b48ac01bf5105dfcaab6a045bd7278faca14fd87fccc68a5cc')
  const sources=samples.flatMap(x=>x.records)
  assert.equal(samples.length,12)
  assert.equal(sources.length,48)
  const plain=await archive(sources,false),enriched=await archive(sources,true)
  const key=bank<Key>('-key','6b9cdf7e29159419310e17b2d7776902c0cbabe3189b62b96678098958f56d21')
  assert.equal(samples.length,key.length)
  const {v,ids}=enriched
  const indexed=v.pool.map(n=>({...n,topic:n.topic+' '+v.availableHeadings![n.id]}))
  const pairs=samples.map(({question,records},i)=>{
    const {index,answer}=key[i]
    assert.equal(records.length,4)
    if(index!==null)assert(answer&&records[index].text.includes(answer))
    const expected=index===null?undefined:4*i+index
    const ordinary=preview(plain,question,false),capture=preview(enriched,question,true)
    assert.deepEqual(ordinary.indices,capture.indices)
    assert.equal(ordinary.snapshot.context.length,capture.snapshot.context.length)
    const probe=projectContext(indexed,question,v.id,'all').notes.map(n=>ids.indexOf(n.id))
    const rank=(indices:number[])=>expected===undefined?null:indices.indexOf(expected)+1
    return {question,expected,answer,ordinary,capture,rank:rank(ordinary.indices),indexed:rank(probe)}
  })
  const bytes=Buffer.byteLength(JSON.stringify(enriched.s.headings))
  return {plain,enriched,pairs,bytes}
}
async function run(live:boolean){
  const {plain,enriched,pairs,bytes}=await captureBank()
  if(!live)console.log('Stored map bytes before encryption',bytes)
  for(const [i,pair] of pairs.entries()){
    for(const capture of i%2?[true,false]:[false,true]){
      const {s,ids,v}=capture?enriched:plain
      const {snapshot,count,bytes}=capture?pair.capture:pair.ordinary
      const row={case:i+1,arm:capture?'capture':'topics',rank:pair.rank,indexed:pair.indexed,headings:count,bytes}
      if(!live){console.log(JSON.stringify(row));continue}
      if(!snapshot.ids.length){console.log(JSON.stringify({...row,score:'noRecords'}));continue}
      let score='noOutput'
      const next=await change(s,{kind:'lookup',question:pair.question,project:v.id,broader:false,
        approved:true,topics:capture?'headings':'all',...snapshot},now,signal(),{
        onFinding:r=>{score=scoreCapture(r,pair.expected===undefined?undefined:ids[pair.expected],pair.answer)}
      })
      assert.equal(next.spent?.calls,1)
      console.log(JSON.stringify({...row,score,...next.spent}))
    }
  }
}
if(import.meta.main)await run(process.argv[2]==='--live')
