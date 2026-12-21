import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { change,display,fresh,type Workspace,type Services } from '../src/objective/workspace.ts'
import { memoryEngine,standard } from '../src/objective/engines.ts'
import { projectContext } from '../src/objective/memory-context.ts'
import { memoryJob,readFinding,type Finding } from '../src/objective/memory-reader.ts'
import { memoryCall } from '../src/objective/writer.ts'
import type { ObjectiveAction } from '../src/objective/contract.ts'
import { now } from './alpha-five-memory-order.ts'

type RecordInput={topic:string,source:string,text:string}
type Sample={question:string,records:RecordInput[]}
const control=[
  ['Roan','badge colour','ivory'],['Vela','badge colour','crimson'],
  ['Ochre','parcel code','K82'],['Larch','studio number','712']
]
export const submit=(s:Workspace,c:ObjectiveAction,services:Services={},at=now)=>
  change(s,c,at,new AbortController().signal,services)
async function add(s:Workspace,row:RecordInput,at:number){
  return submit(s,{kind:'record',days:7,category:'fact',attached:true,approved:true,replace:'',...row},{},at)
}
export async function examples(at=now){
  let s=await submit({...fresh(at),notes:[]},{kind:'new',goal:'Check decisions in the project archive.',criterion:''},{},at)
  const project=s.selected!,items=[]
  for(const [name,item,answer] of control){
    s=await add(s,{topic:name,source:'Private file '+name,text:'The '+item+' is '+answer+'.'},at)
    items.push({target:s.notes[0].id,answer,question:'What is the '+item+' for '+name+'? Give only the value.'})
    s=await add(s,{topic:'Side office '+item+' '+items.length,source:'Private draft',text:'The '+item+' is '+['grey','red','Z17','350'][items.length-1]+'.'},at)
  }
  return {s,items,project}
}
export async function teachExamples(){
  const {s:original,items,project}=await examples()
  let s=await submit(original,{kind:'startContextStudy',approved:true,project})
  const version=display(s,now).current!.study!.version
  for(const {question,target} of items.slice(0,2))
    s=await submit(s,{kind:'teachContext',approved:true,project,version,question,target})
  assert.equal(display(s,now).current!.study?.context?.minimum,1)
  return {s,project,version,items}
}
export function checkAction(s:Workspace,item:{question:string,target:string,answer:string}){
  const {pool,id:project,study}=display(s,now).current!
  const preview=(mode:'plain'|number)=>projectContext(pool,item.question,project,mode).snapshot
  return {kind:'checkContext',approved:true,version:study!.version,project,...item,
    plain:preview('plain'),candidate:preview(study!.context!.minimum)} as const
}
function fixture<T>(suffix:string,sha:string){
  const raw=readFileSync(new URL('../benchmarks/alpha-five-context'+suffix+'.json',import.meta.url))
  assert.equal(createHash('sha256').update(raw).digest('hex'),sha)
  return JSON.parse(raw.toString()) as T
}
export async function heldOut(){
  const {s:trained,project}=await teachExamples()
  let s=trained
  const samples=fixture<Sample[]>('','2250afe921c3c9b89429f3a694165e9dc6ea656c1208447403728a46c8e8a4c5')
  const ids:string[][]=[]
  for(const sample of samples){
    const row=[]
    for(const entry of sample.records){
      s=await add(s,entry,now)
      row.push(s.notes[0].id)
    }
    ids.push(row)
  }
  const {pool,study}=display(s,now).current!
  assert.equal(pool.length,58)
  return {pool,project,samples,ids,minimum:study!.context!.minimum}
}
export function grade(f:Finding,expected:string|undefined,answer:string){
  if('hold' in f)return expected===undefined&&f.hold==='missing'?'abstain':f.hold
  return f.ids.length===1&&f.ids[0]===expected&&f.answer===answer?'correct':'wrong'
}
async function run(live:boolean){
  const {pool,project,samples,ids,minimum}=await heldOut()
  const key=fixture<{index:number|null,answer:string}[]>('-key','b358e31e83c3d1315bfa7d7b8f9e1413a097004bf3dfdfa7d89f2b6349d8137e')
  const engine=memoryEngine(standard)
  assert.equal(samples.length,key.length)
  for(const [i,{question}] of samples.entries()){
    const {index,answer}=key[i],expected=index===null?undefined:ids[i][index]
    if(index!==null)assert(samples[i].records[index].text.includes(answer))
    for(let j=0;j<3;j++){
      const mode=(['plain','all',minimum] as const)[(i+j)%3]
      const {notes,snapshot}=projectContext(pool,question,project,mode)
      const row={case:i+1,arm:typeof mode==='number'?'adaptive':mode,
        visible:expected?snapshot.ids.includes(expected):null,
        topics:snapshot.context.filter((x,k)=>x!==notes[k].text).length}
      if(!notes.length){console.log(JSON.stringify({...row,score:'no records'}));continue}
      const job=memoryJob(question,notes,false,snapshot.context)
      if(!live){console.log(JSON.stringify(row));continue}
      // Offline evaluation of a frozen candidate. No project adoption or
      // feedback from the answer key. Each arm uses a fresh offline worker.
      const {raw,...usage}=await memoryCall(job,new AbortController().signal,engine.start!,engine.config)
      console.log(JSON.stringify({...row,score:grade(readFinding(raw,notes),expected,answer),...usage}))
    }
  }
}
if(import.meta.main){
  if(process.argv[2]==='--check-live'){
    let {s,items}=await teachExamples()
    for(const item of items.slice(2)){
      s=await submit(s,checkAction(s,item))
      const trial=display(s,now).current!.study!
      console.log(JSON.stringify({phase:trial.phase,check:trial.context!.lastCheck,spent:s.spent}))
      if(trial.phase!=='testing')break
    }
  }else await run(process.argv[2]==='--live')
}
