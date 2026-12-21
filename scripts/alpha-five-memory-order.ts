import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { change,display,fresh,type Workspace } from '../src/objective/workspace.ts'
import { lookupContext,lookupNotes } from '../src/objective/selection.ts'
import type { ObjectiveAction } from '../src/objective/contract.ts'

// Synthetic owner judgments are never embedded in the scoring features.
// The first two corrections fit the method, the next two test it.
// The remaining projects in the portfolio are scored without further teaching.
const cases=[
  ['gallery','walls','Use mineral paint.'],
  ['ferry','crossing','Depart before noon.'],
  ['workshop','captioning','Book the hearing loop.'],
  ['orchard','harvest','Meet at the north gate.'],
  ['consortium','licence','Retain the public licence.'],
  ['nursery','collection','Bring identification.'],
  ['archive','formats','Keep lossless masters.'],
  ['clinic','donations','Use sealed boxes.'],
  ['library','deposit','Return the key.'],
  ['housing','insulation','Install hemp panels.']
]
const changed=[
  ['laboratory','samples','Refrigerate before transport.'],
  ['ticketing','discount','Apply the student rate.'],
  ['mentoring','sessions','Schedule in pairs.']
]
const neutral=[
  ['lighthouse','maintenance','Stop during storms.'],
  ['bakery','flour','Use rye.'],
  ['carpool','route','Avoid the bridge.']
]
export const now=Date.UTC(2027,0,9)
export const view=(s:Workspace)=>display(s,now).current!
export const step=(s:Workspace,c:ObjectiveAction)=>change(s,c,now,new AbortController().signal)
export async function portfolio(at=now){
  const apply=(s:Workspace,c:ObjectiveAction)=>change(s,c,at,new AbortController().signal)
  let s=await apply({...fresh(at),notes:[]},{kind:'new',goal:'Check the current decisions for our projects.',criterion:''})
  const project=s.selected!
  const questions:{question:string,target:string}[]=[]
  for(const [i,[name,item,outcome]] of [...cases,...changed,...neutral].entries()){
    async function add(text:string,source:string){
      s=await apply(s,{kind:'record',text,source,topic:'entry '+s.notes.length,category:'fact',
        days:7,replace:'',approved:true,attached:true})
      return s.notes[0].id
    }
    const label=i<cases.length
    const target=await add(label?outcome:'Decision on '+name+' '+item+'. '+outcome,label?name:'Signed minute')
    const question='Which decision covers '+name+' '+item+'?'
    questions.push({question,target})
    if(label)await add('Discuss '+name+' '+item+' before a decision.','Agenda')
    else if(i<cases.length+changed.length)await add('Decision deferred at the earlier session.',name)
  }
  return {s,project,questions}
}
export async function trial(){
  let {s,project,questions}=await portfolio()
  const original=s
  s=await step(s,{kind:'startMemoryStudy',project,approved:true})
  const version=view(s).study!.version
  const tell=(i:number)=>step(s,{kind:'teachMemory',project,version,approved:true,...questions[i]})
  for(let i=0;i<4;i++)s=await tell(i)
  assert.equal(view(s).study?.phase,'ready')
  const ready=s
  s=await step(s,{kind:'approveMemory',project,version,approved:true})
  const active=s
  const score=(state:Workspace,start:number,end:number)=>{
    const {study,pool}=view(state)
    const ranks=questions.slice(start,end).map(({question,target})=>
      lookupNotes(pool,question,project,false,study?.phase==='active'?study.weights:undefined)
        .findIndex(n=>n.id===target))
    return {first:ranks.filter(n=>!n).length,inFour:ranks.filter(n=>n>=0).length}
  }
  const metrics=[['same convention',4,10],['changed convention',10,13],['neutral',13,16]].map(([group,a,b])=>{
    const before=score(original,+a,+b),after=score(active,+a,+b)
    assert.deepEqual(score(ready,+a,+b),before)
    return {group,cases:+b-+a,before:before.first,after:after.first,inFourBefore:before.inFour,inFourAfter:after.inFour}
  })
  s=await tell(10)
  assert.equal(view(s).study?.phase,'withdrawn')
  assert.deepEqual(score(s,4,16),score(original,4,16))
  const erased=await step(active,{kind:'forgetMemoryStudy',project,version})
  assert.deepEqual(erased,original)
  return {original,ready,active,withdrawn:s,questions,metrics}
}
export async function crowded(active:Workspace){
  const raw=readFileSync(new URL('../benchmarks/alpha-five-memory-order.json',import.meta.url))
  assert.equal(createHash('sha256').update(raw).digest('hex'),'ec72a0c95c2e211442f11694bffd2723f8be468e61a182b8218987f20b3eb979')
  const bank:{question:string,records:{source:string,text:string}[],expected:number}[]=JSON.parse(raw.toString())
  const ids:string[][]=[]
  let s=active
  for(const sample of bank){
    const row:string[]=[]
    for(const {text,source} of sample.records){
      s=await step(s,{kind:'record',text,source,topic:'entry '+s.notes.length,category:'fact',
        days:7,replace:'',approved:true,attached:true})
      row.push(s.notes[0].id)
    }
    ids.push(row)
  }
  const {pool,id,study}=view(s)
  assert.equal(study?.phase,'active')
  const rows=bank.map(({question,expected},i)=>{
    const target=ids[i][expected]
    const positions=[undefined,study.weights].map(weights=>
      lookupNotes(pool,question,id,false,weights).findIndex(n=>n.id===target)+1)
    return {case:i+1,before:positions[0],after:positions[1]}
  })
  return {count:pool.length,rows,s,bank,ids}
}
if(import.meta.main){
  const {active,metrics}=await trial()
  console.table(metrics)
  const {count,rows,s,bank,ids}=await crowded(active)
  if(process.argv[2]==='--live'){
    const project=s.selected!,version=view(s).study!.version
    const base=await step(s,{kind:'forgetMemoryStudy',project,version})
    const keys=['star','H-31','eastern sluice post','waxed linen','second chime']
    for(const [i,sample] of bank.entries()){
      const {question,expected}=sample
      assert(sample.records[expected].text.includes(keys[i]))
      for(let j=0;j<4;j++){
        const arm=(i+j)%4,labels=arm>=2,learned=arm%2===1
        const state=learned?s:base
        const {pool,study}=view(state)
        const notes=lookupNotes(pool,question,project,false,study?.weights)
        let score='missing'
        const next=await change(state,{kind:'lookup',project,question,broader:false,approved:true,
          ...(labels?{labels:true as const}:{}),ids:notes.map(n=>n.id),context:lookupContext(notes,labels)},now,
          new AbortController().signal,{onFinding:f=>{
            if('hold' in f)score=f.hold
            else score=f.ids.length===1&&f.ids[0]===ids[i][expected]&&f.answer.includes(keys[i])?'supported':'mismatch'
          }})
        console.log(JSON.stringify({case:i+1,labels,learned,score,...next.spent}))
      }
    }
  }
  console.log('New questions across',count,'records. Zero means absent from the first four.')
  console.table(rows)
}
